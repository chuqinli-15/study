# Content Build Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a tested, read-only Node.js pipeline that turns the approved 300-document Obsidian scope into a neutral knowledge model, link graph, and search index without rendering pages yet.

**Architecture:** Keep Obsidian as the only knowledge source. A scope scanner feeds a Markdown parser, then a deterministic link resolver and index builder. All generated data goes to ignored temporary output; source files are never written.

**Tech Stack:** Node.js 24 ESM, `node:test`, `gray-matter@4.0.3`, `markdown-it@15.0.0`, `sanitize-html@2.17.7`

---

## Target file map

- Create `package.json`: commands and pinned runtime dependencies.
- Create `.gitignore`: prevents local/private/generated material from entering Git.
- Create `config/site.config.mjs`: source root, public/local outputs, included domains and exclusions.
- Create `scripts/lib/fs-utils.mjs`: safe path checks, JSON writes and source hashing.
- Create `scripts/knowledge/scan.mjs`: read-only scope scanner.
- Create `scripts/knowledge/parse.mjs`: frontmatter, Markdown and Obsidian syntax parser.
- Create `scripts/knowledge/links.mjs`: Wiki-link resolution and graph construction.
- Create `scripts/knowledge/model.mjs`: final knowledge model and search records.
- Create `scripts/build-knowledge.mjs`: orchestration entrypoint.
- Create `tests/fixtures/vault/**`: small deterministic Obsidian fixture.
- Create `tests/scan.test.mjs`, `tests/parse.test.mjs`, `tests/links.test.mjs`, `tests/model.test.mjs`.

### Task 1: Establish repository hygiene and test harness

**Files:**
- Create: `.gitignore`
- Create: `package.json`

- [ ] **Step 1: Create the public-repository ignore policy**

```gitignore
node_modules/
dist/
dist-public/
dist-local/
.build/
.cache/
artifacts/
.superpowers/brainstorm/
.env
.env.*
*.local
PROGRESS.md
BLOCKED.md
docs/SOURCE_INVENTORY.json
docs/source-sha256.baseline.txt
```

- [ ] **Step 2: Add the Node project manifest**

```json
{
  "name": "ai-pm-knowledge-portfolio",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "engines": { "node": ">=24" },
  "scripts": {
    "test": "node --test tests/*.test.mjs",
    "build:knowledge": "node scripts/build-knowledge.mjs",
    "build": "node scripts/build.mjs",
    "verify": "node scripts/final-check.mjs"
  },
  "dependencies": {
    "gray-matter": "4.0.3",
    "markdown-it": "15.0.0",
    "sanitize-html": "2.17.7"
  }
}
```

- [ ] **Step 3: Install dependencies and verify the empty test suite command**

Run: `npm install`

Run: `npm test`

Expected: exit code `0` and no failing tests.

- [ ] **Step 4: Initialize local Git history**

Run: `git init -b main`

Run: `git add .gitignore package.json package-lock.json docs/superpowers`

Run: `git commit -m "chore: initialize knowledge portfolio project"`

Expected: a new `main` branch with one commit; no ignored private/generated file is staged.

### Task 2: Define scope and implement a read-only scanner

**Files:**
- Create: `config/site.config.mjs`
- Create: `scripts/lib/fs-utils.mjs`
- Create: `scripts/knowledge/scan.mjs`
- Create: `tests/fixtures/vault/00-主页与导航/首页.md`
- Create: `tests/fixtures/vault/10-AI产品经理学习/需求验证.md`
- Create: `tests/fixtures/vault/.agents/AGENT.md`
- Create: `tests/scan.test.mjs`

- [ ] **Step 1: Write the fixture documents**

`tests/fixtures/vault/00-主页与导航/首页.md`:

```markdown
# 首页

进入 [[需求验证]]。
```

`tests/fixtures/vault/10-AI产品经理学习/需求验证.md`:

```markdown
---
tags: [AI产品, 验证]
---
# 需求验证

先验证问题，再设计功能。
```

`tests/fixtures/vault/.agents/AGENT.md`:

```markdown
# 机器说明
```

- [ ] **Step 2: Write the failing scanner test**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { scanKnowledgeFiles } from '../scripts/knowledge/scan.mjs';

const fixtureRoot = path.resolve('tests/fixtures/vault');

test('scanner includes approved domains and excludes hidden system folders', async () => {
  const files = await scanKnowledgeFiles(fixtureRoot);
  assert.deepEqual(files.map((item) => item.relativePath), [
    '00-主页与导航/首页.md',
    '10-AI产品经理学习/需求验证.md',
  ]);
});
```

- [ ] **Step 3: Run the test and confirm the expected failure**

Run: `node --test tests/scan.test.mjs`

Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `scripts/knowledge/scan.mjs`.

- [ ] **Step 4: Add explicit configuration**

```js
import path from 'node:path';

export const projectRoot = path.resolve(import.meta.dirname, '..');
export const vaultRoot = path.resolve(process.env.AI_LEARNING_VAULT || 'E:/20260713_OPC/AI学习');
export const outputs = {
  public: path.join(projectRoot, 'dist-public'),
  local: path.join(projectRoot, 'dist-local'),
  build: path.join(projectRoot, '.build'),
};
export const knowledgeDomains = [
  '00-主页与导航',
  '10-AI产品经理学习',
  '20-产品项目与作品集',
  '30-AI行业研究',
  '40-职业发展',
  '50-公开主页',
  '60-AI第二大脑',
  '80-工具与通识',
  'AI产品经理课程',
];
export const excludedSegments = new Set([
  '.agents', '.claude', '.git', '.obsidian', '.claudian', '.system',
  'node_modules', 'dist', 'dist-public', 'dist-local', '.build',
]);
```

- [ ] **Step 5: Implement safe file helpers and scanner**

```js
// scripts/lib/fs-utils.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

export function assertInside(parent, target) {
  const root = `${path.resolve(parent)}${path.sep}`;
  const resolved = path.resolve(target);
  if (!resolved.startsWith(root)) throw new Error(`路径越界: ${resolved}`);
  return resolved;
}

export async function writeJson(filePath, value) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}
```

```js
// scripts/knowledge/scan.mjs
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { excludedSegments, knowledgeDomains } from '../../config/site.config.mjs';

async function walk(root, current, files) {
  for (const entry of await readdir(current, { withFileTypes: true })) {
    if (excludedSegments.has(entry.name)) continue;
    const absolutePath = path.join(current, entry.name);
    if (entry.isDirectory()) await walk(root, absolutePath, files);
    if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
      files.push({
        absolutePath,
        relativePath: path.relative(root, absolutePath).split(path.sep).join('/'),
      });
    }
  }
}

export async function scanKnowledgeFiles(root) {
  const files = [];
  for (const domain of knowledgeDomains) {
    const domainPath = path.join(root, domain);
    try { await walk(root, domainPath, files); } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  return files.sort((a, b) => a.relativePath.localeCompare(b.relativePath, 'zh-CN'));
}
```

- [ ] **Step 6: Run the scanner test**

Run: `node --test tests/scan.test.mjs`

Expected: PASS.

- [ ] **Step 7: Commit the scanner**

Run: `git add config scripts/lib scripts/knowledge/scan.mjs tests/fixtures tests/scan.test.mjs`

Run: `git commit -m "feat: add read-only knowledge scope scanner"`

### Task 3: Parse Markdown and Obsidian syntax

**Files:**
- Create: `scripts/knowledge/parse.mjs`
- Create: `tests/parse.test.mjs`

- [ ] **Step 1: Write the failing parser test**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseKnowledgeDocument } from '../scripts/knowledge/parse.mjs';

test('parser extracts metadata, headings, wiki links, tags and attachments', () => {
  const document = parseKnowledgeDocument({
    relativePath: '10-AI产品经理学习/需求验证.md',
    source: `---\ntags: [AI产品, 验证]\n---\n# 需求验证\n查看 [[问题定义|问题]] 和 ![[图.png]]。`,
  });
  assert.equal(document.title, '需求验证');
  assert.deepEqual(document.tags, ['AI产品', '验证']);
  assert.deepEqual(document.wikiLinks, [{ target: '问题定义', label: '问题', heading: '' }]);
  assert.deepEqual(document.attachments, ['图.png']);
  assert.equal(document.headings[0].id, '需求验证');
});
```

- [ ] **Step 2: Run the parser test and confirm failure**

Run: `node --test tests/parse.test.mjs`

Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

- [ ] **Step 3: Implement the parser**

```js
import matter from 'gray-matter';

const wikiPattern = /(?<embed>!)?\[\[(?<raw>[^\]]+)\]\]/g;

function slugHeading(value) {
  return value.trim().toLowerCase().replace(/[\s/]+/g, '-').replace(/[^\p{L}\p{N}-]/gu, '');
}

export function parseKnowledgeDocument({ relativePath, source }) {
  const parsed = matter(source);
  const lines = parsed.content.split(/\r?\n/);
  const headings = lines.flatMap((line) => {
    const match = /^(#{1,6})\s+(.+)$/.exec(line);
    return match ? [{ level: match[1].length, text: match[2].trim(), id: slugHeading(match[2]) }] : [];
  });
  const wikiLinks = [];
  const attachments = [];
  for (const match of parsed.content.matchAll(wikiPattern)) {
    const raw = match.groups.raw.trim();
    if (match.groups.embed) {
      attachments.push(raw.split('|')[0].trim());
      continue;
    }
    const [pathAndHeading, label = ''] = raw.split('|');
    const [target, heading = ''] = pathAndHeading.split('#');
    wikiLinks.push({ target: target.trim(), label: label.trim(), heading: heading.trim() });
  }
  const title = String(parsed.data.title || headings[0]?.text || relativePath.split('/').at(-1).replace(/\.md$/i, '')).trim();
  const tags = Array.isArray(parsed.data.tags) ? parsed.data.tags.map(String) : [];
  const plainText = parsed.content
    .replace(wikiPattern, (_, embed, raw) => embed ? '' : raw.split('|').at(-1))
    .replace(/[#>*_`~-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return { relativePath, title, tags, headings, wikiLinks, attachments, markdown: parsed.content, plainText, frontmatter: parsed.data };
}
```

- [ ] **Step 4: Run the parser test**

Run: `node --test tests/parse.test.mjs`

Expected: PASS.

- [ ] **Step 5: Commit the parser**

Run: `git add scripts/knowledge/parse.mjs tests/parse.test.mjs`

Run: `git commit -m "feat: parse markdown and obsidian metadata"`

### Task 4: Resolve Wiki links and build the knowledge graph

**Files:**
- Create: `scripts/knowledge/links.mjs`
- Create: `tests/links.test.mjs`

- [ ] **Step 1: Write failing resolution tests**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildKnowledgeGraph } from '../scripts/knowledge/links.mjs';

const docs = [
  { relativePath: '10-AI产品经理学习/A.md', title: 'A', wikiLinks: [{ target: 'B', label: '', heading: '' }], tags: [] },
  { relativePath: '10-AI产品经理学习/B.md', title: 'B', wikiLinks: [], tags: [] },
];

test('graph resolves unique names and creates backlinks', () => {
  const graph = buildKnowledgeGraph(docs);
  assert.equal(graph.documents[0].outgoing[0].relativePath, '10-AI产品经理学习/B.md');
  assert.deepEqual(graph.documents[1].backlinks, ['10-AI产品经理学习/A.md']);
  assert.deepEqual(graph.issues, []);
});

test('graph reports ambiguous names instead of guessing', () => {
  const graph = buildKnowledgeGraph([...docs, { relativePath: '20-产品项目与作品集/B.md', title: 'B', wikiLinks: [], tags: [] }]);
  assert.equal(graph.issues[0].type, 'ambiguous-link');
});
```

- [ ] **Step 2: Run tests and confirm failure**

Run: `node --test tests/links.test.mjs`

Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

- [ ] **Step 3: Implement deterministic resolution**

```js
import path from 'node:path';

const stem = (value) => value.split('/').at(-1).replace(/\.md$/i, '');

export function buildKnowledgeGraph(inputDocuments) {
  const documents = inputDocuments.map((doc) => ({ ...doc, outgoing: [], backlinks: [] }));
  const byPath = new Map(documents.map((doc) => [doc.relativePath.replace(/\.md$/i, ''), doc]));
  const byStem = new Map();
  for (const doc of documents) {
    const key = stem(doc.relativePath);
    byStem.set(key, [...(byStem.get(key) || []), doc]);
  }
  const issues = [];
  for (const source of documents) {
    for (const link of source.wikiLinks) {
      const normalized = link.target.replaceAll('\\', '/').replace(/\.md$/i, '');
      const sameDirectory = path.posix.join(path.posix.dirname(source.relativePath), normalized).replace(/\.md$/i, '');
      const direct = byPath.get(normalized) || byPath.get(sameDirectory);
      const candidates = direct ? [direct] : (byStem.get(stem(normalized)) || []);
      if (candidates.length !== 1) {
        issues.push({ type: candidates.length ? 'ambiguous-link' : 'missing-link', source: source.relativePath, target: link.target, candidates: candidates.map((item) => item.relativePath) });
        continue;
      }
      const target = candidates[0];
      source.outgoing.push({ relativePath: target.relativePath, label: link.label || target.title, heading: link.heading });
      target.backlinks.push(source.relativePath);
    }
  }
  return { documents, issues };
}
```

- [ ] **Step 4: Run tests**

Run: `node --test tests/links.test.mjs`

Expected: PASS.

- [ ] **Step 5: Commit the graph builder**

Run: `git add scripts/knowledge/links.mjs tests/links.test.mjs`

Run: `git commit -m "feat: resolve wiki links and backlinks"`

### Task 5: Build the neutral model and search records

**Files:**
- Create: `scripts/knowledge/model.mjs`
- Create: `tests/model.test.mjs`

- [ ] **Step 1: Write the failing model test**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { createKnowledgeModel } from '../scripts/knowledge/model.mjs';

test('model exposes counts, domains and searchable text', () => {
  const model = createKnowledgeModel([{ relativePath: '10-AI产品经理学习/A.md', title: '需求验证', tags: ['AI产品'], plainText: '验证问题', headings: [], outgoing: [], backlinks: [] }], []);
  assert.equal(model.totalDocuments, 1);
  assert.equal(model.domains[0].name, '10-AI产品经理学习');
  assert.equal(model.search[0].text, '需求验证 AI产品 验证问题 10-AI产品经理学习/A.md');
});
```

- [ ] **Step 2: Run the model test and confirm failure**

Run: `node --test tests/model.test.mjs`

Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

- [ ] **Step 3: Implement model creation**

```js
const toSlug = (relativePath) => relativePath.replace(/\.md$/i, '').split('/').map(encodeURIComponent).join('/');

export function createKnowledgeModel(documents, issues) {
  const normalized = documents.map((doc) => ({ ...doc, slug: toSlug(doc.relativePath), domain: doc.relativePath.split('/')[0] }));
  const domainMap = new Map();
  for (const doc of normalized) domainMap.set(doc.domain, [...(domainMap.get(doc.domain) || []), doc.relativePath]);
  const domains = [...domainMap].map(([name, paths]) => ({ name, count: paths.length, paths }));
  const search = normalized.map((doc) => ({
    title: doc.title,
    slug: doc.slug,
    domain: doc.domain,
    tags: doc.tags,
    text: [doc.title, ...doc.tags, doc.plainText, doc.relativePath].join(' '),
  }));
  return { generatedAt: new Date().toISOString(), totalDocuments: normalized.length, domains, documents: normalized, search, issues };
}
```

- [ ] **Step 4: Run all engine tests**

Run: `npm test`

Expected: all scanner, parser, link and model tests PASS.

- [ ] **Step 5: Commit model generation**

Run: `git add scripts/knowledge/model.mjs tests/model.test.mjs`

Run: `git commit -m "feat: create knowledge and search models"`

### Task 6: Add the engine entrypoint and real-vault count gate

**Files:**
- Create: `scripts/build-knowledge.mjs`
- Create: `tests/build-knowledge.test.mjs`

- [ ] **Step 1: Write a failing fixture build test**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { buildKnowledge } from '../scripts/build-knowledge.mjs';

test('fixture build returns two documents without writing the source', async () => {
  const result = await buildKnowledge(path.resolve('tests/fixtures/vault'));
  assert.equal(result.totalDocuments, 2);
  assert.equal(result.issues.length, 0);
});
```

- [ ] **Step 2: Run the test and confirm failure**

Run: `node --test tests/build-knowledge.test.mjs`

Expected: FAIL because `buildKnowledge` is missing.

- [ ] **Step 3: Implement orchestration**

```js
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { outputs, vaultRoot } from '../config/site.config.mjs';
import { writeJson } from './lib/fs-utils.mjs';
import { scanKnowledgeFiles } from './knowledge/scan.mjs';
import { parseKnowledgeDocument } from './knowledge/parse.mjs';
import { buildKnowledgeGraph } from './knowledge/links.mjs';
import { createKnowledgeModel } from './knowledge/model.mjs';

export async function buildKnowledge(sourceRoot = vaultRoot, { write = false } = {}) {
  const files = await scanKnowledgeFiles(sourceRoot);
  const parsed = await Promise.all(files.map(async (file) => parseKnowledgeDocument({ ...file, source: await readFile(file.absolutePath, 'utf8') })));
  const graph = buildKnowledgeGraph(parsed);
  const model = createKnowledgeModel(graph.documents, graph.issues);
  if (write) await writeJson(path.join(outputs.build, 'knowledge.json'), model);
  return model;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const model = await buildKnowledge(vaultRoot, { write: true });
  if (model.totalDocuments !== 300) throw new Error(`知识范围应为 300 篇，实际 ${model.totalDocuments} 篇`);
  console.log(`KNOWLEDGE_BUILD_OK documents=${model.totalDocuments} issues=${model.issues.length}`);
}
```

- [ ] **Step 4: Run fixture and real-vault checks**

Run: `npm test`

Expected: all tests PASS.

Run: `npm run build:knowledge`

Expected: `KNOWLEDGE_BUILD_OK documents=300`; `.build/knowledge.json` exists; no source file changes.

- [ ] **Step 5: Commit the completed engine**

Run: `git add scripts/build-knowledge.mjs tests/build-knowledge.test.mjs`

Run: `git commit -m "feat: assemble tested knowledge build engine"`

## Plan 1 completion gate

- `npm test` passes.
- Real-vault scan returns exactly 300 documents.
- `.agents`, `.claude` and root maintenance Markdown never enter the model.
- Missing and ambiguous links appear as structured issues.
- No file under the Obsidian source root is changed.

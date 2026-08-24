# Sync and GitHub Delivery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add one-click atomic synchronization, full verification, and publish the sanitized source project to the new public repository `chuqinli-15/ai-pm-knowledge-portfolio` without uploading the Obsidian vault or local generated site.

**Architecture:** A coordinator builds public and local outputs in temporary directories, verifies them, compares source hashes, then swaps only successful outputs into place. GitHub receives source code, public structured content, tests and design documents; generated local content, inventories and artifacts are blocked by ignore rules and a pre-push scanner.

**Tech Stack:** Node.js 24 ESM, PowerShell/Windows command launcher, Git, GitHub Actions, existing headless Edge CDP verification

---

## Target file map

- Create `scripts/lib/source-hash.mjs`: stable Markdown source snapshot.
- Create `scripts/lib/atomic-output.mjs`: guarded successful-output replacement.
- Create `scripts/build-public.mjs`: CI-safe public-only build.
- Modify `scripts/build.mjs`: full public/local coordinator.
- Modify `scripts/serve.mjs`: choose public or local output safely.
- Modify `打开网页.cmd`: sync then open local site; allow `public` argument.
- Create `scripts/prepublish-check.mjs`: tracked-file and secret scan.
- Modify `scripts/final-check.mjs`: new test/build/verify order.
- Modify `scripts/browser-check.mjs`: check public and local targets at 1440/1024/390.
- Create `.github/workflows/verify.yml`: public repository CI.
- Create `docs/PRIVACY.md`: what may and may not enter GitHub.

### Task 1: Protect source files with stable hashing

**Files:**
- Create: `scripts/lib/source-hash.mjs`
- Create: `tests/source-hash.test.mjs`

- [ ] **Step 1: Write a failing hash stability test**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { hashMarkdownTree } from '../scripts/lib/source-hash.mjs';

test('hash changes only when source content changes', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'vault-hash-'));
  await mkdir(path.join(root, '10-AI产品经理学习'));
  const file = path.join(root, '10-AI产品经理学习/A.md');
  await writeFile(file, '# A\n');
  const first = await hashMarkdownTree(root);
  const second = await hashMarkdownTree(root);
  assert.equal(first.digest, second.digest);
  await writeFile(file, '# B\n');
  assert.notEqual(first.digest, (await hashMarkdownTree(root)).digest);
  await rm(root, { recursive: true, force: true });
});
```

- [ ] **Step 2: Run the test and confirm failure**

Run: `node --test tests/source-hash.test.mjs`

Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

- [ ] **Step 3: Implement source hashing**

```js
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { scanKnowledgeFiles } from '../knowledge/scan.mjs';

export async function hashMarkdownTree(root) {
  const files = await scanKnowledgeFiles(root);
  const hash = createHash('sha256');
  for (const file of files) {
    hash.update(file.relativePath);
    hash.update('\0');
    hash.update(await readFile(file.absolutePath));
    hash.update('\0');
  }
  return { digest: hash.digest('hex'), count: files.length };
}
```

- [ ] **Step 4: Run the test and commit**

Run: `node --test tests/source-hash.test.mjs`

Expected: PASS.

Run: `git add scripts/lib/source-hash.mjs tests/source-hash.test.mjs && git commit -m "test: guard obsidian source integrity"`

### Task 2: Add guarded atomic output replacement

**Files:**
- Create: `scripts/lib/atomic-output.mjs`
- Create: `tests/atomic-output.test.mjs`

- [ ] **Step 1: Write a failing replacement test**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { replaceOutput } from '../scripts/lib/atomic-output.mjs';

test('replacement swaps successful output and removes backup', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'atomic-site-'));
  const finalDir = path.join(root, 'dist-local');
  const tempDir = path.join(root, '.build', 'dist-local');
  await mkdir(finalDir, { recursive: true });
  await mkdir(tempDir, { recursive: true });
  await writeFile(path.join(finalDir, 'version.txt'), 'old');
  await writeFile(path.join(tempDir, 'version.txt'), 'new');
  await replaceOutput({ projectRoot: root, tempDir, finalDir });
  assert.equal(await readFile(path.join(finalDir, 'version.txt'), 'utf8'), 'new');
  await rm(root, { recursive: true, force: true });
});
```

- [ ] **Step 2: Implement guarded replacement**

```js
import { access, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { assertInside } from './fs-utils.mjs';

async function exists(target) { try { await access(target); return true; } catch { return false; } }

export async function replaceOutput({ projectRoot, tempDir, finalDir }) {
  const temp = assertInside(projectRoot, tempDir);
  const final = assertInside(projectRoot, finalDir);
  const backup = assertInside(projectRoot, `${final}.previous`);
  if (!(await exists(temp))) throw new Error(`临时输出不存在: ${temp}`);
  await rm(backup, { recursive: true, force: true });
  if (await exists(final)) await rename(final, backup);
  try {
    await rename(temp, final);
    await rm(backup, { recursive: true, force: true });
  } catch (error) {
    if (await exists(backup) && !(await exists(final))) await rename(backup, final);
    throw error;
  }
}
```

- [ ] **Step 3: Run the test and commit**

Run: `node --test tests/atomic-output.test.mjs`

Expected: PASS.

Run: `git add scripts/lib/atomic-output.mjs tests/atomic-output.test.mjs && git commit -m "feat: preserve last successful site output"`

### Task 3: Orchestrate public and local builds

**Files:**
- Create: `scripts/build-public.mjs`
- Modify: `scripts/build.mjs`
- Modify: `package.json`

- [ ] **Step 1: Add the CI-safe public entrypoint**

```js
import path from 'node:path';
import { projectRoot, outputs } from '../config/site.config.mjs';
import { loadPublicContent } from './public/content.mjs';
import { renderPublicSite } from './public/render.mjs';

const content = await loadPublicContent(projectRoot);
await renderPublicSite(content, outputs.public);
console.log(`PUBLIC_BUILD_OK projects=${content.projects.length} articles=${content.articles.length}`);
```

- [ ] **Step 2: Replace `scripts/build.mjs` with the full coordinator**

```js
import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { outputs, projectRoot, vaultRoot } from '../config/site.config.mjs';
import { hashMarkdownTree } from './lib/source-hash.mjs';
import { replaceOutput } from './lib/atomic-output.mjs';
import { buildKnowledge } from './build-knowledge.mjs';
import { renderLocalSite } from './local/render.mjs';
import { loadPublicContent } from './public/content.mjs';
import { renderPublicSite } from './public/render.mjs';

const tempRoot = path.join(outputs.build, `run-${process.pid}`);
const tempPublic = path.join(tempRoot, 'dist-public');
const tempLocal = path.join(tempRoot, 'dist-local');
await mkdir(tempRoot, { recursive: true });
const before = await hashMarkdownTree(vaultRoot);
try {
  const [knowledge, publicContent] = await Promise.all([buildKnowledge(vaultRoot), loadPublicContent(projectRoot)]);
  if (knowledge.totalDocuments !== 300) throw new Error(`知识范围应为 300，实际 ${knowledge.totalDocuments}`);
  await Promise.all([renderLocalSite(knowledge, tempLocal), renderPublicSite(publicContent, tempPublic)]);
  const after = await hashMarkdownTree(vaultRoot);
  if (before.digest !== after.digest) throw new Error('同步期间 Obsidian 源文件发生变化，已停止替换输出');
  await replaceOutput({ projectRoot, tempDir: tempPublic, finalDir: outputs.public });
  await replaceOutput({ projectRoot, tempDir: tempLocal, finalDir: outputs.local });
  console.log(`BUILD_OK public=${outputs.public} local=${outputs.local} documents=${knowledge.totalDocuments}`);
} finally {
  await rm(tempRoot, { recursive: true, force: true });
}
```

- [ ] **Step 3: Update package scripts**

```json
{
  "scripts": {
    "test": "node --test tests/*.test.mjs",
    "build:knowledge": "node scripts/build-knowledge.mjs",
    "build:public": "node scripts/build-public.mjs",
    "build": "node scripts/build.mjs",
    "verify:public": "node scripts/verify-public.mjs",
    "verify:local": "node scripts/verify-local.mjs",
    "prepublish": "node scripts/prepublish-check.mjs",
    "verify": "node scripts/final-check.mjs"
  }
}
```

- [ ] **Step 4: Run the complete build**

Run: `npm test && npm run build`

Expected: all tests PASS and `BUILD_OK ... documents=300`.

- [ ] **Step 5: Commit**

Run: `git add scripts/build.mjs scripts/build-public.mjs package.json package-lock.json && git commit -m "feat: coordinate atomic dual-site builds"`

### Task 4: Update preview and one-click launch

**Files:**
- Modify: `scripts/serve.mjs`
- Modify: `打开网页.cmd`

- [ ] **Step 1: Make the server target explicit**

Replace the fixed `dist` root with:

```js
const targetIndex = process.argv.indexOf('--target');
const target = targetIndex >= 0 ? process.argv[targetIndex + 1] : 'local';
if (!['local', 'public'].includes(target)) throw new Error('target 只能是 local 或 public');
const root = path.resolve(import.meta.dirname, '..', target === 'public' ? 'dist-public' : 'dist-local');
```

Keep the existing path traversal protection and MIME map unchanged.

- [ ] **Step 2: Replace the launcher**

```bat
@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set "SITE_TARGET=%~1"
if "%SITE_TARGET%"=="" set "SITE_TARGET=local"
node scripts/build.mjs || goto :fail
node scripts/final-check.mjs || goto :fail
node scripts/serve.mjs --target %SITE_TARGET% --port 4173 --open
goto :eof
:fail
echo.
echo 同步或验证失败；上一次成功站点仍然保留。请查看上方错误信息。
pause
exit /b 1
```

- [ ] **Step 3: Verify both targets**

Run: `node scripts/serve.mjs --target local --port 4173`

Expected: `PREVIEW_READY http://127.0.0.1:4173`; local V13 homepage returns HTTP 200.

Run in a second check: `node scripts/serve.mjs --target public --port 4174`

Expected: public homepage returns HTTP 200.

- [ ] **Step 4: Commit**

Run: `git add scripts/serve.mjs 打开网页.cmd && git commit -m "feat: add one-click dual-site preview"`

### Task 5: Add pre-publish privacy and tracked-file checks

**Files:**
- Create: `scripts/prepublish-check.mjs`
- Create: `tests/prepublish-check.test.mjs`
- Create: `docs/PRIVACY.md`

- [ ] **Step 1: Write a failing path-policy test**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { findBlockedTrackedPaths } from '../scripts/prepublish-check.mjs';

test('prepublish check rejects local output and source inventories', () => {
  assert.deepEqual(findBlockedTrackedPaths(['src/public/main.js', 'dist-local/index.html', 'docs/SOURCE_INVENTORY.json']), ['dist-local/index.html', 'docs/SOURCE_INVENTORY.json']);
});
```

- [ ] **Step 2: Implement the pre-publish check**

```js
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const blocked = [/^dist(?:-local|-public)?\//, /^\.build\//, /^\.superpowers\/brainstorm\//, /^artifacts\//, /^docs\/SOURCE_INVENTORY\.json$/, /^docs\/source-sha256\.baseline\.txt$/];
const secretPatterns = [/\bsk-[A-Za-z0-9_-]{20,}\b/, /\bgh[pousr]_[A-Za-z0-9]{30,}\b/, /AKIA[0-9A-Z]{16}/];

export function findBlockedTrackedPaths(files) { return files.filter((file) => blocked.some((pattern) => pattern.test(file))); }

export async function inspectTrackedFiles(files) {
  const failures = [];
  for (const file of files) {
    const text = await readFile(path.resolve(file), 'utf8').catch(() => '');
    if (secretPatterns.some((pattern) => pattern.test(text))) failures.push(`${file}: 命中密钥格式`);
  }
  return failures;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const files = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).trim().split(/\r?\n/).filter(Boolean);
  const failures = [...findBlockedTrackedPaths(files), ...await inspectTrackedFiles(files)];
  if (failures.length) { console.error(failures.join('\n')); process.exitCode = 1; }
  else console.log(`PREPUBLISH_OK tracked=${files.length} private_outputs=0 secrets=0`);
}
```

- [ ] **Step 3: Document the repository boundary**

```markdown
# Repository privacy boundary

This public repository contains the static-site source, approved public JSON content, tests, and design/implementation documents.

Never commit:

- the Obsidian vault or copied Markdown documents;
- `dist-local`, `.build`, inventories, hashes, logs, screenshots, or browser artifacts;
- private/draft content, credentials, tokens, personal identifiers, or unapproved attachments.

`npm run prepublish` must pass before every push.
```

- [ ] **Step 4: Run tests and commit**

Run: `node --test tests/prepublish-check.test.mjs && npm run prepublish`

Expected: both PASS and `PREPUBLISH_OK ... private_outputs=0 secrets=0`.

Run: `git add scripts/prepublish-check.mjs tests/prepublish-check.test.mjs docs/PRIVACY.md && git commit -m "chore: block private files before publication"`

### Task 6: Expand final and browser verification

**Files:**
- Modify: `scripts/final-check.mjs`
- Modify: `scripts/browser-check.mjs`

- [ ] **Step 1: Define the final check order**

```js
const checks = [
  ['npm test', 'npm', ['test']],
  ['npm run build', 'npm', ['run', 'build']],
  ['npm run verify:public', 'npm', ['run', 'verify:public']],
  ['npm run verify:local', 'npm', ['run', 'verify:local']],
  ['node --check src/public/main.js', process.execPath, ['--check', 'src/public/main.js']],
  ['node --check src/local/main.js', process.execPath, ['--check', 'src/local/main.js']],
  ['node --check src/local/search.js', process.execPath, ['--check', 'src/local/search.js']],
  ['node scripts/browser-check.mjs', process.execPath, ['scripts/browser-check.mjs']],
  ['npm run prepublish', 'npm', ['run', 'prepublish']],
];
```

Use `spawnSync(command, args, { cwd: root, encoding: 'utf8', shell: command === 'npm' })`, collect every exit code, and print `FINAL_CHECK PASS` only when all commands return `0`.

- [ ] **Step 2: Extend browser cases**

In `scripts/browser-check.mjs`, replace the single URL list with:

```js
const cases = [
  { target: 'public', route: '/', width: 1440, height: 1000 },
  { target: 'public', route: '/', width: 1024, height: 900 },
  { target: 'public', route: '/', width: 390, height: 844 },
  { target: 'local', route: '/', width: 1440, height: 1000 },
  { target: 'local', route: '/', width: 1024, height: 900 },
  { target: 'local', route: '/', width: 390, height: 844 },
];
```

For each case, start `serve.mjs` with the matching target on an available port and assert: HTTP 200, zero console errors, `document.documentElement.scrollWidth <= innerWidth`, and main content exists. For the 1440px local case also measure the eyebrow/map top and search/map bottom deltas and require each to be at most 1px.

- [ ] **Step 3: Run final verification and commit**

Run: `node scripts/final-check.mjs`

Expected: `FINAL_CHECK PASS`; six viewport records have zero overflow and zero console errors.

Run: `git add scripts/final-check.mjs scripts/browser-check.mjs && git commit -m "test: verify dual sites before delivery"`

### Task 7: Add GitHub Actions without accessing the private vault

**Files:**
- Create: `.github/workflows/verify.yml`

- [ ] **Step 1: Add public-safe CI**

```yaml
name: verify-public-source

on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read

jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm test
      - run: npm run build:public
      - run: npm run verify:public
      - run: npm run prepublish
```

- [ ] **Step 2: Commit CI**

Run: `git add .github/workflows/verify.yml && git commit -m "ci: verify public source on github"`

### Task 8: Create and push the new public GitHub repository

**Files:**
- No code changes.
- External target: `https://github.com/chuqinli-15/ai-pm-knowledge-portfolio`

- [ ] **Step 1: Run the final local publication gate**

Run: `git status --short`

Expected: no uncommitted files intended for the repository.

Run: `npm run prepublish && npm test && npm run build:public && npm run verify:public`

Expected: every command exits `0`; no private/local generated file is tracked.

- [ ] **Step 2: Create the repository without initializing remote files**

Open `https://github.com/new` in the authenticated GitHub account and set:

```text
Owner: chuqinli-15
Repository name: ai-pm-knowledge-portfolio
Description: AI 产品经理个人作品站与本地 Obsidian 知识系统生成器
Visibility: Public
Initialize with README: off
Add .gitignore: None
Choose a license: None
```

Expected: GitHub opens the empty repository at `https://github.com/chuqinli-15/ai-pm-knowledge-portfolio`.

- [ ] **Step 3: Connect and push**

Run: `git remote add origin https://github.com/chuqinli-15/ai-pm-knowledge-portfolio.git`

Run: `git push -u origin main`

Expected: push succeeds and `main` tracks `origin/main`.

- [ ] **Step 4: Verify the remote contents**

Open: `https://github.com/chuqinli-15/ai-pm-knowledge-portfolio`

Expected:

- Repository is Public.
- `src`, `scripts`, `tests`, `content`, `docs`, `.github`, `package.json` and `README.md` are present.
- `dist-local`, `.build`, `.superpowers/brainstorm`, `artifacts`, `SOURCE_INVENTORY.json` and Obsidian Markdown content are absent.
- The GitHub Actions workflow completes successfully.
- Existing repository `chuqinli-15/study` remains unchanged.

## Plan 4 completion gate

- One-click sync builds both outputs and opens the selected site.
- Failed builds retain the last successful outputs.
- Source hash is unchanged before and after synchronization.
- Pre-publish checks prove local/private content is not tracked.
- New public repository exists at the exact approved URL and CI passes.
- The pre-existing `study` repository is untouched.

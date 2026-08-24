# Local Knowledge Site Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Render the neutral knowledge model into the approved V13 local homepage, domain pages, quiet three-column document pages, and a usable local search experience.

**Architecture:** Rendering consumes only the model produced by Plan 1. Shared shell functions create deterministic static pages, while local CSS and JavaScript handle V13 motion, navigation drawers, active headings and in-browser search. The renderer accepts an output directory so tests never touch the real site.

**Tech Stack:** Node.js 24 ESM, `node:test`, `markdown-it@15.0.0`, `sanitize-html@2.17.7`, vanilla HTML/CSS/JavaScript

---

## Target file map

- Create `scripts/local/markdown.mjs`: safe Markdown and Wiki-link HTML rendering.
- Create `scripts/local/shell.mjs`: local page frame, navigation and asset URLs.
- Create `scripts/local/home.mjs`: V13 knowledge homepage and 8-node map.
- Create `scripts/local/domain.mjs`: domain overview pages.
- Create `scripts/local/document.mjs`: three-column document pages.
- Create `scripts/local/render.mjs`: writes all local pages and search JSON.
- Create `src/local/styles.css`: V13 and reading styles.
- Create `src/local/main.js`: drawers, TOC state and motion reduction.
- Create `src/local/search.js`: client-side search.
- Create `tests/local-render.test.mjs` and `tests/local-search.test.mjs`.
- Create `scripts/verify-local.mjs`: structural and content-count verification.

### Task 1: Render safe document HTML

**Files:**
- Create: `scripts/local/markdown.mjs`
- Create: `tests/local-render.test.mjs`

- [ ] **Step 1: Write a failing Markdown rendering test**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown } from '../scripts/local/markdown.mjs';

test('markdown renderer preserves headings and converts resolved wiki links', () => {
  const html = renderMarkdown({
    markdown: '# 需求验证\n查看 [[问题定义|问题]]。',
    outgoing: [{ relativePath: '10-AI产品经理学习/问题定义.md', label: '问题', heading: '' }],
  });
  assert.match(html, /<h1 id="需求验证">需求验证<\/h1>/);
  assert.match(html, /href="\.\.\/问题定义\/">问题<\/a>/);
});
```

- [ ] **Step 2: Run the test and confirm failure**

Run: `node --test tests/local-render.test.mjs`

Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

- [ ] **Step 3: Implement safe rendering**

```js
import MarkdownIt from 'markdown-it';
import sanitizeHtml from 'sanitize-html';

const md = new MarkdownIt({ html: false, linkify: true, typographer: false });
md.renderer.rules.heading_open = (tokens, index) => {
  const text = tokens[index + 1]?.content || '';
  const id = text.trim().toLowerCase().replace(/[\s/]+/g, '-').replace(/[^\p{L}\p{N}-]/gu, '');
  return `<${tokens[index].tag} id="${md.utils.escapeHtml(id)}">`;
};

export function renderMarkdown(document) {
  let linkIndex = 0;
  const source = document.markdown.replace(/(?<!!)\[\[[^\]]+\]\]/g, () => {
    const link = document.outgoing[linkIndex++];
    return link ? `[${link.label}](../${encodeURIComponent(link.relativePath.replace(/\.md$/i, '').split('/').at(-1))}/)` : '`未解析链接`';
  }).replace(/!\[\[([^\]]+)\]\]/g, (_, attachment) => `[附件：${attachment}](../../assets/${encodeURIComponent(attachment)})`);
  return sanitizeHtml(md.render(source), {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'details', 'summary']),
    allowedAttributes: { a: ['href', 'title'], img: ['src', 'alt', 'loading'], h1: ['id'], h2: ['id'], h3: ['id'], h4: ['id'], h5: ['id'], h6: ['id'] },
  });
}
```

- [ ] **Step 4: Run the test**

Run: `node --test tests/local-render.test.mjs`

Expected: PASS.

- [ ] **Step 5: Commit**

Run: `git add scripts/local/markdown.mjs tests/local-render.test.mjs`

Run: `git commit -m "feat: render safe local markdown pages"`

### Task 2: Build the V13 knowledge homepage

**Files:**
- Create: `scripts/local/shell.mjs`
- Create: `scripts/local/home.mjs`
- Modify: `tests/local-render.test.mjs`

- [ ] **Step 1: Add a failing V13 structure test**

```js
import { renderKnowledgeHome } from '../scripts/local/home.mjs';

test('knowledge home contains the approved title and eight centered nodes', () => {
  const html = renderKnowledgeHome({ totalDocuments: 300, domains: [
    ['10-AI产品经理学习', 20], ['20-产品项目与作品集', 14], ['30-AI行业研究', 6], ['40-职业发展', 2],
    ['50-公开主页', 7], ['60-AI第二大脑', 70], ['80-工具与通识', 7], ['AI产品经理课程', 172],
  ].map(([name, count]) => ({ name, count })) });
  assert.match(html, /把分散的学习/);
  assert.match(html, /连成可检索/);
  assert.equal((html.match(/class="knowledge-node/g) || []).length, 8);
  assert.match(html, /data-total="300"/);
});
```

- [ ] **Step 2: Run the test and confirm failure**

Run: `node --test tests/local-render.test.mjs`

Expected: FAIL because the home renderer does not exist.

- [ ] **Step 3: Implement the shared shell**

```js
const escape = (value = '') => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export function renderLocalShell({ title, body, assetPrefix = './' }) {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#080b11"><title>${escape(title)}</title><link rel="stylesheet" href="${assetPrefix}assets/local.css"><script src="${assetPrefix}assets/local.js" defer></script></head><body><a class="skip-link" href="#main">跳到正文</a>${body}</body></html>`;
}

export { escape };
```

- [ ] **Step 4: Implement the V13 home renderer**

```js
import { escape, renderLocalShell } from './shell.mjs';

const labels = new Map([
  ['10-AI产品经理学习', 'AI 产品学习'], ['20-产品项目与作品集', '项目与作品'], ['30-AI行业研究', '行业研究'],
  ['40-职业发展', '职业发展'], ['50-公开主页', '公开表达'], ['60-AI第二大脑', 'AI 第二大脑'],
  ['80-工具与通识', '工具与通识'], ['AI产品经理课程', '课程资料'],
]);

export function renderKnowledgeHome(model) {
  const visible = model.domains.filter((domain) => labels.has(domain.name));
  const nodes = visible.map((domain, index) => `<a class="knowledge-node node-${index + 1}" href="domains/${encodeURIComponent(domain.name)}/"><strong>${escape(labels.get(domain.name))}</strong><span>${domain.count} 篇</span></a>`).join('');
  const body = `<header class="local-nav"><a href="./">JIAMIN / KNOWLEDGE</a><nav><a aria-current="page" href="./">总览</a><a href="#domains">知识域</a><a href="#recent">最近更新</a><a href="search/">搜索</a></nav></header><main id="main"><section class="knowledge-hero"><i class="edge-light" aria-hidden="true"></i><div class="hero-copy"><small>个人 AI 产品知识系统</small><h1>把<span>分散的学习，</span><br>连成可检索、<br><em>可复用的知识系统。</em></h1><p>内容来自 AI 产品方法、真实项目、行业研究与工具实践。<br>文档通过目录、标签和双链持续连接。</p><a class="search-box" href="search/">搜索标题、正文、标签与链接… <kbd>Ctrl K</kbd></a></div><div class="map-column"><section class="knowledge-map" id="domains"><header><b>知识地图</b><span>8 个领域 · ${model.totalDocuments} 篇文档</span></header><div class="map-canvas" data-total="${model.totalDocuments}"><svg aria-hidden="true" viewBox="0 0 760 500"><path d="M380 250 C270 145 210 115 120 90 M380 250 L380 90 M380 250 C490 145 550 115 640 90 M380 250 L120 250 M380 250 L640 250 M380 250 C270 355 210 385 120 410 M380 250 L380 410 M380 250 C490 355 550 385 640 410"/></svg>${nodes}<div class="map-center"><strong>${model.totalDocuments}</strong><span>篇知识文档</span></div></div></section></div></section></main>`;
  return renderLocalShell({ title: '个人 AI 产品知识系统', body });
}
```

- [ ] **Step 5: Run the V13 test**

Run: `node --test tests/local-render.test.mjs`

Expected: PASS with exactly eight nodes.

- [ ] **Step 6: Commit**

Run: `git add scripts/local/shell.mjs scripts/local/home.mjs tests/local-render.test.mjs`

Run: `git commit -m "feat: render approved v13 knowledge home"`

### Task 3: Render domain and three-column document pages

**Files:**
- Create: `scripts/local/domain.mjs`
- Create: `scripts/local/document.mjs`
- Modify: `tests/local-render.test.mjs`

- [ ] **Step 1: Add failing page tests**

```js
import { renderDomainPage } from '../scripts/local/domain.mjs';
import { renderDocumentPage } from '../scripts/local/document.mjs';

test('domain page lists only its documents', () => {
  const html = renderDomainPage({ name: '10-AI产品经理学习', documents: [{ title: '需求验证', slug: '10/需求验证', tags: ['AI产品'] }] });
  assert.match(html, /需求验证/);
  assert.match(html, /AI产品/);
});

test('document page has tree, article, toc and backlinks', () => {
  const html = renderDocumentPage({ document: { title: '需求验证', relativePath: '10/A.md', markdown: '# 需求验证', headings: [{ level: 1, text: '需求验证', id: '需求验证' }], tags: [], outgoing: [], backlinks: ['10/B.md'] }, tree: ['10/A.md', '10/B.md'] });
  for (const marker of ['class="doc-tree"', 'class="doc-article"', 'class="doc-toc"', '反向链接']) assert.match(html, new RegExp(marker));
});
```

- [ ] **Step 2: Run tests and confirm failure**

Run: `node --test tests/local-render.test.mjs`

Expected: FAIL with missing renderer modules.

- [ ] **Step 3: Implement the domain renderer**

```js
import { escape, renderLocalShell } from './shell.mjs';

export function renderDomainPage(domain) {
  const items = domain.documents.map((doc) => `<li><a href="../../docs/${doc.slug}/"><strong>${escape(doc.title)}</strong><span>${escape(doc.tags.join(' · '))}</span></a></li>`).join('');
  return renderLocalShell({ title: domain.name, assetPrefix: '../../', body: `<header class="reader-nav"><a href="../../">返回知识总览</a><a href="../../search/">搜索</a></header><main id="main" class="domain-page"><p class="breadcrumb">知识域</p><h1>${escape(domain.name)}</h1><p>${domain.documents.length} 篇文档</p><ol class="domain-list">${items}</ol></main>` });
}
```

- [ ] **Step 4: Implement the document renderer**

```js
import { escape, renderLocalShell } from './shell.mjs';
import { renderMarkdown } from './markdown.mjs';

export function renderDocumentPage({ document, tree }) {
  const treeHtml = tree.map((path) => `<li class="${path === document.relativePath ? 'is-current' : ''}">${escape(path)}</li>`).join('');
  const toc = document.headings.filter((item) => item.level > 1).map((item) => `<li class="level-${item.level}"><a href="#${escape(item.id)}">${escape(item.text)}</a></li>`).join('');
  const backlinks = document.backlinks.length ? document.backlinks.map(escape).join(' · ') : '暂无反向链接';
  const body = `<header class="reader-nav"><button data-tree-toggle>目录</button><a href="../../../">知识总览</a><button data-toc-toggle>本文目录</button></header><main id="main" class="doc-layout"><aside class="doc-tree"><strong>${escape(document.relativePath.split('/')[0])}</strong><ol>${treeHtml}</ol></aside><article class="doc-article"><p class="breadcrumb">${escape(document.relativePath)}</p><h1>${escape(document.title)}</h1><div class="doc-meta">${document.tags.map((tag) => `<span>${escape(tag)}</span>`).join('')}</div><div class="markdown-body">${renderMarkdown(document)}</div><footer class="backlinks"><h2>反向链接</h2><p>${backlinks}</p></footer></article><aside class="doc-toc"><strong>本文目录</strong><ol>${toc}</ol></aside></main>`;
  return renderLocalShell({ title: document.title, assetPrefix: '../../../', body });
}
```

- [ ] **Step 5: Run tests and commit**

Run: `node --test tests/local-render.test.mjs`

Expected: PASS.

Run: `git add scripts/local/domain.mjs scripts/local/document.mjs tests/local-render.test.mjs && git commit -m "feat: render domain and three-column document pages"`

### Task 4: Write the static site and search index

**Files:**
- Create: `scripts/local/render.mjs`
- Create: `src/local/search.js`
- Create: `tests/local-search.test.mjs`

- [ ] **Step 1: Write a failing search helper test**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { searchRecords } from '../src/local/search.js';

test('search matches title, tags and body without case sensitivity', () => {
  const records = [{ title: 'RAG 评测', text: 'RAG 评测 AI产品 召回率', slug: 'rag' }];
  assert.equal(searchRecords(records, '召回率')[0].slug, 'rag');
  assert.equal(searchRecords(records, 'rag')[0].slug, 'rag');
});
```

- [ ] **Step 2: Implement search**

```js
export function searchRecords(records, query) {
  const words = query.trim().toLocaleLowerCase('zh-CN').split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return records.filter((record) => words.every((word) => record.text.toLocaleLowerCase('zh-CN').includes(word))).slice(0, 50);
}

if (typeof window !== 'undefined') {
  const input = document.querySelector('[data-search-input]');
  const results = document.querySelector('[data-search-results]');
  fetch('../assets/search-index.json').then((response) => response.json()).then((records) => {
    input?.addEventListener('input', () => {
      results.innerHTML = searchRecords(records, input.value).map((item) => `<li><a href="../docs/${item.slug}/"><strong>${item.title}</strong><span>${item.domain}</span></a></li>`).join('');
    });
  });
}
```

- [ ] **Step 3: Implement the output writer**

```js
import { cp, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { writeJson } from '../lib/fs-utils.mjs';
import { renderKnowledgeHome } from './home.mjs';
import { renderDomainPage } from './domain.mjs';
import { renderDocumentPage } from './document.mjs';

export async function renderLocalSite(model, outputDir) {
  await mkdir(path.join(outputDir, 'assets'), { recursive: true });
  await writeFile(path.join(outputDir, 'index.html'), renderKnowledgeHome(model), 'utf8');
  await cp('src/local/styles.css', path.join(outputDir, 'assets/local.css'));
  await cp('src/local/main.js', path.join(outputDir, 'assets/local.js'));
  await cp('src/local/search.js', path.join(outputDir, 'assets/search.js'));
  await writeJson(path.join(outputDir, 'assets/search-index.json'), model.search);
  for (const domain of model.domains) {
    const documents = model.documents.filter((doc) => doc.domain === domain.name);
    const directory = path.join(outputDir, 'domains', encodeURIComponent(domain.name));
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, 'index.html'), renderDomainPage({ ...domain, documents }), 'utf8');
  }
  const tree = model.documents.map((doc) => doc.relativePath);
  for (const document of model.documents) {
    const directory = path.join(outputDir, 'docs', ...document.slug.split('/'));
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, 'index.html'), renderDocumentPage({ document, tree }), 'utf8');
  }
}
```

- [ ] **Step 4: Run tests and commit**

Run: `npm test`

Expected: all tests PASS.

Run: `git add scripts/local/render.mjs src/local/search.js tests/local-search.test.mjs && git commit -m "feat: generate local site and search index"`

### Task 5: Implement V13 styles, interaction and verification

**Files:**
- Create: `src/local/styles.css`
- Create: `src/local/main.js`
- Create: `scripts/verify-local.mjs`

- [ ] **Step 1: Add the V13 CSS contract**

```css
:root{--ink:#080b11;--panel:#091327;--line:#294a86;--blue:#2f68ff;--text:#f7f9ff;--muted:#8fa0bf}*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;color:var(--text);background:var(--ink);font-family:Inter,"Noto Sans SC",sans-serif}.knowledge-hero{position:relative;min-height:760px;display:grid;grid-template-columns:minmax(560px,.9fr) minmax(700px,1.1fr);overflow:hidden;background-image:linear-gradient(rgba(112,137,187,.105) 1px,transparent 1px),linear-gradient(90deg,rgba(112,137,187,.105) 1px,transparent 1px);background-size:38px 38px;animation:grid-up 9s linear infinite}.hero-copy{padding:86px 5% 62px}.hero-copy h1{margin:42px 0 30px;font-size:clamp(56px,5.1vw,82px);line-height:1.2;letter-spacing:-.055em}.hero-copy h1 span{color:var(--blue)}.hero-copy h1 em{font-style:normal;color:transparent;-webkit-text-stroke:1.5px var(--text)}.hero-copy p{font-size:18px;line-height:1.85;color:#aab5ca}.map-column{display:flex;align-items:stretch;padding:92px 4% 62px}.knowledge-map{width:100%;border:1px solid var(--line);background:rgba(5,14,32,.82)}.map-canvas{position:relative;min-height:500px}.map-canvas svg{position:absolute;inset:0;width:100%;height:100%}.map-canvas path{fill:none;stroke:#2656bc;stroke-width:2}.knowledge-node{position:absolute;width:134px;height:80px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;text-align:center;color:var(--text);border:1px solid var(--line);background:#0a162c}.knowledge-node strong{font-size:15px}.knowledge-node span{font-size:10px;color:#7890bd}.node-1{left:3%;top:5%}.node-2{left:41%;top:5%}.node-3{right:3%;top:5%}.node-4{left:3%;top:42%}.node-5{right:3%;top:42%}.node-6{left:3%;bottom:5%}.node-7{left:41%;bottom:5%}.node-8{right:3%;bottom:5%}.map-center{position:absolute;left:50%;top:50%;width:145px;height:145px;display:flex;flex-direction:column;align-items:center;justify-content:center;transform:translate(-50%,-50%) rotate(45deg);border:1px solid var(--blue);animation:center-breathe 5.2s ease-in-out infinite}.map-center>*{transform:rotate(-45deg)}.doc-layout{min-height:100vh;display:grid;grid-template-columns:270px minmax(0,760px) 220px;justify-content:center;background:#f7f6f2;color:#17191f}.doc-tree,.doc-toc{padding:28px 20px;background:#eeece6}.doc-article{padding:54px 60px}.markdown-body{font-family:Georgia,"Noto Serif SC",serif;font-size:17px;line-height:1.85}.markdown-body img{max-width:100%}@keyframes grid-up{to{background-position:0 -38px}}@keyframes center-breathe{50%{transform:translate(-50%,-50%) rotate(45deg) scale(1.022);box-shadow:0 0 34px rgba(47,104,255,.24)}}@media(max-width:1100px){.knowledge-hero{grid-template-columns:1fr}.map-column{padding-top:20px}.doc-layout{grid-template-columns:220px minmax(0,1fr)}.doc-toc{display:none}}@media(max-width:720px){.knowledge-hero{display:block}.hero-copy{padding-inline:24px}.hero-copy h1{font-size:48px}.map-canvas{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:20px}.map-canvas svg,.map-center{display:none}.knowledge-node{position:static;width:auto;height:84px}.doc-layout{display:block}.doc-tree,.doc-toc{position:fixed;z-index:10;inset:60px auto 0 0;width:min(86vw,320px);display:none}.doc-tree.is-open,.doc-toc.is-open{display:block}.doc-article{padding:38px 22px}}@media(prefers-reduced-motion:reduce){*{animation:none!important;scroll-behavior:auto!important}}
```

- [ ] **Step 2: Add drawer, TOC and search-shortcut behavior**

```js
const tree = document.querySelector('.doc-tree');
const toc = document.querySelector('.doc-toc');
document.querySelector('[data-tree-toggle]')?.addEventListener('click', () => tree?.classList.toggle('is-open'));
document.querySelector('[data-toc-toggle]')?.addEventListener('click', () => toc?.classList.toggle('is-open'));
document.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    const target = document.querySelector('a[href*="search"]');
    if (target) { event.preventDefault(); target.click(); }
  }
  if (event.key === 'Escape') document.querySelectorAll('.is-open').forEach((item) => item.classList.remove('is-open'));
});
```

- [ ] **Step 3: Add structural verification**

```js
import { access, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve('dist-local');
const failures = [];
const home = await readFile(path.join(root, 'index.html'), 'utf8');
if ((home.match(/class="knowledge-node/g) || []).length !== 8) failures.push('知识首页节点不是 8 个');
const search = JSON.parse(await readFile(path.join(root, 'assets/search-index.json'), 'utf8'));
if (search.length !== 300) failures.push(`搜索索引应为 300，实际 ${search.length}`);
for (const record of search) {
  const page = path.join(root, 'docs', ...record.slug.split('/'), 'index.html');
  try { await access(page); } catch { failures.push(`文档页缺失: ${record.slug}`); }
}
if (failures.length) { console.error(failures.join('\n')); process.exitCode = 1; }
else console.log('LOCAL_VERIFY_OK documents=300 nodes=8');
```

- [ ] **Step 4: Generate and verify the real local site**

Run: `node scripts/build-knowledge.mjs && node scripts/verify-local.mjs`

Expected: `LOCAL_VERIFY_OK documents=300 nodes=8` after the Plan 4 coordinator calls `renderLocalSite`.

- [ ] **Step 5: Commit**

Run: `git add src/local scripts/verify-local.mjs && git commit -m "feat: add v13 styles and responsive local reading"`

## Plan 2 completion gate

- V13 home renders exactly eight nodes and dynamic total count.
- Desktop outer anchors differ by no more than 1px in browser measurement.
- Every model document has a generated page.
- Tree, article, TOC, backlinks, tags and search are usable.
- 1440px, 1024px and 390px views have no horizontal overflow.
- Reduced-motion mode stops the grid and center breathing animations.

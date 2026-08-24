# Public Portfolio Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the current one-page output with the approved dynamic-blueprint public portfolio, public detail pages, and a hard privacy gate while preserving the existing approved content model.

**Architecture:** Public rendering reads only `content/` records that pass the explicit public/non-draft filter. A small renderer produces the homepage plus project/article detail pages. Public assets are isolated from local assets, and an independent verifier scans every generated file for restricted records and sensitive patterns.

**Tech Stack:** Node.js 24 ESM, `node:test`, vanilla HTML/CSS/JavaScript, existing JSON content model

---

## Target file map

- Create `scripts/public/content.mjs`: validation, filtering and sorting.
- Create `scripts/public/shell.mjs`: public page shell and navigation.
- Create `scripts/public/home.mjs`: approved public homepage sections.
- Create `scripts/public/detail.mjs`: project and article detail pages.
- Create `scripts/public/render.mjs`: writes `dist-public` content.
- Create `src/public/styles.css`: dynamic-blueprint visual system.
- Create `src/public/main.js`: reveal, menu and motion behavior.
- Create `tests/public-content.test.mjs`, `tests/public-render.test.mjs`, `tests/public-privacy.test.mjs`.
- Create `scripts/verify-public.mjs`: independent output privacy and route checks.
- Modify `scripts/build.mjs`: call public and local builders through the final coordinator in Plan 4.

### Task 1: Isolate and test the public content gate

**Files:**
- Create: `scripts/public/content.mjs`
- Create: `tests/public-content.test.mjs`

- [ ] **Step 1: Write failing filter and validation tests**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { selectPublicEntries } from '../scripts/public/content.mjs';

test('public gate excludes private and draft entries', () => {
  const selected = selectPublicEntries([
    { title: '公开', summary: '可发布', visibility: 'public', status: 'active', order: 2, featured: false },
    { title: '私密', summary: '不可发布', visibility: 'private', status: 'active', order: 1, featured: true },
    { title: '草稿', summary: '不可发布', visibility: 'public', status: 'draft', order: 0, featured: true },
  ]);
  assert.deepEqual(selected.map((item) => item.title), ['公开']);
});

test('public gate rejects malformed public entries', () => {
  assert.throws(() => selectPublicEntries([{ title: '缺摘要', visibility: 'public', status: 'active' }]), /summary/);
});
```

- [ ] **Step 2: Run the tests and confirm failure**

Run: `node --test tests/public-content.test.mjs`

Expected: FAIL with `ERR_MODULE_NOT_FOUND`.

- [ ] **Step 3: Implement the content gate**

```js
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

function validatePublic(entry) {
  for (const key of ['title', 'summary', 'visibility', 'status']) {
    if (typeof entry[key] !== 'string' || !entry[key].trim()) throw new Error(`公开条目缺少 ${key}`);
  }
}

export function selectPublicEntries(entries) {
  const selected = entries.filter((entry) => entry?.visibility === 'public' && entry.status !== 'draft');
  selected.forEach(validatePublic);
  return selected.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || (a.order ?? 0) - (b.order ?? 0) || String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? '')));
}

async function readJson(filePath) { return JSON.parse(await readFile(filePath, 'utf8')); }

export async function loadPublicContent(root) {
  const contentRoot = path.join(root, 'content');
  const profile = await readJson(path.join(contentRoot, 'profile.json'));
  const now = await readJson(path.join(contentRoot, 'now.json'));
  if (profile.visibility !== 'public' || profile.status === 'draft') throw new Error('profile 未通过公开闸门');
  if (now.visibility !== 'public' || now.status === 'draft') throw new Error('now 未通过公开闸门');
  const loadDirectory = async (name) => Promise.all((await readdir(path.join(contentRoot, name))).filter((file) => file.endsWith('.json')).sort().map((file) => readJson(path.join(contentRoot, name, file))));
  return { profile, now, projects: selectPublicEntries(await loadDirectory('projects')), articles: selectPublicEntries(await loadDirectory('articles')) };
}
```

- [ ] **Step 4: Run the tests and commit**

Run: `node --test tests/public-content.test.mjs`

Expected: PASS.

Run: `git add scripts/public/content.mjs tests/public-content.test.mjs && git commit -m "feat: isolate public content gate"`

### Task 2: Render the public shell, homepage and detail pages

**Files:**
- Create: `scripts/public/shell.mjs`
- Create: `scripts/public/home.mjs`
- Create: `scripts/public/detail.mjs`
- Create: `tests/public-render.test.mjs`

- [ ] **Step 1: Write the failing public page tests**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderPublicHome } from '../scripts/public/home.mjs';
import { renderPublicDetail } from '../scripts/public/detail.mjs';

const content = { profile: { siteLabel: 'AI PRODUCT MANAGER', intro: '产品实践', about: ['背景'], experience: ['项目'], principles: [{ number: '01', title: '问题', description: '先定义问题' }] }, now: { title: '现在', items: ['学习'] }, projects: [], articles: [] };

test('home uses the approved headline and hides empty navigation', () => {
  const html = renderPublicHome(content);
  assert.match(html, /把真实问题/);
  assert.match(html, /可验收的 AI 产品/);
  assert.doesNotMatch(html, /href="#work"/);
});

test('detail renders summary, tags and body', () => {
  const html = renderPublicDetail({ title: '项目', summary: '摘要', tags: ['AI产品'], body: '正文', updatedAt: '2026-08-24' }, '项目');
  assert.match(html, /项目/);
  assert.match(html, /AI产品/);
  assert.match(html, /正文/);
});
```

- [ ] **Step 2: Run the tests and confirm failure**

Run: `node --test tests/public-render.test.mjs`

Expected: FAIL with missing renderer modules.

- [ ] **Step 3: Implement the public shell**

```js
export const escape = (value = '') => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');

export function renderPublicShell({ title, description, body, assetPrefix = './' }) {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${escape(description)}"><meta name="theme-color" content="#080b11"><title>${escape(title)}</title><link rel="stylesheet" href="${assetPrefix}assets/public.css"><script src="${assetPrefix}assets/public.js" defer></script></head><body><a class="skip-link" href="#main">跳到主要内容</a>${body}</body></html>`;
}
```

- [ ] **Step 4: Implement the homepage renderer**

```js
import { escape, renderPublicShell } from './shell.mjs';

const cards = (entries, kind) => entries.map((entry) => `<a class="work-card" href="${kind}/${encodeURIComponent(entry.slug || entry.title)}/"><span>${kind === 'projects' ? 'PROJECT' : 'WRITING'}</span><h3>${escape(entry.title)}</h3><p>${escape(entry.summary)}</p><ul>${(entry.tags || []).map((tag) => `<li>${escape(tag)}</li>`).join('')}</ul></a>`).join('');

export function renderPublicHome({ profile, now, projects, articles }) {
  const workNav = projects.length ? '<a href="#work">作品</a>' : '';
  const writingNav = articles.length ? '<a href="#writing">文章</a>' : '';
  const workSection = projects.length ? `<section id="work" class="light-section"><p class="section-index">03 / WORK</p><h2>把方法放进真实项目。</h2><div class="card-grid">${cards(projects, 'projects')}</div></section>` : '';
  const writingSection = articles.length ? `<section id="writing" class="light-section"><p class="section-index">04 / WRITING</p><h2>持续公开思考。</h2><div class="card-grid">${cards(articles, 'articles')}</div></section>` : '';
  const body = `<header class="public-nav"><a href="./">JIAMIN / AI PM</a><button data-menu-toggle aria-expanded="false">菜单</button><nav data-menu><a href="#about">关于</a>${workNav}${writingNav}<a href="#now">现在</a></nav></header><main id="main"><section class="public-hero"><div class="hero-copy" data-reveal><small>AI PRODUCT MANAGER / LEARNING IN PUBLIC</small><h1>把<span>真实问题，</span><br>做成能落地、<br><em>可验收的 AI 产品。</em></h1><p>${escape(profile.intro)}</p><a class="primary-action" href="#about">查看方法与实践</a></div><div class="hero-system" aria-label="产品路径"><div class="system-center">AI PM</div>${profile.principles.map((item, index) => `<div class="system-node n${index + 1}"><b>${escape(item.number)}</b><span>${escape(item.title)}</span></div>`).join('')}</div></section><section id="about" class="light-section"><p class="section-index">01 / ABOUT</p><h2>经验的交叉点，<br>也是产品的起点。</h2><div class="about-grid"><div>${profile.experience.map((item) => `<span>${escape(item)}</span>`).join('')}</div><div>${profile.about.map((item) => `<p>${escape(item)}</p>`).join('')}</div></div></section><section id="now" class="blue-section"><p class="section-index">02 / NOW</p><h2>${escape(now.title)}</h2><ol>${now.items.map((item, index) => `<li><span>0${index + 1}</span><p>${escape(item)}</p></li>`).join('')}</ol></section>${workSection}${writingSection}<section class="method-section"><p class="section-index">05 / METHOD</p><h2>做产品的方法，<br>从可验证的问题开始。</h2><div class="principles">${profile.principles.map((item) => `<article><span>${escape(item.number)}</span><h3>${escape(item.title)}</h3><p>${escape(item.description)}</p></article>`).join('')}</div></section></main><footer><strong>BUILD / LEARN / VERIFY</strong><a href="#main">回到顶部</a></footer>`;
  return renderPublicShell({ title: '蒋嘉敏｜AI 产品经理', description: profile.intro, body });
}
```

- [ ] **Step 5: Implement detail pages**

```js
import { escape, renderPublicShell } from './shell.mjs';

export function renderPublicDetail(entry, label) {
  const body = `<header class="public-nav"><a href="../../">JIAMIN / AI PM</a></header><main id="main" class="detail-page"><p class="section-index">${escape(label)} / ${escape(entry.updatedAt || '')}</p><h1>${escape(entry.title)}</h1><p class="detail-summary">${escape(entry.summary)}</p><ul class="detail-tags">${(entry.tags || []).map((tag) => `<li>${escape(tag)}</li>`).join('')}</ul><article>${escape(entry.body || '').split(/\n{2,}/).map((paragraph) => `<p>${paragraph.replaceAll('\n', '<br>')}</p>`).join('')}</article></main>`;
  return renderPublicShell({ title: `${entry.title}｜蒋嘉敏`, description: entry.summary, assetPrefix: '../../', body });
}
```

- [ ] **Step 6: Run tests and commit**

Run: `node --test tests/public-render.test.mjs`

Expected: PASS.

Run: `git add scripts/public/shell.mjs scripts/public/home.mjs scripts/public/detail.mjs tests/public-render.test.mjs && git commit -m "feat: render public portfolio pages"`

### Task 3: Write the public output tree

**Files:**
- Create: `scripts/public/render.mjs`
- Modify: `tests/public-render.test.mjs`

- [ ] **Step 1: Add a failing output-tree test**

```js
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { renderPublicSite } from '../scripts/public/render.mjs';

test('public renderer writes home and detail pages', async () => {
  const output = await mkdtemp(path.join(os.tmpdir(), 'public-site-'));
  const data = { ...content, projects: [{ title: '项目', summary: '摘要', visibility: 'public', status: 'active', slug: 'project', tags: [] }] };
  await renderPublicSite(data, output);
  assert.match(await readFile(path.join(output, 'index.html'), 'utf8'), /把真实问题/);
  assert.match(await readFile(path.join(output, 'projects/project/index.html'), 'utf8'), /项目/);
  await rm(output, { recursive: true, force: true });
});
```

- [ ] **Step 2: Implement output writing**

```js
import { cp, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { renderPublicHome } from './home.mjs';
import { renderPublicDetail } from './detail.mjs';

export async function renderPublicSite(content, outputDir) {
  await mkdir(path.join(outputDir, 'assets'), { recursive: true });
  await writeFile(path.join(outputDir, 'index.html'), renderPublicHome(content), 'utf8');
  await cp('src/public/styles.css', path.join(outputDir, 'assets/public.css'));
  await cp('src/public/main.js', path.join(outputDir, 'assets/public.js'));
  for (const [folder, entries, label] of [['projects', content.projects, '项目'], ['articles', content.articles, '文章']]) {
    for (const entry of entries) {
      const slug = encodeURIComponent(entry.slug || entry.title);
      const directory = path.join(outputDir, folder, slug);
      await mkdir(directory, { recursive: true });
      await writeFile(path.join(directory, 'index.html'), renderPublicDetail(entry, label), 'utf8');
    }
  }
}
```

- [ ] **Step 3: Run tests and commit**

Run: `node --test tests/public-render.test.mjs`

Expected: PASS.

Run: `git add scripts/public/render.mjs tests/public-render.test.mjs && git commit -m "feat: write public multi-page output"`

### Task 4: Implement the dynamic-blueprint visual system

**Files:**
- Create: `src/public/styles.css`
- Create: `src/public/main.js`

- [ ] **Step 1: Add the public CSS**

```css
:root{--ink:#080b11;--paper:#f4f3ef;--white:#fff;--blue:#2f68ff;--line:#d3d2cc;--muted:#626975}*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;color:#11141a;background:var(--paper);font-family:Inter,"Noto Sans SC",sans-serif}.public-nav{position:sticky;z-index:20;top:0;height:64px;display:flex;align-items:center;justify-content:space-between;padding:0 3vw;color:#eef3ff;background:var(--ink);border-bottom:1px solid #27334d}.public-nav nav{display:flex;gap:30px}.public-nav button{display:none}.public-hero{position:relative;min-height:760px;display:grid;grid-template-columns:minmax(0,1fr) minmax(460px,.72fr);align-items:center;gap:5vw;padding:90px 6vw 74px;overflow:hidden;color:#f7f9ff;background-color:var(--ink);background-image:linear-gradient(rgba(112,137,187,.105) 1px,transparent 1px),linear-gradient(90deg,rgba(112,137,187,.105) 1px,transparent 1px);background-size:38px 38px;animation:grid-up 12s linear infinite}.public-hero:before{content:"";position:absolute;left:0;right:0;top:0;height:90px;background:linear-gradient(#2f68ff22,transparent);filter:blur(8px);animation:edge-light 6.4s ease-in-out infinite}.hero-copy{position:relative;z-index:2}.hero-copy h1{margin:38px 0 28px;font-size:clamp(62px,6vw,100px);line-height:1.12;letter-spacing:-.065em}.hero-copy h1 span{color:var(--blue)}.hero-copy h1 em{font-style:normal;color:transparent;-webkit-text-stroke:1.5px #f7f9ff}.hero-copy p{max-width:680px;color:#aeb9cd;font-size:18px;line-height:1.8}.primary-action{display:inline-flex;margin-top:26px;padding:15px 20px;color:var(--ink);background:#fff}.hero-system{position:relative;min-height:480px;border:1px solid #294a86;background:#071227cc}.system-center,.system-node{position:absolute;display:flex;align-items:center;justify-content:center;border:1px solid #315fc3;background:#0a162c}.system-center{left:50%;top:50%;width:150px;height:150px;transform:translate(-50%,-50%) rotate(45deg);animation:system-breathe 5.5s ease-in-out infinite}.system-node{width:130px;height:72px;gap:9px}.n1{left:8%;top:12%}.n2{right:8%;top:22%}.n3{left:8%;bottom:22%}.n4{right:8%;bottom:10%}.light-section,.blue-section,.method-section,.detail-page{padding:120px max(6vw,24px)}.light-section h2,.blue-section h2,.method-section h2{font-size:clamp(48px,6vw,88px);line-height:1.02;letter-spacing:-.055em}.about-grid{display:grid;grid-template-columns:.45fr 1fr;gap:8vw;margin-top:70px}.about-grid>div:first-child{display:grid;gap:8px}.about-grid span{padding:18px;border-bottom:1px solid var(--line)}.about-grid p{font-size:clamp(24px,3vw,42px);line-height:1.4}.blue-section{color:white;background:var(--blue)}.blue-section li{display:grid;grid-template-columns:60px 1fr;padding:25px 0;border-top:1px solid #ffffff66}.card-grid,.principles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));margin-top:70px}.work-card,.principles article{min-height:280px;padding:30px;border:1px solid var(--line);background:#fff}.method-section{color:#f7f9ff;background:var(--ink)}.principles{grid-template-columns:repeat(4,minmax(0,1fr))}.principles article{color:#f7f9ff;background:#0f1420;border-color:#293149}.detail-page{max-width:1000px;margin:auto}.detail-page h1{font-size:clamp(54px,7vw,96px)}.detail-summary{font-size:24px;line-height:1.6}.detail-page article{max-width:760px;margin-top:60px;font-family:Georgia,"Noto Serif SC",serif;font-size:18px;line-height:1.9}footer{display:flex;justify-content:space-between;padding:34px 6vw;background:#fff}@keyframes grid-up{to{background-position:0 -38px}}@keyframes edge-light{50%{opacity:.95;transform:translateY(10px)}}@keyframes system-breathe{50%{transform:translate(-50%,-50%) rotate(45deg) scale(1.02);box-shadow:0 0 30px #2f68ff44}}@media(max-width:900px){.public-hero{grid-template-columns:1fr}.hero-system{min-height:400px}.about-grid{grid-template-columns:1fr}.principles{grid-template-columns:1fr 1fr}}@media(max-width:620px){.public-nav button{display:block}.public-nav nav{position:absolute;left:0;right:0;top:64px;display:none;padding:20px;background:var(--ink)}.public-nav nav.is-open{display:grid}.public-hero{padding-inline:22px}.hero-copy h1{font-size:50px}.hero-system{min-height:330px}.system-node{width:104px}.card-grid,.principles{grid-template-columns:1fr}}@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
```

- [ ] **Step 2: Add accessible menu and reveal behavior**

```js
const button = document.querySelector('[data-menu-toggle]');
const menu = document.querySelector('[data-menu]');
button?.addEventListener('click', () => {
  const open = button.getAttribute('aria-expanded') !== 'true';
  button.setAttribute('aria-expanded', String(open));
  menu?.classList.toggle('is-open', open);
});
document.querySelectorAll('[data-menu] a').forEach((link) => link.addEventListener('click', () => {
  button?.setAttribute('aria-expanded', 'false');
  menu?.classList.remove('is-open');
}));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reduced) {
  const observer = new IntersectionObserver((entries) => entries.forEach((entry) => entry.target.classList.toggle('is-visible', entry.isIntersecting)), { threshold: .12 });
  document.querySelectorAll('[data-reveal]').forEach((item) => observer.observe(item));
}
```

- [ ] **Step 3: Check syntax and commit**

Run: `node --check src/public/main.js`

Expected: no output and exit code `0`.

Run: `git add src/public && git commit -m "feat: add public dynamic-blueprint design"`

### Task 5: Add independent public privacy verification

**Files:**
- Create: `scripts/verify-public.mjs`
- Create: `tests/public-privacy.test.mjs`

- [ ] **Step 1: Write the red test fixture**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { findPublicLeaks } from '../scripts/verify-public.mjs';

test('privacy verifier detects restricted markers and secret formats', () => {
  const leaks = findPublicLeaks('private PRIVACY_TEST_DO_NOT_PUBLISH sk-abcdefghijklmnopqrstuvwxyz123456');
  assert.ok(leaks.length >= 2);
});
```

- [ ] **Step 2: Implement the verifier**

```js
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const patterns = [
  [/PRIVACY_TEST_DO_NOT_PUBLISH/i, '隐私测试标记'],
  [/data-visibility=["']private/i, 'private 标记'],
  [/data-status=["']draft/i, 'draft 标记'],
  [/\bsk-[A-Za-z0-9_-]{20,}\b/, 'API 密钥格式'],
  [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i, '邮箱格式'],
  [/(?<!\d)1[3-9]\d{9}(?!\d)/, '手机号格式'],
];

export function findPublicLeaks(text) { return patterns.filter(([pattern]) => pattern.test(text)).map(([, label]) => label); }

async function collectHtml(root) {
  const files = [];
  for (const entry of await readdir(root, { withFileTypes: true })) {
    const target = path.join(root, entry.name);
    if (entry.isDirectory()) files.push(...await collectHtml(target));
    if (entry.isFile() && entry.name.endsWith('.html')) files.push(target);
  }
  return files;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const root = path.resolve('dist-public');
  const failures = [];
  for (const file of await collectHtml(root)) for (const leak of findPublicLeaks(await readFile(file, 'utf8'))) failures.push(`${path.relative(root, file)}: ${leak}`);
  if (failures.length) { console.error(failures.join('\n')); process.exitCode = 1; }
  else console.log('PUBLIC_VERIFY_OK privacy=pass');
}
```

- [ ] **Step 3: Run tests and commit**

Run: `node --test tests/public-privacy.test.mjs`

Expected: PASS.

Run: `git add scripts/verify-public.mjs tests/public-privacy.test.mjs && git commit -m "test: enforce public output privacy"`

## Plan 3 completion gate

- Approved headline and dynamic-blueprint hero render correctly.
- Empty project/article categories disappear from both navigation and page sections.
- All public detail pages are generated from approved records only.
- Privacy red/green test proves restricted content cannot pass.
- Public page has no local-vault links, local search index or private attachments.
- 1440px, 1024px and 390px views have no horizontal overflow or console errors.

import test from 'node:test';
import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { buildKnowledge } from '../scripts/build-knowledge.mjs';
import { renderMarkdown } from '../scripts/local/markdown.mjs';
import { renderKnowledgeHome } from '../scripts/local/home.mjs';
import { renderDomainPage } from '../scripts/local/domain.mjs';
import { renderDocumentPage } from '../scripts/local/document.mjs';
import { renderLocalSite } from '../scripts/local/render.mjs';

test('markdown renderer preserves GFM and converts resolved and unresolved Obsidian links', () => {
  const target = { relativePath: '10-AI产品经理学习/问题定义.md', slug: '10-AI%E4%BA%A7%E5%93%81%E7%BB%8F%E7%90%86%E5%AD%A6%E4%B9%A0/%E9%97%AE%E9%A2%98%E5%AE%9A%E4%B9%89', title: '问题定义' };
  const document = {
    title: '需求验证', markdown: '# 需求验证\n查看 [[问题定义#判断问题|问题]] 与 [[不存在]]。\n- [x] 已验证',
    headings: [{ level: 1, text: '需求验证', id: '需求验证' }],
    resolvedLinks: [
      { status: 'resolved', relativePath: target.relativePath, label: '问题', heading: '判断问题', embed: false },
      { status: 'missing', label: '不存在', target: '不存在', embed: false },
    ],
    attachments: [],
  };
  const html = renderMarkdown(document, { documentsByPath: new Map([[target.relativePath, target]]), assets: new Map() });
  assert.match(html, /<h1 id="需求验证">需求验证<\/h1>/);
  const linkedHref = /href="([^"]+)">问题<\/a>/.exec(html)?.[1];
  assert.equal(decodeURIComponent(linkedHref.split('#')[1]), '判断问题');
  assert.match(html, /class="unresolved-link"/);
  assert.match(html, /type="checkbox"[^>]+checked/);
});

test('knowledge home renders the V13 contract, eight domains, recents and learning path', () => {
  const names = [
    ['10-AI产品经理学习', 'AI 产品学习', 20], ['20-产品项目与作品集', '项目与作品', 14],
    ['30-AI行业研究', '行业研究', 6], ['40-职业发展', '职业发展', 2],
    ['50-公开主页', '公开表达', 7], ['60-AI第二大脑', 'AI 第二大脑', 70],
    ['80-工具与通识', '工具与通识', 7], ['AI产品经理课程', '课程资料', 172],
  ];
  const html = renderKnowledgeHome({
    totalDocuments: 300,
    domains: names.map(([name, label, count]) => ({ name, label, count, visible: true })),
    recent: [{ title: '最近文档', slug: 'recent', domain: '10-AI产品经理学习', updatedAt: '2026-08-24' }],
  });
  const visibleText = html.replace(/<[^>]+>/gu, '').replace(/\s+/gu, ' ');
  assert.match(visibleText, /把分散的学习/);
  assert.match(visibleText, /连成可检索、/);
  assert.equal((html.match(/class="knowledge-node/g) || []).length, 8);
  assert.match(html, /data-total="300"/);
  assert.match(html, /data-align-top/);
  assert.match(html, /data-align-bottom/);
  assert.match(html, /rel="icon" href="data:image\/svg\+xml/);
  assert.match(html, /当前学习路径/);
  assert.match(html, /最近文档/);
});

test('domain and document pages expose domain structure and quiet three-column reading', async () => {
  const model = await buildKnowledge(path.resolve('tests/fixtures/vault'));
  const domain = model.domains.find((item) => item.name === '10-AI产品经理学习');
  const documents = model.documents.filter((item) => item.domain === domain.name);
  const domainHtml = renderDomainPage({ domain, documents, tags: model.tags });
  assert.match(domainHtml, /知识域/);
  assert.match(domainHtml, /需求验证/);
  assert.match(domainHtml, /子目录/);

  const document = documents.find((item) => item.title === '需求验证');
  const page = renderDocumentPage({ document, model });
  for (const marker of ['class="doc-tree', 'class="doc-article', 'class="doc-toc', '反向链接', '相关文档']) assert.match(page, new RegExp(marker));
  assert.match(page, /data-tree-toggle/);
  assert.match(page, /data-toc-toggle/);
});

test('local renderer writes home, every document, domains, search and tag routes', async () => {
  const output = await mkdtemp(path.join(os.tmpdir(), 'local-site-'));
  const vault = path.resolve('tests/fixtures/vault');
  const model = await buildKnowledge(vault);
  const report = await renderLocalSite(model, output, { vaultRoot: vault });
  assert.equal(report.documents, 5);
  assert.equal(report.missingAttachments, 1);
  await access(path.join(output, 'index.html'));
  await access(path.join(output, 'search/index.html'));
  await access(path.join(output, 'tags/index.html'));
  for (const document of model.documents) await access(path.join(output, 'docs', ...document.slug.split('/').map(decodeURIComponent), 'index.html'));
  assert.equal(JSON.parse(await readFile(path.join(output, 'assets/search-index.json'), 'utf8')).length, 5);
  await rm(output, { recursive: true, force: true });
});

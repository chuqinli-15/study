import test from 'node:test';
import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { buildKnowledge } from '../scripts/build-knowledge.mjs';
import { createKnowledgeModel } from '../scripts/knowledge/model.mjs';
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

test('knowledge home renders the local closed-loop contract from lifecycle, project and library model data', () => {
  const lifecycle = [
    ['discover', '发现机会'], ['define', '定义产品'], ['ai-solution', '设计 AI 方案'],
    ['prototype', '原型与构建'], ['validate', '验证与交付'], ['iterate', '运营与迭代'],
  ].map(([key, label], index) => ({
    key,
    label,
    core: index === 1 ? [] : [{ title: `${label}核心`, slug: `core-${key}` }],
    supporting: index === 1 ? [{ title: '定义支撑', slug: 'define-support' }] : [],
  }));
  const html = renderKnowledgeHome({
    totalDocuments: 12,
    generatedAt: '2026-08-31T09:30:00.000Z',
    lifecycle,
    projects: [{
      title: '需求确认助手', slug: 'project-home', maturity: 'design',
      evidence: { completeStages: ['discover', 'define'], rows: [{ stage: 'discover', evidenceGap: '访谈样本不足', nextStep: '继续访谈' }], warnings: [] },
    }, {
      title: '缺少证据表项目', slug: 'missing-evidence', maturity: 'concept',
      evidence: { completeStages: [], rows: [], warnings: [{ code: 'missing-evidence-table' }] },
    }],
    library: { total: 12, countsByDomain: {
      '10-AI产品经理知识': 5, '20-项目实践与证据': 1, '30-行业与商业': 1, '40-职业与表达': 1,
      '50-公开候选内容': 1, '60-工具与技能实践': 1, '99-系统与归档': 1, 'AI产品经理课程': 1,
    } },
    recent: [{ title: '最近文档', slug: 'recent', updatedAt: '2026-08-24' }],
    issues: [{ code: 'missing-link' }],
    classificationWarnings: [{ code: 'missing-maturity' }],
  });
  assert.match(html, /从知识输入到可验证的 AI 产品判断/);
  assert.match(html, /LOCAL READ ONLY/);
  assert.match(html, /本地只读；阶段可回退，不是瀑布流程。/);
  assert.match(html, /href="\/lifecycle\/"/);
  assert.match(html, /href="\/projects\/"/);
  assert.equal((html.match(/class="lifecycle-stage-card"/g) || []).length, 6);
  assert.equal((html.match(/data-lifecycle-stage=/g) || []).length, 6);
  assert.match(html, /发现机会核心/);
  assert.match(html, /核心 1 篇/);
  assert.match(html, /支撑 1 篇/);
  assert.match(html, /href="\/docs\/core-discover\/"/);
  assert.match(html, /暂未形成核心判断/);
  assert.match(html, /需求确认助手/);
  assert.match(html, /当前成熟度：设计阶段 design/);
  assert.match(html, /已形成证据阶段：2 \/ 6/);
  assert.match(html, /证据缺口：访谈样本不足/);
  assert.match(html, /下一步：继续访谈/);
  assert.match(html, /尚未形成可识别的工作闭环证据表/);
  assert.doesNotMatch(html, /missing-evidence-table/);
  assert.match(html, /资料库共 12 篇/);
  assert.equal((html.match(/class="library-category"/g) || []).length, 8);
  assert.deepEqual([...html.matchAll(/class="library-category">([^<]+)</gu)].map((match) => match[1]), [
    'AI 产品经理知识：5 篇', '项目实践与证据：1 篇', '工具与技能实践：1 篇', '行业与商业：1 篇',
    '职业与表达：1 篇', '公开候选内容：1 篇', '系统与归档：1 篇', '课程来源：1 篇',
  ]);
  assert.match(html, /AI 产品经理知识：5 篇/);
  assert.match(html, /课程来源：1 篇/);
  assert.doesNotMatch(html, /10-AI产品经理知识|AI产品经理课程：/);
  assert.match(html, /课程来源层，不等于已掌握/);
  assert.match(html, /最近文档/);
  assert.match(html, /<dt>构建时间：<\/dt><dd>2026-08-31<\/dd>/);
  assert.match(html, /<dt>文档总数：<\/dt><dd>12<\/dd>/);
  assert.match(html, /<dt>链接问题：<\/dt><dd>1<\/dd>/);
  assert.match(html, /<dt>分类警告：<\/dt><dd>1<\/dd>/);
});

test('domain and document pages expose domain structure and quiet three-column reading', async () => {
  const model = await buildKnowledge(path.resolve('tests/fixtures/vault-v2'));
  const domain = model.domains.find((item) => item.name === '10-AI产品经理知识');
  const documents = model.documents.filter((item) => item.domain === domain.name);
  const domainHtml = renderDomainPage({ domain, documents, tags: model.tags });
  assert.match(domainHtml, /资料库/);
  assert.doesNotMatch(domainHtml, />知识域</u);
  assert.match(domainHtml, /需求/);
  assert.match(domainHtml, /子目录/);

  const document = documents.find((item) => item.title === '需求');
  const page = renderDocumentPage({ document, model });
  for (const marker of ['class="doc-tree', 'class="doc-article', 'class="doc-toc', '反向链接', '相关文档']) assert.match(page, new RegExp(marker));
  assert.match(page, /data-tree-toggle/);
  assert.match(page, /data-toc-toggle/);
});

test('library routes, domain boundaries and document metadata preserve their evidence meaning', async () => {
  const model = await buildKnowledge(path.resolve('tests/fixtures/vault-v2'));
  const domainPage = (name) => {
    const domain = model.domains.find((item) => item.name === name);
    return renderDomainPage({ domain, documents: model.documents.filter((item) => item.domain === name), tags: model.tags });
  };

  assert.match(domainPage('AI产品经理课程'), /课程来源/);
  assert.match(domainPage('AI产品经理课程'), /不会自动进入工作闭环/);
  assert.match(domainPage('99-系统与归档'), /系统与归档/);
  assert.match(domainPage('50-公开候选内容'), /候选不等于已获准发布/);

  const knowledge = {
    ...model.documents.find((item) => item.title === '需求'),
    frontmatter: { type: 'knowledge', knowledge_role: 'core', lifecycle_stage: 'discover' },
    classification: { kind: 'lifecycle-core', type: 'knowledge', knowledgeRole: 'core', lifecycleStage: 'discover', maturity: '', visibility: 'private', publishStatus: '', isPublicationCandidate: false },
  };
  const project = {
    ...model.documents.find((item) => item.title === '项目'),
    classification: { kind: 'project-home', type: 'project', knowledgeRole: '', lifecycleStage: '', maturity: 'prototype', visibility: 'private', publishStatus: '', isPublicationCandidate: false },
  };
  const candidate = {
    ...knowledge,
    frontmatter: { visibility: 'public', publish_status: 'candidate' },
    classification: { kind: 'library', knowledgeRole: '', lifecycleStage: '', maturity: '', visibility: 'public', publishStatus: 'candidate', isPublicationCandidate: true },
  };
  const source = {
    ...knowledge,
    classification: { kind: 'source-library', type: 'knowledge', knowledgeRole: 'source', lifecycleStage: 'discover', maturity: '', visibility: 'private', publishStatus: '', isPublicationCandidate: false },
  };
  for (const [document, marker] of [
    [knowledge, '知识角色：core'],
    [project, '当前表达边界由可检查证据决定'],
    [candidate, '公开候选，尚未批准'],
    [source, '来源材料，不等于已掌握'],
  ]) assert.match(renderDocumentPage({ document, model }), new RegExp(marker));
  const sourceHtml = renderDocumentPage({ document: source, model });
  assert.match(sourceHtml, /知识角色：source/);
  assert.match(sourceHtml, /工作阶段：发现机会/);
  assert.doesNotMatch(renderDocumentPage({ document: { ...candidate, classification: { kind: 'library', knowledgeRole: '', lifecycleStage: '', maturity: '', visibility: 'private', publishStatus: '', isPublicationCandidate: false } }, model }), /公开候选，尚未批准/);
  assert.doesNotMatch(renderDocumentPage({ document: { ...knowledge, classification: { kind: 'library', knowledgeRole: '', lifecycleStage: '', maturity: '' }, frontmatter: { knowledge_role: '<选择知识角色>' } }, model }), /选择知识角色/);

  const output = await mkdtemp(path.join(os.tmpdir(), 'local-library-'));
  await renderLocalSite(model, output);
  const library = await readFile(path.join(output, 'library/index.html'), 'utf8');
  assert.match(library, /资料库/);
  for (const domain of model.domains) {
    assert.match(library, new RegExp(domain.label));
    assert.match(library, new RegExp(`href="/domains/${encodeURIComponent(domain.name)}/"`));
  }
  await rm(output, { recursive: true, force: true });
});

test('domain directory links use a decoded id that matches their encoded fragment', () => {
  const html = renderDomainPage({
    domain: { name: '10-AI产品经理知识', label: 'AI 产品经理知识', layer: 'knowledge', count: 1, latestUpdatedAt: '' },
    documents: [{ relativePath: '10-AI产品经理知识/需求 空格/指南/文档.md', slug: 'document', title: '文档', tags: [], updatedAt: '' }],
    tags: [],
  });
  assert.match(html, /href="#docs-%E9%9C%80%E6%B1%82%20%E7%A9%BA%E6%A0%BC%20%2F%20%E6%8C%87%E5%8D%97"/);
  assert.match(html, /id="docs-需求 空格 \/ 指南"/);
});

test('model classification drives candidate and source document boundaries', () => {
  const document = (relativePath, title, frontmatter) => ({
    relativePath, title, tags: [], aliases: [], plainText: '正文', headings: [], outgoing: [], backlinks: [], attachments: [], updatedAt: '', markdown: '', frontmatter,
  });
  const model = createKnowledgeModel([
    document('30-行业与商业/来源.md', '来源', { type: 'knowledge', knowledge_role: 'source', lifecycle_stage: 'discover', visibility: 'private' }),
    document('30-行业与商业/无阶段来源.md', '无阶段来源', { type: 'knowledge', knowledge_role: 'source', visibility: 'private' }),
    document('50-公开候选内容/候选.md', '候选', { type: 'public-draft', visibility: 'public', publish_status: 'candidate' }),
  ], []);
  const sourcePage = renderDocumentPage({ document: model.documents.find((item) => item.title === '来源'), model });
  const sourceWithoutStagePage = renderDocumentPage({ document: model.documents.find((item) => item.title === '无阶段来源'), model });
  const candidatePage = renderDocumentPage({ document: model.documents.find((item) => item.title === '候选'), model });

  for (const marker of ['知识角色：source', '工作阶段：发现机会', '来源材料，不等于已掌握']) assert.match(sourcePage, new RegExp(marker));
  assert.match(sourceWithoutStagePage, /知识角色：source/);
  assert.match(sourceWithoutStagePage, /来源材料，不等于已掌握/);
  assert.doesNotMatch(sourceWithoutStagePage, /工作阶段：/);
  assert.match(candidatePage, /公开候选，尚未批准/);
});

test('local renderer writes home, every document, domains, search and tag routes', async () => {
  const output = await mkdtemp(path.join(os.tmpdir(), 'local-site-'));
  const vault = path.resolve('tests/fixtures/vault-v2');
  const model = await buildKnowledge(vault);
  const report = await renderLocalSite(model, output, { vaultRoot: vault });
  assert.equal(report.documents, 9);
  assert.equal(report.missingAttachments, 0);
  await access(path.join(output, 'index.html'));
  await access(path.join(output, 'search/index.html'));
  await access(path.join(output, 'library/index.html'));
  await access(path.join(output, 'tags/index.html'));
  for (const document of model.documents) await access(path.join(output, 'docs', ...document.slug.split('/').map(decodeURIComponent), 'index.html'));
  assert.equal(JSON.parse(await readFile(path.join(output, 'assets/search-index.json'), 'utf8')).length, 9);
  await rm(output, { recursive: true, force: true });
});

test('local renderer keeps empty configured roots in the library, report and domain routes', async () => {
  const fullModel = await buildKnowledge(path.resolve('tests/fixtures/vault-v2'));
  const model = createKnowledgeModel([fullModel.documents.find((document) => document.domain === '10-AI产品经理知识')], []);
  const output = await mkdtemp(path.join(os.tmpdir(), 'local-empty-roots-'));
  const report = await renderLocalSite(model, output);

  assert.equal(report.domains, model.domains.length);
  for (const domain of model.domains) await access(path.join(output, 'domains', domain.name, 'index.html'));
  const library = await readFile(path.join(output, 'library/index.html'), 'utf8');
  assert.match(library, /系统与归档<\/strong><span>0 篇文档/);
  await rm(output, { recursive: true, force: true });
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { domainDefinitions } from '../config/site.config.mjs';
import { createKnowledgeModel } from '../scripts/knowledge/model.mjs';

test('model exposes dynamic counts, hierarchy, tags, relations and searchable text', () => {
  const documents = [
    {
      relativePath: '10-AI产品经理知识/方法/A.md', title: '需求验证', tags: ['AI产品'], aliases: [],
      plainText: '验证问题', headings: [], outgoing: [{ relativePath: '10-AI产品经理知识/方法/B.md' }], backlinks: [],
      attachments: [], updatedAt: '2026-08-24', markdown: '# A',
    },
    {
      relativePath: '10-AI产品经理知识/方法/B.md', title: '问题定义', tags: ['AI产品'], aliases: [],
      plainText: '定义问题', headings: [], outgoing: [], backlinks: ['10-AI产品经理知识/方法/A.md'],
      attachments: [], updatedAt: '2026-08-23', markdown: '# B',
    },
  ];
  const model = createKnowledgeModel(documents, []);
  const aiPmDomain = model.domains.find((domain) => domain.name === '10-AI产品经理知识');
  assert.equal(model.totalDocuments, 2);
  assert.equal(aiPmDomain.count, 2);
  assert.equal(aiPmDomain.label, 'AI 产品经理知识');
  assert.equal(model.tree.children[0].children[0].name, '方法');
  assert.match(model.search[0].text, /需求验证 AI产品 验证问题 10-AI产品经理知识\/方法\/A.md/);
  assert.equal(model.documents[0].related[0].relativePath, '10-AI产品经理知识/方法/B.md');
  assert.deepEqual(model.tags[0], { name: 'AI产品', count: 2, paths: ['10-AI产品经理知识/方法/A.md', '10-AI产品经理知识/方法/B.md'] });
  assert.deepEqual(model.domains.map((domain) => domain.name), domainDefinitions.map((domain) => domain.name));
  assert.equal(model.domains.find((domain) => domain.name === 'AI产品经理课程').count, 0);
});

test('model exposes classified lifecycle, project and library views without hiding invalid documents', () => {
  const document = (relativePath, frontmatter) => ({
    relativePath, title: relativePath, tags: [], aliases: [], plainText: '正文', headings: [], outgoing: [], backlinks: [],
    attachments: [], updatedAt: '', markdown: '', frontmatter,
  });
  const model = createKnowledgeModel([
    document('10-AI产品经理知识/核心.md', { type: 'knowledge', knowledge_role: 'core', lifecycle_stage: 'discover' }),
    document('30-行业与商业/支撑.md', { type: 'knowledge', knowledge_role: 'supporting', lifecycle_stage: 'define' }),
    document('AI产品经理课程/课程.md', { type: 'knowledge', knowledge_role: 'core', lifecycle_stage: 'discover' }),
    document('20-项目实践与证据/助手/项目首页.md', { type: 'project', maturity: 'validated' }),
    document('20-项目实践与证据/助手/复盘.md', { type: 'project', maturity: 'prototype' }),
    document('10-AI产品经理知识/模板.md', { type: 'knowledge', knowledge_role: '<选择知识角色>', lifecycle_stage: 'discover', maturity: 'prototype' }),
  ], []);

  const discover = model.lifecycle.find((stage) => stage.key === 'discover');
  assert.deepEqual(discover.core.map((item) => item.relativePath), ['10-AI产品经理知识/核心.md']);
  assert.deepEqual(model.lifecycle.find((stage) => stage.key === 'define').supporting.map((item) => item.relativePath), ['30-行业与商业/支撑.md']);
  assert.equal(discover.core.some((item) => item.relativePath === 'AI产品经理课程/课程.md'), false);
  assert.deepEqual(model.projects.map((item) => item.relativePath), ['20-项目实践与证据/助手/项目首页.md']);
  assert.equal(model.library.total, 6);
  assert.deepEqual(model.library.countsByDomain, {
    '10-AI产品经理知识': 2,
    '20-项目实践与证据': 2,
    '30-行业与商业': 1,
    'AI产品经理课程': 1,
  });
  assert.equal(model.documents.find((item) => item.relativePath.endsWith('/模板.md')).classification.kind, 'library');
  assert.deepEqual(model.classificationWarnings, [
    {
      relativePath: '10-AI产品经理知识/模板.md',
      code: 'invalid-knowledge-role', field: 'knowledge_role', value: '<选择知识角色>',
    },
  ]);
  assert.deepEqual(model.search.find((item) => item.path.endsWith('/核心.md')).type, 'knowledge');
  assert.deepEqual(model.search.find((item) => item.path.endsWith('/核心.md')).knowledgeRole, 'core');
  assert.deepEqual(model.search.find((item) => item.path.endsWith('/核心.md')).lifecycleStage, 'discover');
  assert.deepEqual(model.search.find((item) => item.path.endsWith('/项目首页.md')).maturity, 'validated');
  assert.deepEqual(model.search.find((item) => item.path.endsWith('/复盘.md')).maturity, '');
  assert.deepEqual(model.search.find((item) => item.path.endsWith('/模板.md')).maturity, '');
  assert.deepEqual(model.search.find((item) => item.path.endsWith('/课程.md')).libraryKind, 'source-library');
});

test('model keeps validated publication state available to local rendering and search', () => {
  const document = {
    relativePath: '50-公开候选内容/案例.md', title: '候选案例', tags: [], aliases: [], plainText: '候选正文', headings: [], outgoing: [], backlinks: [],
    attachments: [], updatedAt: '', markdown: '', frontmatter: { type: 'public-draft', visibility: 'public', publish_status: 'candidate' },
  };
  const model = createKnowledgeModel([document], []);
  assert.deepEqual(model.documents[0].classification, {
    kind: 'library', libraryKind: 'library', type: 'public-draft', knowledgeRole: '', lifecycleStage: '', maturity: '',
    visibility: 'public', publishStatus: 'candidate', isPublicationCandidate: true, classificationWarnings: [],
  });
  assert.deepEqual(model.search[0].visibility, 'public');
  assert.deepEqual(model.search[0].publishStatus, 'candidate');
  assert.equal(model.search[0].isPublicationCandidate, true);
});

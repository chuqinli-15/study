import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyDocument,
  isProjectHome,
  knowledgeRoles,
  lifecycleStages,
  projectMaturities,
} from '../scripts/knowledge/classify.mjs';

test('classification exports the controlled lifecycle vocabulary', () => {
  assert.deepEqual(lifecycleStages, [
    { key: 'discover', label: '发现机会' },
    { key: 'define', label: '定义产品' },
    { key: 'ai-solution', label: '设计 AI 方案' },
    { key: 'prototype', label: '原型与构建' },
    { key: 'validate', label: '验证与交付' },
    { key: 'iterate', label: '运营与迭代' },
  ]);
  assert.deepEqual(knowledgeRoles, ['core', 'supporting', 'source']);
  assert.deepEqual(projectMaturities, ['concept', 'design', 'prototype', 'validated']);
});

test('classification places valid knowledge core in its lifecycle stage', () => {
  const result = classifyDocument({
    relativePath: '10-AI产品经理知识/需求/机会.md',
    frontmatter: { type: 'knowledge', knowledge_role: 'core', lifecycle_stage: 'discover' },
  });
  assert.deepEqual(result, {
    kind: 'lifecycle-core',
    libraryKind: 'lifecycle-core',
    type: 'knowledge',
    knowledgeRole: 'core',
    lifecycleStage: 'discover',
    maturity: '',
    visibility: '',
    publishStatus: '',
    isPublicationCandidate: false,
    classificationWarnings: [],
  });
});

test('classification keeps supporting knowledge distinct and course files in source library', () => {
  const supporting = classifyDocument({
    relativePath: '30-行业与商业/竞品.md',
    frontmatter: { type: 'knowledge', knowledge_role: 'supporting', lifecycle_stage: 'define' },
  });
  const course = classifyDocument({
    relativePath: 'AI产品经理课程/课程笔记.md',
    frontmatter: { type: 'knowledge', knowledge_role: 'core', lifecycle_stage: 'discover' },
  });
  assert.equal(supporting.kind, 'lifecycle-supporting');
  assert.equal(supporting.lifecycleStage, 'define');
  assert.equal(course.kind, 'source-library');
  assert.notEqual(course.kind, 'lifecycle-core');
});

test('classification admits only mature project homepage records', () => {
  const home = classifyDocument({
    relativePath: '20-项目实践与证据/助手/项目首页.md',
    frontmatter: { type: 'project', maturity: 'prototype' },
  });
  const ordinaryProjectDocument = classifyDocument({
    relativePath: '20-项目实践与证据/助手/复盘.md',
    frontmatter: { type: 'project', maturity: 'validated' },
  });
  assert.equal(home.kind, 'project-home');
  assert.equal(ordinaryProjectDocument.kind, 'library');
});

test('isProjectHome accepts a document only when its path and frontmatter meet the project-home contract', () => {
  assert.equal(isProjectHome({
    relativePath: '20-项目实践与证据/助手/项目首页.md',
    frontmatter: { type: 'project', maturity: 'prototype' },
  }), true);
  assert.equal(isProjectHome({
    relativePath: '20-项目实践与证据/助手/复盘.md',
    frontmatter: { type: 'project', maturity: 'prototype' },
  }), false);
  assert.equal(isProjectHome({
    relativePath: '20-项目实践与证据/助手/项目首页.md',
    frontmatter: { type: 'project', maturity: '<选择成熟度>' },
  }), false);
  assert.equal(isProjectHome({
    relativePath: '20-项目实践与证据/助手/项目首页.md',
    frontmatter: { type: ' project ', maturity: 'prototype' },
  }), false);
  assert.equal(isProjectHome({
    relativePath: '20-项目实践与证据/助手/项目首页.md',
    frontmatter: { type: 'project', maturity: ' prototype ' },
  }), false);
  assert.equal(isProjectHome({
    relativePath: '20-项目实践与证据/../其他/项目首页.md',
    frontmatter: { type: 'project', maturity: 'prototype' },
  }), false);
});

test('classification leaves whitespace-wrapped generic library types outside controlled validation', () => {
  const result = classifyDocument({
    relativePath: '10-AI产品经理知识/空白值.md',
    frontmatter: {
      type: ' knowledge ',
      knowledge_role: ' core ',
      lifecycle_stage: ' discover ',
      maturity: ' prototype ',
    },
  });
  assert.equal(result.kind, 'library');
  assert.deepEqual(result.classificationWarnings, []);
});

test('classification reports invalid placeholders without guessing an aggregate', () => {
  const result = classifyDocument({
    relativePath: '10-AI产品经理知识/模板.md',
    frontmatter: {
      type: 'knowledge',
      knowledge_role: '<选择知识角色：core/supporting/source>',
      lifecycle_stage: '<选择生命周期阶段>',
    },
  });
  assert.equal(result.kind, 'library');
  assert.deepEqual(result.classificationWarnings, [
    { code: 'invalid-knowledge-role', field: 'knowledge_role', value: '<选择知识角色：core/supporting/source>' },
    { code: 'invalid-lifecycle-stage', field: 'lifecycle_stage', value: '<选择生命周期阶段>' },
  ]);
});

test('classification warns about missing lifecycle fields and project maturity', () => {
  const knowledge = classifyDocument({
    relativePath: '10-AI产品经理知识/未分类.md',
    frontmatter: { type: 'knowledge', knowledge_role: 'core' },
  });
  const project = classifyDocument({
    relativePath: '20-项目实践与证据/助手/项目首页.md',
    frontmatter: { type: 'project' },
  });
  assert.deepEqual(knowledge.classificationWarnings, [
    { code: 'missing-lifecycle-stage', field: 'lifecycle_stage', value: '' },
  ]);
  assert.deepEqual(project.classificationWarnings, [
    { code: 'missing-maturity', field: 'maturity', value: '' },
  ]);
  assert.equal(knowledge.kind, 'library');
  assert.equal(project.kind, 'library');
});

test('classification warns about a supplied invalid lifecycle value for source material', () => {
  const result = classifyDocument({
    relativePath: 'AI产品经理课程/课程笔记.md',
    frontmatter: { type: 'knowledge', knowledge_role: 'source', lifecycle_stage: 'later' },
  });
  assert.equal(result.kind, 'source-library');
  assert.deepEqual(result.classificationWarnings, [
    { code: 'invalid-lifecycle-stage', field: 'lifecycle_stage', value: 'later' },
  ]);
});

test('classification ignores a stray source role on an otherwise valid project homepage', () => {
  const result = classifyDocument({
    relativePath: '20-项目实践与证据/助手/项目首页.md',
    frontmatter: { type: 'project', maturity: 'prototype', knowledge_role: 'source' },
  });
  assert.equal(result.kind, 'project-home');
  assert.equal(result.maturity, 'prototype');
  assert.equal(result.knowledgeRole, '');
  assert.deepEqual(result.classificationWarnings, [
    { code: 'unexpected-knowledge-role', field: 'knowledge_role', value: 'source' },
  ]);
});

test('classification keeps generic library types out of controlled-field warnings and exposes publication state', () => {
  const generic = classifyDocument({
    relativePath: '60-工具与技能实践/工具.md',
    frontmatter: { type: 'tool-practice', maturity: 'concept', visibility: 'private' },
  });
  assert.equal(generic.kind, 'library');
  assert.equal(generic.visibility, 'private');
  assert.deepEqual(generic.classificationWarnings, []);

  const candidate = classifyDocument({
    relativePath: '50-公开候选内容/案例.md',
    frontmatter: { type: 'public-draft', maturity: 'concept', visibility: 'public', publish_status: 'candidate' },
  });
  assert.equal(candidate.visibility, 'public');
  assert.equal(candidate.publishStatus, 'candidate');
  assert.equal(candidate.isPublicationCandidate, true);
  assert.deepEqual(candidate.classificationWarnings, []);
});

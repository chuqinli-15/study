import test from 'node:test';
import assert from 'node:assert/strict';
import { renderLifecycleIndex, renderLifecyclePage } from '../scripts/local/lifecycle.mjs';
import { renderProjectsIndex } from '../scripts/local/projects.mjs';

const stages = [
  ['discover', '发现机会'], ['define', '定义产品'], ['ai-solution', '设计 AI 方案'],
  ['prototype', '原型与构建'], ['validate', '验证与交付'], ['iterate', '运营与迭代'],
].map(([key, label], index) => ({
  key,
  label,
  core: index === 0 ? [
    { title: '机会判断', slug: 'core-discover', plainText: '梳理真实用户问题。', tags: ['研究'] },
    { title: '来源材料', slug: 'source-discover', knowledgeRole: 'source', plainText: '仅作为来源材料。', tags: ['课程'] },
  ] : [],
  supporting: index === 0 ? [{ title: '访谈方法', slug: 'support-discover', plainText: '支持机会探索。', tags: ['方法'] }] : [],
}));

const projects = [
  {
    title: '概念项目', slug: 'concept-project', maturity: 'concept', updatedAt: '2026-08-20',
    evidence: { completeStages: ['discover'], rows: [{ stage: 'discover', currentJudgment: '存在痛点', existingEvidence: '访谈', evidenceGap: '样本不足', nextStep: '扩大访谈' }], warnings: [] },
  },
  {
    title: '已验证项目', slug: 'validated-project', maturity: 'validated', updatedAt: '2026-08-18',
    evidence: { completeStages: stages.map((stage) => stage.key), rows: [{ stage: 'iterate', currentJudgment: '持续迭代', existingEvidence: '留存数据', evidenceGap: '暂无', nextStep: '继续跟踪' }], warnings: [] },
  },
  {
    title: '较新原型', slug: 'new-prototype', maturity: 'prototype', updatedAt: '2026-08-21',
    evidence: { completeStages: ['discover', 'define'], rows: [{ stage: 'define', currentJudgment: '范围明确', existingEvidence: 'PRD', evidenceGap: '指标缺失', nextStep: '补充指标' }], warnings: [] },
  },
  {
    title: '较旧原型', slug: 'old-prototype', maturity: 'prototype', updatedAt: '2026-08-10',
    evidence: { completeStages: [], rows: [], warnings: [{ code: 'missing-evidence-table' }] },
  },
];

const model = { lifecycle: stages, projects };

test('lifecycle index and stage page separate core, supporting and project applications', () => {
  const index = renderLifecycleIndex(model);
  const page = renderLifecyclePage(stages[0], model);

  assert.match(index, /发现机会/);
  assert.match(index, /href="\/lifecycle\/discover\/"/);
  assert.match(page, /核心判断/);
  assert.match(page, /支持材料/);
  assert.match(page, /项目应用/);
  assert.match(page, /机会判断/);
  assert.match(page, /访谈方法/);
  assert.match(page, /概念项目/);
  assert.match(page, /<dt>当前判断<\/dt><dd>存在痛点<\/dd>/);
  assert.doesNotMatch(page, /来源材料/);
});

test('projects index orders maturity then update date and presents evidence boundaries', () => {
  const html = renderProjectsIndex(model);
  const titles = [...html.matchAll(/class="project-index-card"[^>]*>[\s\S]*?<h2><a[^>]*>([^<]+)<\/a>/gu)].map((match) => match[1]);

  assert.deepEqual(titles, ['已验证项目', '较新原型', '较旧原型', '概念项目']);
  assert.match(html, /当前成熟度：已验证 validated/);
  assert.match(html, /<dt>证据缺口<\/dt><dd>指标缺失<\/dd>/);
  assert.match(html, /<dt>下一步<\/dt><dd>补充指标<\/dd>/);
  assert.match(html, /尚未形成可识别的工作闭环证据表/);
  assert.match(html, /概念阶段 concept/);
  assert.doesNotMatch(html, /概念项目[\s\S]{0,240}已验证/);
});

test('projects index prioritizes the first incomplete stage over an earlier completed stage gap', () => {
  const html = renderProjectsIndex({ lifecycle: stages, projects: [{
    title: '阶段优先项目', slug: 'stage-priority', maturity: 'design', updatedAt: '2026-08-22',
    evidence: {
      completeStages: ['discover'],
      rows: [
        { stage: 'discover', evidenceGap: '已完成阶段缺口', nextStep: '补充归档' },
        { stage: 'define', evidenceGap: '首个未完成缺口', nextStep: '明确范围' },
      ],
      warnings: [],
    },
  }] });

  assert.match(html, /<dt>当前关注阶段<\/dt><dd>定义产品<\/dd>/);
  assert.match(html, /<dt>证据缺口<\/dt><dd>首个未完成缺口<\/dd>/);
});

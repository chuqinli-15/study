import test from 'node:test';
import assert from 'node:assert/strict';
import { extractProjectEvidence } from '../scripts/knowledge/project-evidence.mjs';
import { createKnowledgeModel } from '../scripts/knowledge/model.mjs';

const validTable = `## 工作闭环证据

| 环节 | 当前判断 | 已有证据 | 证据缺口 | 下一步 |
| --- | --- | --- | --- | --- |
| 发现机会 | 用户确有痛点 | [[访谈记录#结论|访谈]] | 样本仍少 | 扩大访谈 |
| 定义产品 | 问题范围明确 | PRD v1 | 量化指标 | [[指标方案]] |
| 设计 AI 方案 | 方案可行 | 提示词实验 | 线上效果 | 灰度测试 |
| 原型与构建 | 原型可用 | [[原型链接]] | 性能数据 | 压测 |
| 验证与交付 | 尚未验证 |  | 用户反馈 | 招募测试者 |
| 运营与迭代 | 暂无结论 |  | 上线数据 | 制定计划 |`;

test('extractProjectEvidence maps the exact evidence table to controlled lifecycle rows', () => {
  const evidence = extractProjectEvidence(validTable);

  assert.deepEqual(evidence.rows, [
    {
      stage: 'discover',
      currentJudgment: '用户确有痛点',
      existingEvidence: '[[访谈记录#结论|访谈]]',
      evidenceGap: '样本仍少',
      nextStep: '扩大访谈',
      links: [{ target: '访谈记录', label: '访谈', heading: '结论', block: '' }],
    },
    {
      stage: 'define',
      currentJudgment: '问题范围明确',
      existingEvidence: 'PRD v1',
      evidenceGap: '量化指标',
      nextStep: '[[指标方案]]',
      links: [{ target: '指标方案', label: '指标方案', heading: '', block: '' }],
    },
    {
      stage: 'ai-solution',
      currentJudgment: '方案可行',
      existingEvidence: '提示词实验',
      evidenceGap: '线上效果',
      nextStep: '灰度测试',
      links: [],
    },
    {
      stage: 'prototype',
      currentJudgment: '原型可用',
      existingEvidence: '[[原型链接]]',
      evidenceGap: '性能数据',
      nextStep: '压测',
      links: [{ target: '原型链接', label: '原型链接', heading: '', block: '' }],
    },
    {
      stage: 'validate',
      currentJudgment: '尚未验证',
      existingEvidence: '',
      evidenceGap: '用户反馈',
      nextStep: '招募测试者',
      links: [],
    },
    {
      stage: 'iterate',
      currentJudgment: '暂无结论',
      existingEvidence: '',
      evidenceGap: '上线数据',
      nextStep: '制定计划',
      links: [],
    },
  ]);
  assert.deepEqual(evidence.completeStages, ['discover', 'define', 'ai-solution', 'prototype']);
  assert.deepEqual(evidence.missingStages, ['validate', 'iterate']);
  assert.deepEqual(evidence.warnings, []);
});

test('extractProjectEvidence returns warnings for missing or malformed evidence tables without throwing', () => {
  assert.deepEqual(extractProjectEvidence('# 项目').rows, []);
  assert.deepEqual(extractProjectEvidence('# 项目').completeStages, []);
  assert.deepEqual(extractProjectEvidence('# 项目').missingStages, ['discover', 'define', 'ai-solution', 'prototype', 'validate', 'iterate']);
  assert.deepEqual(extractProjectEvidence('# 项目').warnings, [{ code: 'missing-evidence-table' }]);

  const malformed = extractProjectEvidence(`## 工作闭环证据
| 环节 | 当前判断 | 已有证据 |
| --- | --- | --- |
| 发现机会 | 有需求 | 访谈 |`);
  assert.deepEqual(malformed.rows, []);
  assert.deepEqual(malformed.warnings, [{ code: 'malformed-evidence-table' }]);
});

test('extractProjectEvidence ignores tables outside the exact evidence heading and warns about uncontrolled stages', () => {
  const outside = `## 工作闭环
| 环节 | 当前判断 | 已有证据 | 证据缺口 | 下一步 |
| --- | --- | --- | --- | --- |
| 发现机会 | 有需求 | 访谈 | 样本少 | 继续访谈 |`;
  assert.deepEqual(extractProjectEvidence(outside).warnings, [{ code: 'missing-evidence-table' }]);

  const uncontrolled = `## 工作闭环证据
| 环节 | 当前判断 | 已有证据 | 证据缺口 | 下一步 |
| --- | --- | --- | --- | --- |
| 其他阶段 | 有判断 | 有证据 | 无 | 无 |`;
  assert.deepEqual(extractProjectEvidence(uncontrolled).rows, [
    { stage: 'discover', currentJudgment: '', existingEvidence: '', evidenceGap: '', nextStep: '', links: [] },
    { stage: 'define', currentJudgment: '', existingEvidence: '', evidenceGap: '', nextStep: '', links: [] },
    { stage: 'ai-solution', currentJudgment: '', existingEvidence: '', evidenceGap: '', nextStep: '', links: [] },
    { stage: 'prototype', currentJudgment: '', existingEvidence: '', evidenceGap: '', nextStep: '', links: [] },
    { stage: 'validate', currentJudgment: '', existingEvidence: '', evidenceGap: '', nextStep: '', links: [] },
    { stage: 'iterate', currentJudgment: '', existingEvidence: '', evidenceGap: '', nextStep: '', links: [] },
  ]);
  assert.deepEqual(extractProjectEvidence(uncontrolled).warnings, [
    { code: 'uncontrolled-evidence-stage', value: '其他阶段' },
    { code: 'missing-evidence-row', value: '发现机会' },
    { code: 'missing-evidence-row', value: '定义产品' },
    { code: 'missing-evidence-row', value: '设计 AI 方案' },
    { code: 'missing-evidence-row', value: '原型与构建' },
    { code: 'missing-evidence-row', value: '验证与交付' },
    { code: 'missing-evidence-row', value: '运营与迭代' },
  ]);
});

test('extractProjectEvidence fills absent controlled stages with explicit blank rows', () => {
  const partial = `## 工作闭环证据
| 环节 | 当前判断 | 已有证据 | 证据缺口 | 下一步 |
| --- | --- | --- | --- | --- |
| 发现机会 | 已确认 | [[访谈]] | 样本量 | 继续访谈 |`;

  const evidence = extractProjectEvidence(partial);
  assert.deepEqual(evidence.rows.map(({ stage, currentJudgment, existingEvidence, evidenceGap, nextStep, links }) => ({ stage, currentJudgment, existingEvidence, evidenceGap, nextStep, links })), [
    { stage: 'discover', currentJudgment: '已确认', existingEvidence: '[[访谈]]', evidenceGap: '样本量', nextStep: '继续访谈', links: [{ target: '访谈', label: '访谈', heading: '', block: '' }] },
    { stage: 'define', currentJudgment: '', existingEvidence: '', evidenceGap: '', nextStep: '', links: [] },
    { stage: 'ai-solution', currentJudgment: '', existingEvidence: '', evidenceGap: '', nextStep: '', links: [] },
    { stage: 'prototype', currentJudgment: '', existingEvidence: '', evidenceGap: '', nextStep: '', links: [] },
    { stage: 'validate', currentJudgment: '', existingEvidence: '', evidenceGap: '', nextStep: '', links: [] },
    { stage: 'iterate', currentJudgment: '', existingEvidence: '', evidenceGap: '', nextStep: '', links: [] },
  ]);
  assert.deepEqual(evidence.completeStages, ['discover']);
  assert.deepEqual(evidence.missingStages, ['define', 'ai-solution', 'prototype', 'validate', 'iterate']);
  assert.deepEqual(evidence.warnings, [
    { code: 'missing-evidence-row', value: '定义产品' },
    { code: 'missing-evidence-row', value: '设计 AI 方案' },
    { code: 'missing-evidence-row', value: '原型与构建' },
    { code: 'missing-evidence-row', value: '验证与交付' },
    { code: 'missing-evidence-row', value: '运营与迭代' },
  ]);
});

test('extractProjectEvidence warns when an evidence table has no data rows', () => {
  const headerOnly = `## 工作闭环证据
| 环节 | 当前判断 | 已有证据 | 证据缺口 | 下一步 |
| --- | --- | --- | --- | --- |`;

  const evidence = extractProjectEvidence(headerOnly);
  assert.deepEqual(evidence.rows, [
    { stage: 'discover', currentJudgment: '', existingEvidence: '', evidenceGap: '', nextStep: '', links: [] },
    { stage: 'define', currentJudgment: '', existingEvidence: '', evidenceGap: '', nextStep: '', links: [] },
    { stage: 'ai-solution', currentJudgment: '', existingEvidence: '', evidenceGap: '', nextStep: '', links: [] },
    { stage: 'prototype', currentJudgment: '', existingEvidence: '', evidenceGap: '', nextStep: '', links: [] },
    { stage: 'validate', currentJudgment: '', existingEvidence: '', evidenceGap: '', nextStep: '', links: [] },
    { stage: 'iterate', currentJudgment: '', existingEvidence: '', evidenceGap: '', nextStep: '', links: [] },
  ]);
  assert.deepEqual(evidence.warnings, [{ code: 'missing-evidence-row' }]);
});

test('extractProjectEvidence does not mark blank or clear no-evidence cells complete', () => {
  const table = `## 工作闭环证据
| 环节 | 当前判断 | 已有证据 | 证据缺口 | 下一步 |
| --- | --- | --- | --- | --- |
| 发现机会 | 已确认 | [[访谈]] | 样本量 | 继续访谈 |
| 定义产品 | 暂无判断 | 无 | 证据不足 | 调研 |
| 设计 AI 方案 | 暂无判断 | 暂无 | 技术路径 | 设计 |
| 原型与构建 | 暂无判断 |    | 原型 | 搭建 |
| 验证与交付 | 暂无判断 |  | 用户反馈 | 测试 |
| 运营与迭代 | 暂无判断 |  | 上线数据 | 复盘 |`;

  const evidence = extractProjectEvidence(table);
  assert.deepEqual(evidence.completeStages, ['discover']);
  assert.deepEqual(evidence.missingStages, ['define', 'ai-solution', 'prototype', 'validate', 'iterate']);
});

test('extractProjectEvidence stops at ordinary content but warns for table-like malformed rows', () => {
  const stopsAtParagraph = `## 工作闭环证据
| 环节 | 当前判断 | 已有证据 | 证据缺口 | 下一步 |
| --- | --- | --- | --- | --- |
| 发现机会 | 已确认 | 访谈 | 样本量 | 继续访谈 |
这是一段普通说明。`;
  const retained = extractProjectEvidence(stopsAtParagraph);
  assert.equal(retained.rows.find((row) => row.stage === 'discover').existingEvidence, '访谈');
  assert.equal(retained.warnings.some((warning) => warning.code === 'malformed-evidence-table'), false);

  const malformedRow = `## 工作闭环证据
| 环节 | 当前判断 | 已有证据 | 证据缺口 | 下一步 |
| --- | --- | --- | --- | --- |
| 发现机会 | 已确认 | 访谈 | 样本量 | 继续访谈 |
| 定义产品 | 缺列 | 无 |`;
  assert.deepEqual(extractProjectEvidence(malformedRow).warnings, [{ code: 'malformed-evidence-table' }]);
});

test('project summaries expose project-card fields and evidence decision links', () => {
  const base = {
    relativePath: '20-项目实践与证据/助手/项目首页.md',
    title: '助手',
    tags: [],
    aliases: [],
    plainText: '项目正文',
    headings: [],
    outgoing: [{ relativePath: '10-AI产品经理知识/需求.md', label: '需求', heading: '', block: '', embed: false }],
    backlinks: [],
    attachments: [],
    updatedAt: '2026-08-31',
    frontmatter: { type: 'project', maturity: 'prototype' },
  };
  const model = createKnowledgeModel([{ ...base, markdown: validTable }, { ...base, relativePath: '20-项目实践与证据/空项目/项目首页.md', title: '空项目', markdown: '# 空项目', outgoing: [] }], []);

  assert.deepEqual(model.projects, [
    {
      title: '助手',
      slug: '20-%E9%A1%B9%E7%9B%AE%E5%AE%9E%E8%B7%B5%E4%B8%8E%E8%AF%81%E6%8D%AE/%E5%8A%A9%E6%89%8B/%E9%A1%B9%E7%9B%AE%E9%A6%96%E9%A1%B5',
      path: '20-项目实践与证据/助手/项目首页.md',
      relativePath: '20-项目实践与证据/助手/项目首页.md',
      maturity: 'prototype',
      updatedAt: '2026-08-31',
      evidence: {
        rows: extractProjectEvidence(validTable).rows,
        completeStages: ['discover', 'define', 'ai-solution', 'prototype'],
        missingStages: ['validate', 'iterate'],
        warnings: [],
      },
      decisionLinks: [{ relativePath: '10-AI产品经理知识/需求.md', label: '需求', heading: '', block: '', embed: false }],
    },
    {
      title: '空项目',
      slug: '20-%E9%A1%B9%E7%9B%AE%E5%AE%9E%E8%B7%B5%E4%B8%8E%E8%AF%81%E6%8D%AE/%E7%A9%BA%E9%A1%B9%E7%9B%AE/%E9%A1%B9%E7%9B%AE%E9%A6%96%E9%A1%B5',
      path: '20-项目实践与证据/空项目/项目首页.md',
      relativePath: '20-项目实践与证据/空项目/项目首页.md',
      maturity: 'prototype',
      updatedAt: '2026-08-31',
      evidence: {
        rows: [],
        completeStages: [],
        missingStages: ['discover', 'define', 'ai-solution', 'prototype', 'validate', 'iterate'],
        warnings: [{ code: 'missing-evidence-table' }],
      },
      decisionLinks: [],
    },
  ]);
});

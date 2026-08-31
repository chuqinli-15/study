import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { buildKnowledge } from '../scripts/build-knowledge.mjs';
import { domainDefinitions } from '../config/site.config.mjs';
import * as buildModule from '../scripts/build.mjs';

const expectedRoots = [
  '00-工作台与导航',
  '10-AI产品经理知识',
  '20-项目实践与证据',
  '30-行业与商业',
  '40-职业与表达',
  '50-公开候选内容',
  '60-工具与技能实践',
  '99-系统与归档',
  'AI产品经理课程',
];

test('knowledge roots have the stable v2 names and order', () => {
  assert.deepEqual(domainDefinitions.map((domain) => domain.name), expectedRoots);
  assert.ok(domainDefinitions.every((domain) => !Object.hasOwn(domain, 'baseline')));
});

test('update summary reports added modified deleted and excluded documents', () => {
  assert.equal(typeof buildModule.summarizeKnowledgeChanges, 'function');
  const model = {
    excludedDocuments: 0,
    search: [
      { path: '保留.md', updatedAt: '2026-08-24T10:00:00.000Z' },
      { path: '修改.md', updatedAt: '2026-08-24T11:00:00.000Z' },
      { path: '新增.md', updatedAt: '2026-08-24T12:00:00.000Z' },
    ],
  };
  const previous = [
    { path: '保留.md', updatedAt: '2026-08-24T10:00:00.000Z' },
    { path: '修改.md', updatedAt: '2026-08-23T11:00:00.000Z' },
    { path: '删除.md', updatedAt: '2026-08-22T11:00:00.000Z' },
  ];
  assert.deepEqual(buildModule.summarizeKnowledgeChanges(model, previous), {
    added: ['新增.md'],
    modified: ['修改.md'],
    deleted: ['删除.md'],
    excluded: 0,
  });
});

test('an abnormal batch deletion still fails and identifies deleted files', () => {
  assert.equal(typeof buildModule.assertSafeKnowledgeChanges, 'function');
  const changes = { added: [], modified: [], deleted: Array.from({ length: 6 }, (_, index) => `删除-${index + 1}.md`), excluded: 0 };
  assert.throws(() => buildModule.assertSafeKnowledgeChanges(changes), /异常批量删除.*删除-1\.md/u);
});

test('knowledge link failures identify the source file and target', () => {
  assert.equal(typeof buildModule.formatKnowledgeIssues, 'function');
  const message = buildModule.formatKnowledgeIssues([{ type: 'missing-link', source: '10-AI产品经理知识/问题.md', target: '缺失目标' }]);
  assert.match(message, /10-AI产品经理知识\/问题\.md/u);
  assert.match(message, /缺失目标/u);
});

test('build report verification retains dynamic local lifecycle, project and warning values', () => {
  assert.equal(typeof buildModule.summarizeLocalVerification, 'function');
  assert.deepEqual(buildModule.summarizeLocalVerification({
    documents: 12,
    lifecycle: ['discover', 'define', 'ai-solution', 'prototype', 'validate', 'iterate'],
    projects: 3,
    warnings: 2,
  }), {
    documents: 12,
    lifecycle: ['discover', 'define', 'ai-solution', 'prototype', 'validate', 'iterate'],
    projects: 3,
    warnings: 2,
    failures: [],
  });
});

async function withSourceVault(run) {
  const root = await mkdtemp(path.join(tmpdir(), 'knowledge-source-'));
  try {
    await Promise.all(expectedRoots.map(async (name) => {
      const directory = path.join(root, name);
      await mkdir(directory, { recursive: true });
      await writeFile(path.join(directory, '笔记.md'), `# ${name}\\n`, 'utf8');
    }));
    await run(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

test('source contract accepts all roots and a normal addition increases the model by one', async () => {
  assert.equal(typeof buildModule.validateKnowledgeSource, 'function');
  await withSourceVault(async (root) => {
    const baseline = await buildKnowledge(root);
    assert.deepEqual(baseline.domains.map((domain) => domain.name), expectedRoots);
    await assert.doesNotReject(() => buildModule.validateKnowledgeSource(baseline, root));

    await writeFile(path.join(root, '10-AI产品经理知识', '新增正常笔记.md'), '# 新增正常笔记\\n', 'utf8');
    const grown = await buildKnowledge(root);
    assert.equal(grown.totalDocuments, baseline.totalDocuments + 1);
    await assert.doesNotReject(() => buildModule.validateKnowledgeSource(grown, root));
  });
});

test('source contract rejects a missing configured root and documents outside configured roots', async () => {
  assert.equal(typeof buildModule.validateKnowledgeSource, 'function');
  await withSourceVault(async (root) => {
    await assert.doesNotReject(
      () => buildModule.validateKnowledgeSource({ documents: [{ relativePath: '10-AI产品经理知识/合法.md' }] }, root),
    );
    for (const relativePath of ['10-AI产品经理知识/../../outside.md', '10-AI产品经理知识']) {
      await assert.rejects(
        () => buildModule.validateKnowledgeSource({ documents: [{ relativePath }] }, root),
        /未配置根目录文档/u,
      );
    }
    await assert.rejects(
      () => buildModule.validateKnowledgeSource({ documents: [{ relativePath: 'Task11-待核验/外部.md' }] }, root),
      /Task11-待核验/u,
    );

    await rm(path.join(root, '40-职业与表达'), { recursive: true });
    const missingRootModel = await buildKnowledge(root);
    await assert.rejects(
      () => buildModule.validateKnowledgeSource(missingRootModel, root),
      /40-职业与表达/u,
    );
  });
});

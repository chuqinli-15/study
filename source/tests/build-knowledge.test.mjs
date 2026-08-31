import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import * as knowledgeBuildModule from '../scripts/build-knowledge.mjs';

const { buildKnowledge } = knowledgeBuildModule;

test('knowledge build creates a neutral model without writing the source', async () => {
  const sourceRoot = path.resolve('tests/fixtures/vault-v2');
  const before = await readFile(path.join(sourceRoot, '10-AI产品经理知识/需求.md'), 'utf8');
  const model = await buildKnowledge(sourceRoot);
  assert.equal(model.totalDocuments, 9);
  assert.equal(model.issues.length, 0);
  assert.equal(await readFile(path.join(sourceRoot, '10-AI产品经理知识/需求.md'), 'utf8'), before);
});

test('knowledge build formats every lifecycle stage with core and supporting counts', async () => {
  const model = await buildKnowledge(path.resolve('tests/fixtures/vault-v2'));
  assert.equal(typeof knowledgeBuildModule.formatLifecycleCounts, 'function');
  assert.equal(
    knowledgeBuildModule.formatLifecycleCounts(model.lifecycle),
    'discover core=0 supporting=0; define core=0 supporting=0; ai-solution core=0 supporting=0; prototype core=0 supporting=0; validate core=0 supporting=0; iterate core=0 supporting=0',
  );
});

test('knowledge build writes JSON only to an explicitly supplied output', async () => {
  const outputRoot = await mkdtemp(path.join(os.tmpdir(), 'knowledge-model-'));
  const output = path.join(outputRoot, 'knowledge.json');
  const model = await buildKnowledge(path.resolve('tests/fixtures/vault-v2'), { output });
  assert.equal(JSON.parse(await readFile(output, 'utf8')).totalDocuments, model.totalDocuments);
  await rm(outputRoot, { recursive: true, force: true });
});

test('knowledge build retains source and invalid records while creating lifecycle and project views', async () => {
  const sourceRoot = await mkdtemp(path.join(os.tmpdir(), 'knowledge-vault-'));
  await mkdir(path.join(sourceRoot, '10-AI产品经理知识'), { recursive: true });
  await mkdir(path.join(sourceRoot, '20-项目实践与证据/助手'), { recursive: true });
  await mkdir(path.join(sourceRoot, 'AI产品经理课程'), { recursive: true });
  await writeFile(path.join(sourceRoot, '10-AI产品经理知识/核心.md'), '---\ntype: knowledge\nknowledge_role: core\nlifecycle_stage: discover\n---\n# 核心');
  await writeFile(path.join(sourceRoot, '10-AI产品经理知识/模板.md'), '---\ntype: knowledge\nknowledge_role: <选择知识角色>\nlifecycle_stage: discover\n---\n# 模板');
  await writeFile(path.join(sourceRoot, '20-项目实践与证据/助手/项目首页.md'), '---\ntype: project\nmaturity: validated\n---\n# 助手');
  await writeFile(path.join(sourceRoot, 'AI产品经理课程/课程.md'), '---\ntype: knowledge\nknowledge_role: core\nlifecycle_stage: discover\n---\n# 课程');
  const model = await buildKnowledge(sourceRoot);
  assert.deepEqual(model.lifecycle.find((stage) => stage.key === 'discover').core.map((item) => item.relativePath), ['10-AI产品经理知识/核心.md']);
  assert.deepEqual(model.projects.map((item) => item.relativePath), ['20-项目实践与证据/助手/项目首页.md']);
  assert.equal(model.search.some((item) => item.path === 'AI产品经理课程/课程.md' && item.libraryKind === 'source-library'), true);
  assert.equal(model.search.some((item) => item.path === '10-AI产品经理知识/模板.md' && item.libraryKind === 'library'), true);
  assert.equal(model.classificationWarnings[0].relativePath, '10-AI产品经理知识/模板.md');
  await rm(sourceRoot, { recursive: true, force: true });
});

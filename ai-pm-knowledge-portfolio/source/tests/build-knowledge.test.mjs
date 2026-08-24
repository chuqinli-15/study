import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { buildKnowledge } from '../scripts/build-knowledge.mjs';

test('knowledge build creates a neutral model without writing the source', async () => {
  const sourceRoot = path.resolve('tests/fixtures/vault');
  const before = await readFile(path.join(sourceRoot, '10-AI产品经理学习/需求验证.md'), 'utf8');
  const model = await buildKnowledge(sourceRoot);
  assert.equal(model.totalDocuments, 5);
  assert.equal(model.issues.length, 0);
  assert.equal(await readFile(path.join(sourceRoot, '10-AI产品经理学习/需求验证.md'), 'utf8'), before);
});

test('knowledge build writes JSON only to an explicitly supplied output', async () => {
  const outputRoot = await mkdtemp(path.join(os.tmpdir(), 'knowledge-model-'));
  const output = path.join(outputRoot, 'knowledge.json');
  const model = await buildKnowledge(path.resolve('tests/fixtures/vault'), { output });
  assert.equal(JSON.parse(await readFile(output, 'utf8')).totalDocuments, model.totalDocuments);
  await rm(outputRoot, { recursive: true, force: true });
});

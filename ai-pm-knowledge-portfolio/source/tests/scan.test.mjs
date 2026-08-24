import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { scanKnowledgeFiles } from '../scripts/knowledge/scan.mjs';

const fixtureRoot = path.resolve('tests/fixtures/vault');

test('scanner includes only configured knowledge domains and excludes hidden systems', async () => {
  const files = await scanKnowledgeFiles(fixtureRoot);
  assert.deepEqual(files.map((item) => item.relativePath), [
    '00-主页与导航/首页.md',
    '10-AI产品经理学习/问题定义.md',
    '10-AI产品经理学习/需求验证.md',
    '10-AI产品经理学习/重复.md',
    '20-产品项目与作品集/重复.md',
  ]);
  assert.ok(files.every((item) => item.absolutePath.startsWith(fixtureRoot)));
  assert.ok(files.every((item) => item.modifiedAt && Number.isFinite(item.bytes)));
});

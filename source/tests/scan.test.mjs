import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, symlink, unlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { domainDefinitions } from '../config/site.config.mjs';
import { scanKnowledgeFiles } from '../scripts/knowledge/scan.mjs';
import { validateKnowledgeSource } from '../scripts/knowledge/validate.mjs';

const fixtureRoot = path.resolve('tests/fixtures/vault-v2');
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

test('scanner uses the nine configured roots in their stable order and ignores hidden systems and symlinks', async (t) => {
  assert.deepEqual(domainDefinitions.map((domain) => domain.name), expectedRoots);

  const symlinkPath = path.join(fixtureRoot, '10-AI产品经理知识', 'linked-note.md');
  let symlinkCreated = false;
  try {
    await symlink(path.join(fixtureRoot, '10-AI产品经理知识', '需求.md'), symlinkPath, 'file');
    symlinkCreated = true;
  } catch (error) {
    if (!['EACCES', 'EPERM', 'ENOTSUP'].includes(error.code)) throw error;
    t.diagnostic(`symbolic link check skipped: ${error.code}`);
  }

  try {
    const files = await scanKnowledgeFiles(fixtureRoot);
    assert.deepEqual(files.map((item) => item.relativePath), [
      '00-工作台与导航/首页.md',
      '10-AI产品经理知识/需求.md',
      '20-项目实践与证据/项目首页.md',
      '30-行业与商业/行业.md',
      '40-职业与表达/表达.md',
      '50-公开候选内容/候选.md',
      '60-工具与技能实践/工具.md',
      '99-系统与归档/归档.md',
      'AI产品经理课程/课程.md',
    ]);
    assert.deepEqual([...new Set(files.map((item) => item.domain))], expectedRoots);
    assert.ok(files.every((item) => item.absolutePath.startsWith(fixtureRoot)));
    assert.ok(files.every((item) => item.modifiedAt && Number.isFinite(item.bytes)));
  } finally {
    if (symlinkCreated) await unlink(symlinkPath);
  }
});

test('scanner skips and source validation rejects a configured root symlink', async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'knowledge-root-symlink-'));
  const outside = await mkdtemp(path.join(os.tmpdir(), 'knowledge-root-target-'));
  const linkedRoot = '20-项目实践与证据';
  try {
    await Promise.all(expectedRoots.filter((name) => name !== linkedRoot).map(async (name) => {
      const directory = path.join(root, name);
      await mkdir(directory, { recursive: true });
      await writeFile(path.join(directory, '笔记.md'), `# ${name}\n`, 'utf8');
    }));
    await writeFile(path.join(outside, '不应扫描.md'), '# 外部\n', 'utf8');
    try {
      await symlink(outside, path.join(root, linkedRoot), 'dir');
    } catch (error) {
      if (error.code !== 'EPERM') throw error;
      try {
        await symlink(outside, path.join(root, linkedRoot), 'junction');
      } catch (junctionError) {
        return t.skip(`configured-root link check skipped: dir symlink EPERM; junction ${junctionError.code || junctionError.message}`);
      }
    }

    const files = await scanKnowledgeFiles(root);
    assert.ok(files.every((file) => file.domain !== linkedRoot));
    await assert.rejects(
      () => validateKnowledgeSource({ documents: [] }, root),
      new RegExp(linkedRoot, 'u'),
    );
  } finally {
    await rm(root, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
  }
});

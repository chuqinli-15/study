import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { buildKnowledge } from '../scripts/build-knowledge.mjs';
import * as sourceHash from '../scripts/lib/source-hash.mjs';

const knowledgeRoot = '10-AI产品经理知识';

async function fixture() {
  const root = await mkdtemp(path.join(os.tmpdir(), 'knowledge-inputs-'));
  const domain = path.join(root, knowledgeRoot);
  await mkdir(path.join(root, '.obsidian'), { recursive: true });
  await mkdir(path.join(domain, 'nested', '.git'), { recursive: true });
  await writeFile(path.join(domain, '笔记.md'), '# 笔记\\n![附件](image.png)\\n', 'utf8');
  await writeFile(path.join(domain, 'image.png'), Buffer.from([1, 2, 3, 4]));
  await writeFile(path.join(root, '.obsidian', 'workspace.json'), '{"state":1}', 'utf8');
  await writeFile(path.join(domain, 'nested', '.git', 'index'), 'one', 'utf8');
  return root;
}

test('knowledge input integrity changes for Markdown or a used attachment', async () => {
  assert.equal(typeof sourceHash.hashKnowledgeInputs, 'function');
  assert.equal(typeof sourceHash.compareKnowledgeInputFiles, 'function');
  const root = await fixture();
  try {
    const model = await buildKnowledge(root);
    const first = await sourceHash.hashKnowledgeInputs(root, model);
    assert.equal(first.markdownCount, 1);
    assert.equal(first.attachmentCount, 1);
    await writeFile(path.join(root, knowledgeRoot, 'image.png'), Buffer.from([9, 8, 7]));
    const attachmentChanged = await sourceHash.hashKnowledgeInputs(root, model);
    assert.notEqual(attachmentChanged.digest, first.digest);
    assert.deepEqual(sourceHash.compareKnowledgeInputFiles(first.files, attachmentChanged.files).map((item) => item.key), [`attachment:${knowledgeRoot}/image.png`]);
    await writeFile(path.join(root, knowledgeRoot, '笔记.md'), '# 已修改\\n![附件](image.png)\\n', 'utf8');
    const markdownChanged = await sourceHash.hashKnowledgeInputs(root, await buildKnowledge(root));
    assert.notEqual(markdownChanged.digest, attachmentChanged.digest);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('Obsidian state and nested Git changes are audit noise, not knowledge input changes', async () => {
  assert.equal(typeof sourceHash.hashKnowledgeInputs, 'function');
  const root = await fixture();
  try {
    const model = await buildKnowledge(root);
    const first = await sourceHash.hashKnowledgeInputs(root, model);
    await writeFile(path.join(root, '.obsidian', 'workspace.json'), '{"state":2}', 'utf8');
    await writeFile(path.join(root, knowledgeRoot, 'nested', '.git', 'index'), 'two', 'utf8');
    assert.deepEqual(await sourceHash.hashKnowledgeInputs(root, model), first);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('full-tree audit classifies workspace, nested repository and generated build noise', async () => {
  let auditPolicy;
  try { auditPolicy = await import('../scripts/lib/source-audit-policy.mjs'); } catch { auditPolicy = {}; }
  assert.equal(typeof auditPolicy.classifyAuditPath, 'function');
  assert.equal(auditPolicy.classifyAuditPath('.obsidian/workspace.json'), 'obsidian-state');
  assert.equal(auditPolicy.classifyAuditPath('20-项目实践与证据/行业分析工作台/.git/index'), 'nested-git');
  assert.equal(auditPolicy.classifyAuditPath('20-项目实践与证据/行业分析工作台/ai-pm-knowledge-portfolio/source/app.js'), 'other');
  assert.equal(auditPolicy.classifyAuditPath('10-AI产品经理知识/.cache/result.json'), 'excluded-generated');
});

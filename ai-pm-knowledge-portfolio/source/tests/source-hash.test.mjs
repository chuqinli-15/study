import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { hashMarkdownTree } from '../scripts/lib/source-hash.mjs';

test('source hash is stable and changes with included Markdown content', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'vault-hash-'));
  const directory = path.join(root, '10-AI产品经理学习');
  await mkdir(directory, { recursive: true });
  const file = path.join(directory, 'A.md');
  await writeFile(file, '# A\n', 'utf8');
  const first = await hashMarkdownTree(root);
  assert.deepEqual(await hashMarkdownTree(root), first);
  await writeFile(file, '# B\n', 'utf8');
  assert.notEqual((await hashMarkdownTree(root)).digest, first.digest);
  await rm(root, { recursive: true, force: true });
});

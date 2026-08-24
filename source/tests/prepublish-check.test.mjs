import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { findBlockedTrackedPaths, inspectTrackedFiles } from '../scripts/prepublish-check.mjs';

test('prepublish check rejects local output and source inventories', () => {
  assert.deepEqual(
    findBlockedTrackedPaths(['src/public/main.js', 'dist-local/index.html', 'docs/SOURCE_INVENTORY.json']),
    ['dist-local/index.html', 'docs/SOURCE_INVENTORY.json'],
  );
});

test('prepublish check detects credential-shaped text', async (context) => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'prepublish-check-'));
  context.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, 'content'));
  await writeFile(path.join(root, 'content', 'safe.json'), '{"title":"safe"}');
  await writeFile(path.join(root, 'content', 'leak.json'), `{"token":"${'sk-' + '1234567890abcdefghij'}"}`);
  assert.deepEqual(await inspectTrackedFiles(['content/safe.json', 'content/leak.json'], root), ['content/leak.json: 命中密钥格式']);
});

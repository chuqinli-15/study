import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { replaceOutputs } from '../scripts/lib/atomic-output.mjs';

async function fixture() {
  const root = await mkdtemp(path.join(os.tmpdir(), 'ai-site-atomic-'));
  const paths = {
    root,
    local: path.join(root, 'dist-local'),
    public: path.join(root, 'dist-public'),
    nextLocal: path.join(root, 'next-local'),
    nextPublic: path.join(root, 'next-public'),
  };
  await Promise.all([paths.local, paths.public, paths.nextLocal, paths.nextPublic].map((target) => mkdir(target)));
  await Promise.all([
    writeFile(path.join(paths.local, 'version.txt'), 'old-local'),
    writeFile(path.join(paths.public, 'version.txt'), 'old-public'),
    writeFile(path.join(paths.nextLocal, 'version.txt'), 'new-local'),
    writeFile(path.join(paths.nextPublic, 'version.txt'), 'new-public'),
  ]);
  return paths;
}

const marker = (target) => readFile(path.join(target, 'version.txt'), 'utf8');

test('replaceOutputs publishes both staged sites together', async (context) => {
  const paths = await fixture();
  context.after(() => rm(paths.root, { recursive: true, force: true }));

  await replaceOutputs([
    { current: paths.local, next: paths.nextLocal },
    { current: paths.public, next: paths.nextPublic },
  ]);

  assert.equal(await marker(paths.local), 'new-local');
  assert.equal(await marker(paths.public), 'new-public');
});

test('replaceOutputs restores both old sites when the second publish fails', async (context) => {
  const paths = await fixture();
  context.after(() => rm(paths.root, { recursive: true, force: true }));
  let calls = 0;
  const failingRename = async (from, to) => {
    calls += 1;
    if (calls === 4) throw new Error('simulated second-site failure');
    await rename(from, to);
  };

  await assert.rejects(() => replaceOutputs([
    { current: paths.local, next: paths.nextLocal },
    { current: paths.public, next: paths.nextPublic },
  ], { rename: failingRename }), /simulated second-site failure/);

  assert.equal(await marker(paths.local), 'old-local');
  assert.equal(await marker(paths.public), 'old-public');
  assert.equal(await marker(paths.nextLocal), 'new-local');
  assert.equal(await marker(paths.nextPublic), 'new-public');
});

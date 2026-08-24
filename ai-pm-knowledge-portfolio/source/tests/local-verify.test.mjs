import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { buildKnowledge } from '../scripts/build-knowledge.mjs';
import { renderLocalSite } from '../scripts/local/render.mjs';
import { verifyLocalOutput } from '../scripts/verify-local.mjs';

test('local verifier checks count, nodes, routes and generated document pages', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'local-verify-'));
  const vault = path.resolve('tests/fixtures/vault');
  const model = await buildKnowledge(vault);
  await renderLocalSite(model, root, { vaultRoot: vault });
  const result = await verifyLocalOutput(root, { expectedDocuments: 5, expectedNodes: 2 });
  assert.deepEqual(result.failures, []);
  assert.equal(result.documents, 5);
  await rm(root, { recursive: true, force: true });
});

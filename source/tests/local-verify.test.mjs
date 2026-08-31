import test from 'node:test';
import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { buildKnowledge } from '../scripts/build-knowledge.mjs';
import { renderLocalSite } from '../scripts/local/render.mjs';
import { verifyLocalOutput } from '../scripts/verify-local.mjs';

test('local verifier checks generated documents, closed-loop routes and coherent report data', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'local-verify-'));
  const vault = path.resolve('tests/fixtures/vault-v2');
  const model = await buildKnowledge(vault);
  await renderLocalSite(model, root, { vaultRoot: vault });
  const result = await verifyLocalOutput(root, { expectedDocuments: model.totalDocuments });
  assert.deepEqual(result.failures, []);
  assert.equal(result.documents, model.totalDocuments);
  assert.deepEqual(result.lifecycle, model.lifecycle.map((stage) => stage.key));
  assert.equal(result.projects, model.projects.length);
  assert.equal(result.warnings, model.classificationWarnings.length);
  for (const route of ['lifecycle/index.html', 'projects/index.html', 'library/index.html', 'search/index.html']) {
    await access(path.join(root, ...route.split('/')));
  }
  for (const stage of model.lifecycle) await access(path.join(root, 'lifecycle', stage.key, 'index.html'));
  await rm(root, { recursive: true, force: true });
});

test('local verifier rejects duplicate search records and incoherent lifecycle report counts', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'local-verify-fault-'));
  const vault = path.resolve('tests/fixtures/vault-v2');
  try {
    const model = await buildKnowledge(vault);
    await renderLocalSite(model, root, { vaultRoot: vault });
    const reportPath = path.join(root, 'assets', 'local-build-report.json');
    const report = JSON.parse(await readFile(reportPath, 'utf8'));
    report.lifecycle[0].core += 1;
    await writeFile(reportPath, JSON.stringify(report), 'utf8');
    const reportResult = await verifyLocalOutput(root);
    assert.ok(reportResult.failures.some((failure) => failure.includes('核心文档数不一致')));

    const searchPath = path.join(root, 'assets', 'search-index.json');
    const search = JSON.parse(await readFile(searchPath, 'utf8'));
    search.push({ ...search[0] });
    await writeFile(searchPath, JSON.stringify(search), 'utf8');
    const duplicateResult = await verifyLocalOutput(root);
    assert.ok(duplicateResult.failures.some((failure) => failure.includes('搜索索引文档路径重复')));
    assert.ok(duplicateResult.failures.some((failure) => failure.includes('搜索索引 slug 重复')));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

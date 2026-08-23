import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../server.js';

async function withServer(client, fn) {
  const server = createServer({ workflowClient: client });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try { await fn(`http://127.0.0.1:${server.address().port}`); } finally { await new Promise(resolve => server.close(resolve)); }
}

test('reports configuration without returning credentials', () => withServer({ configured: () => true }, async base => {
  const response = await fetch(`${base}/api/connection`), body = await response.text();
  assert.equal(response.status, 200);
  assert.match(body, /已完成连接/);
  assert.doesNotMatch(body, /token|pat_/i);
}));

test('rejects blank input and returns workflow result', () => withServer({ configured: () => true, runWorkflow: async () => ({ kind: 'completed', content: '# 文档', evidence: {} }) }, async base => {
  const blank = await fetch(`${base}/api/workflow/run`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ input: ' ' }) });
  assert.equal(blank.status, 400);
  const success = await fetch(`${base}/api/workflow/run`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ input: '写 PRD' }) });
  assert.equal((await success.json()).content, '# 文档');
}));

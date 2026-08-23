import test from 'node:test';
import assert from 'node:assert/strict';
import { createCozeClient, normalizeWorkflowData } from '../src/coze-client.js';

test('normalizes completed, follow-up, risk and empty responses', () => {
  assert.equal(normalizeWorkflowData({ data: JSON.stringify({ output: '# PRD' }) }).kind, 'completed');
  assert.equal(normalizeWorkflowData({ data: JSON.stringify({ status: 'needs_input', question: '目标用户是谁？' }) }).kind, 'needs-input');
  assert.equal(normalizeWorkflowData({ data: JSON.stringify({ status: 'high_risk', warning: '需要人工确认' }) }).kind, 'risk');
  assert.equal(normalizeWorkflowData({ data: '{}' }).kind, 'empty-result');
});

test('sends workflow context without exposing token in result', async () => {
  let request;
  const client = createCozeClient({ workflowId: 'wf', pat: 'secret', fetchImpl: async (_url, init) => {
    request = init;
    return new Response(JSON.stringify({ code: 0, data: JSON.stringify({ output: '正文' }) }));
  }});
  const result = await client.runWorkflow({ project: { name: '项目' }, taskType: 'prd', input: '生成 PRD' });
  assert.equal(result.content, '正文');
  assert.equal(request.headers.authorization, 'Bearer secret');
  assert.equal(JSON.parse(request.body).parameters.task_type, 'prd');
  assert.equal(JSON.stringify(result).includes('secret'), false);
});

test('classifies missing and unauthorized connection', async () => {
  await assert.rejects(() => createCozeClient({ workflowId: '', pat: '' }).runWorkflow({ input: 'x' }), { category: 'not-configured' });
  const client = createCozeClient({ workflowId: 'wf', pat: 'secret', fetchImpl: async () => new Response('', { status: 403 }) });
  await assert.rejects(() => client.runWorkflow({ input: 'x' }), { category: 'unauthorized' });
});

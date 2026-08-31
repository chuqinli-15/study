import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../scripts/serve.mjs';
import { renderKnowledgeHome } from '../scripts/local/home.mjs';

test('knowledge service exposes a machine-readable identity health check', async () => {
  const server = await startServer(0, { target: 'local' });
  try {
    const port = server.address().port;
    const response = await fetch(`http://127.0.0.1:${port}/api/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      status: 'ok',
      service: 'ai-pm-knowledge-portfolio',
      mode: 'local',
    });
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('knowledge pages expose local-only navigation and model-backed build health', () => {
  const html = renderKnowledgeHome({
    totalDocuments: 9,
    generatedAt: '2026-08-24T12:00:00.000Z',
    lifecycle: [
      ['discover', '发现机会'], ['define', '定义产品'], ['ai-solution', '设计 AI 方案'],
      ['prototype', '原型与构建'], ['validate', '验证与交付'], ['iterate', '运营与迭代'],
    ].map(([key, label]) => ({ key, label, core: [], supporting: [] })),
    projects: [],
    library: { total: 9, countsByDomain: {} },
    recent: [],
    issues: [{ code: 'missing-link' }],
    classificationWarnings: [{ code: 'missing-maturity' }, { code: 'invalid-role' }],
  });
  const nav = /<nav[^>]*id="local-menu"[^>]*>([\s\S]*?)<\/nav>/u.exec(html)?.[1] || '';
  assert.deepEqual([...nav.matchAll(/>([^<]+)<\/a>/gu)].map((match) => match[1]), ['工作闭环', '项目与证据', '资料库', '搜索']);
  assert.doesNotMatch(html, /个人主页|产品集|方法|data-service-status|https:\/\/github\.com/u);
  assert.match(html, /<dt>文档总数：<\/dt><dd>9<\/dd>/u);
  assert.match(html, /<dt>链接问题：<\/dt><dd>1<\/dd>/u);
  assert.match(html, /<dt>分类警告：<\/dt><dd>2<\/dd>/u);
  assert.match(html, /2026-08-24/u);
});

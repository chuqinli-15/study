import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCozeClient, WorkflowError } from './src/coze-client.js';

const root = fileURLToPath(new URL('.', import.meta.url));
const publicRoot = join(root, 'public');
const client = createCozeClient();
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers });
  res.end(JSON.stringify(body));
}

async function jsonBody(req, max = 256000) {
  let text = '';
  for await (const chunk of req) {
    text += chunk;
    if (text.length > max) throw new WorkflowError('invalid-input', '输入内容过长，请精简后重试。', 413);
  }
  try { return JSON.parse(text || '{}'); } catch { throw new WorkflowError('invalid-input', '提交内容格式无效。', 400); }
}

export function createServer({ workflowClient = client } = {}) {
  return http.createServer(async (req, res) => {
    try {
      if (req.method === 'GET' && req.url === '/api/connection') {
        return send(res, 200, workflowClient.configured() ? { status: 'configured', label: '已完成连接' } : { status: 'not-configured', label: '未配置' });
      }
      if (req.method === 'POST' && req.url === '/api/connection/test') {
        return send(res, 200, await workflowClient.checkConnection(AbortSignal.timeout(30000)));
      }
      if (req.method === 'POST' && req.url === '/api/workflow/run') {
        const body = await jsonBody(req);
        if (!body.input?.trim()) throw new WorkflowError('invalid-input', '请先描述当前业务任务。', 400);
        return send(res, 200, await workflowClient.runWorkflow({ ...body, signal: AbortSignal.timeout(95000) }));
      }
      if (req.method !== 'GET') return send(res, 405, { category: 'method-not-allowed', message: '不支持这个操作。' });
      const pathname = decodeURIComponent((req.url || '/').split('?')[0]);
      const target = pathname === '/' ? join(root, 'index.html') : normalize(join(root, pathname.replace(/^\/+/, '')));
      if (pathname !== '/' && !target.startsWith(publicRoot)) return send(res, 404, { message: '页面不存在。' });
      const file = await readFile(target);
      res.writeHead(200, { 'content-type': types[extname(target)] || 'application/octet-stream', 'cache-control': 'no-cache' });
      res.end(file);
    } catch (error) {
      if (error?.code === 'ENOENT') return send(res, 404, { message: '页面不存在。' });
      const safe = error instanceof WorkflowError ? error : new WorkflowError('temporarily-unavailable', '暂时无法完成操作，请稍后重试。', 500);
      send(res, safe.status, { category: safe.category, message: safe.message });
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 3000);
  createServer().listen(port, '0.0.0.0', () => console.log(`AI 产品经理工作台已启动：http://localhost:${port}`));
}

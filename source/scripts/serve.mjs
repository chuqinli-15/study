import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { access, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { outputs } from '../config/site.config.mjs';

const mimeTypes = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.pdf', 'application/pdf'],
  ['.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  ['.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
]);

export function resolveRequest(root, url = '/') {
  const rawPath = String(url).split(/[?#]/u)[0] || '/';
  let pathname;
  try { pathname = decodeURIComponent(rawPath); } catch { return null; }
  if (pathname.split('/').some((segment) => segment === '..')) return null;
  const relative = pathname === '/' ? 'index.html' : `${pathname.replace(/^\/+/, '')}${pathname.endsWith('/') ? 'index.html' : ''}`;
  const filePath = path.resolve(root, relative);
  return filePath.startsWith(`${root}${path.sep}`) || filePath === path.join(root, 'index.html') ? filePath : null;
}

function rootForTarget(target) {
  if (target === 'local') return outputs.local;
  if (target === 'public') return outputs.public;
  if (target === 'legacy') return path.resolve(import.meta.dirname, '..', 'dist');
  throw new Error('target 只能是 local、public 或 legacy');
}

export async function startServer(port = 4173, { target = 'local' } = {}) {
  const root = rootForTarget(target);
  const server = createServer(async (request, response) => {
    if (request.method === 'GET' && request.url === '/api/health') {
      response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      response.end(JSON.stringify({ status: 'ok', service: 'ai-pm-knowledge-portfolio', mode: target }));
      return;
    }
    const filePath = resolveRequest(root, request.url);
    if (!filePath) {
      response.writeHead(403).end('Forbidden');
      return;
    }
    try {
      await access(filePath);
      const metadata = await stat(filePath);
      if (!metadata.isFile()) throw new Error('Not a file');
      response.writeHead(200, {
        'Content-Type': mimeTypes.get(path.extname(filePath).toLowerCase()) ?? 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      createReadStream(filePath).pipe(response);
    } catch {
      response.writeHead(404).end('Not found');
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  return server;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const portIndex = process.argv.indexOf('--port');
  const port = portIndex >= 0 ? Number(process.argv[portIndex + 1]) : 4173;
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('端口必须是 1–65535 的整数');
  const targetIndex = process.argv.indexOf('--target');
  const target = targetIndex >= 0 ? process.argv[targetIndex + 1] : 'local';
  await startServer(port, { target });
  const previewUrl = `http://127.0.0.1:${port}`;
  console.log(`PREVIEW_READY ${previewUrl} target=${target}`);
  if (process.argv.includes('--open')) {
    spawn('rundll32.exe', ['url.dll,FileProtocolHandler', previewUrl], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    }).unref();
    console.log('BROWSER_OPENED keep_this_window_open=true');
  }
}

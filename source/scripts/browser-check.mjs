import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { outputs, projectRoot } from '../config/site.config.mjs';
import { getBrowserCases } from './browser/expectations.mjs';
import { startServer } from './serve.mjs';

const artifactsDir = outputs.reports;
const targetIndex = process.argv.indexOf('--target');
const requestedTarget = targetIndex >= 0 ? process.argv[targetIndex + 1] : 'local';
if (!['local', 'public'].includes(requestedTarget)) throw new Error('--target 只能是 local 或 public');

const edgePath = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
].find(existsSync);
if (!edgePath) throw new Error('未找到可用的 Microsoft Edge');

class CdpClient {
  constructor(url) {
    this.url = url;
    this.sequence = 0;
    this.pending = new Map();
    this.listeners = new Map();
  }

  async connect() {
    this.socket = new WebSocket(this.url);
    await new Promise((resolve, reject) => {
      this.socket.addEventListener('open', resolve, { once: true });
      this.socket.addEventListener('error', reject, { once: true });
    });
    this.socket.addEventListener('message', (event) => {
      const message = JSON.parse(String(event.data));
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        clearTimeout(pending.timer);
        if (message.error) pending.reject(new Error(`${pending.method}: ${message.error.message}`));
        else pending.resolve(message.result || {});
      } else {
        for (const listener of this.listeners.get(message.method) || []) listener(message.params || {});
      }
    });
  }

  send(method, params = {}) {
    const id = ++this.sequence;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP 超时: ${method}`));
      }, 20000);
      this.pending.set(id, { resolve, reject, timer, method });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  on(method, listener) {
    if (!this.listeners.has(method)) this.listeners.set(method, new Set());
    this.listeners.get(method).add(listener);
    return () => this.listeners.get(method)?.delete(listener);
  }

  waitFor(method, timeout = 20000) {
    return new Promise((resolve, reject) => {
      let remove;
      const timer = setTimeout(() => { remove?.(); reject(new Error(`等待浏览器事件超时: ${method}`)); }, timeout);
      remove = this.on(method, (params) => { clearTimeout(timer); remove(); resolve(params); });
    });
  }

  close() { this.socket?.close(); }
}

async function waitForPortFile(profileDir) {
  const portFile = path.join(profileDir, 'DevToolsActivePort');
  for (let attempt = 0; attempt < 150; attempt += 1) {
    try {
      const [port] = (await readFile(portFile, 'utf8')).trim().split(/\r?\n/u);
      if (Number(port)) return Number(port);
    } catch { /* Edge writes the file asynchronously. */ }
    await delay(100);
  }
  throw new Error('Edge DevTools 启动超时');
}

async function stopEdgeProfile(profileDir) {
  const script = [
    '$targetProfile = $env:AI_PM_BROWSER_PROFILE',
    "$processes = @(Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'msedge.exe' -and $_.CommandLine -like ('*' + $targetProfile + '*') })",
    'foreach ($process in $processes) { Stop-Process -Id $process.ProcessId -Force -ErrorAction SilentlyContinue }',
    'Start-Sleep -Milliseconds 300',
    "$remaining = @(Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'msedge.exe' -and $_.CommandLine -like ('*' + $targetProfile + '*') })",
    "if ($remaining.Count -gt 0) { Write-Error ('Edge profile processes remain: ' + $remaining.Count); exit 1 }",
  ].join('; ');
  const exitCode = await new Promise((resolve, reject) => {
    const killer = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
      env: { ...process.env, AI_PM_BROWSER_PROFILE: profileDir }, stdio: 'ignore', windowsHide: true,
    });
    killer.once('error', reject);
    killer.once('exit', resolve);
  });
  if (exitCode !== 0) throw new Error(`无法结束使用本轮浏览器配置目录的 Edge 进程，exit=${exitCode}`);
}

async function evaluate(client, expression) {
  const result = await client.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(`页面脚本执行失败: ${result.exceptionDetails.text}`);
  return result.result?.value;
}

async function getDocumentRoute(target) {
  if (target !== 'local') return '';
  const records = JSON.parse(await readFile(path.join(outputs.local, 'assets/search-index.json'), 'utf8'));
  if (!records.length) throw new Error('本地搜索索引为空，无法选择文档验收页');
  return `/docs/${records.find((record) => record.title !== '栏目首页')?.slug || records[0].slug}/`;
}

await mkdir(artifactsDir, { recursive: true });
const profileDir = path.join(artifactsDir, `.browser-profile-${requestedTarget}`);
if (!profileDir.startsWith(`${projectRoot}${path.sep}`)) throw new Error('浏览器临时目录越界');
const uniqueProfileDir = `${profileDir}-${process.pid}-${Date.now()}`;
if (!uniqueProfileDir.startsWith(`${projectRoot}${path.sep}`)) throw new Error('浏览器唯一临时目录越界');
await mkdir(uniqueProfileDir, { recursive: true });

const server = await startServer(0, { target: requestedTarget });
const address = server.address();
const port = typeof address === 'object' && address ? address.port : 0;
const baseUrl = `http://127.0.0.1:${port}`;
const edge = spawn(edgePath, [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${uniqueProfileDir}`,
  '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
  '--disable-component-update', '--disable-sync', 'about:blank',
], { stdio: 'ignore', windowsHide: true });

let client;
let targetId;
let devToolsPort;
try {
  devToolsPort = await waitForPortFile(uniqueProfileDir);
  const targetResponse = await fetch(`http://127.0.0.1:${devToolsPort}/json/new?${encodeURIComponent('about:blank')}`, { method: 'PUT' });
  if (!targetResponse.ok) throw new Error(`无法创建浏览器页面: HTTP ${targetResponse.status}`);
  const target = await targetResponse.json();
  targetId = target.id;
  client = new CdpClient(target.webSocketDebuggerUrl);
  await client.connect();
  await Promise.all([client.send('Page.enable'), client.send('Runtime.enable'), client.send('Log.enable'), client.send('Network.enable')]);

  const documentRoute = await getDocumentRoute(requestedTarget);
  const cases = getBrowserCases(requestedTarget, documentRoute);
  const reports = [];
  for (const item of cases) {
    const errors = [];
    const removeListeners = [
      client.on('Runtime.exceptionThrown', (event) => errors.push(`exception: ${event.exceptionDetails?.text || 'unknown'}`)),
      client.on('Runtime.consoleAPICalled', (event) => { if (event.type === 'error') errors.push(`console: ${(event.args || []).map((arg) => arg.value || arg.description || '').join(' ')}`); }),
      client.on('Log.entryAdded', (event) => { if (event.entry?.level === 'error') errors.push(`log: ${event.entry.text}`); }),
      client.on('Network.loadingFailed', (event) => { if (!event.canceled) errors.push(`network: ${event.errorText} ${event.blockedReason || ''}`.trim()); }),
    ];
    await client.send('Emulation.setDeviceMetricsOverride', { width: item.width, height: item.height, deviceScaleFactor: 1, mobile: item.width <= 560 });
    await client.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    const url = `${baseUrl}${item.route}`;
    const response = await fetch(url);
    const loaded = client.waitFor('Page.loadEventFired');
    await client.send('Page.navigate', { url });
    await loaded;
    await delay(350);

    const checks = await evaluate(client, `(async () => {
      await document.fonts.ready;
      const kind = ${JSON.stringify(item.kind)};
      const target = ${JSON.stringify(item.target)};
      let interactionWorks = true;
      if (kind === 'home') {
        if (target === 'local') {
          interactionWorks = document.querySelectorAll('.knowledge-node').length === 8;
          interactionWorks = interactionWorks && (await fetch('/search/')).ok;
          const firstNode = document.querySelector('.knowledge-node');
          interactionWorks = interactionWorks && Boolean(firstNode) && (await fetch(firstNode.href)).ok;
        } else {
          interactionWorks = Boolean(document.querySelector('.public-hero') && document.querySelector('#about') && document.querySelector('#now') && document.querySelector('#contact'));
          interactionWorks = interactionWorks && (await fetch('/about/')).ok && (await fetch('/now/')).ok;
          interactionWorks = interactionWorks && Boolean(document.querySelector('a[href="/projects/"]')) && !document.querySelector('a[href="/articles/"]');
          interactionWorks = interactionWorks && (await fetch('/projects/')).ok;
        }
        if (innerWidth <= 760) {
          const button = document.querySelector('[data-menu-toggle]');
          button?.click();
          interactionWorks = interactionWorks && button?.getAttribute('aria-expanded') === 'true' && document.querySelector('[data-menu]')?.classList.contains('is-open');
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
          interactionWorks = interactionWorks && button?.getAttribute('aria-expanded') === 'false';
        }
      } else if (kind === 'projects') {
        const productLinks = [...document.querySelectorAll('a[href^="/projects/"]')].filter((link) => link.getAttribute('href') !== '/projects/');
        interactionWorks = Boolean(document.querySelector('.public-list') && productLinks.length === 2);
        interactionWorks = interactionWorks && (await fetch(productLinks[0]?.href)).ok;
        if (innerWidth <= 760) {
          const button = document.querySelector('[data-menu-toggle]');
          button?.click();
          interactionWorks = interactionWorks && button?.getAttribute('aria-expanded') === 'true' && document.querySelector('[data-menu]')?.classList.contains('is-open');
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
          interactionWorks = interactionWorks && button?.getAttribute('aria-expanded') === 'false';
        }
      } else if (kind === 'document') {
        interactionWorks = Boolean(document.querySelector('.doc-tree') && document.querySelector('.doc-article') && document.querySelector('.doc-toc'));
        if (innerWidth <= 1260) {
          const tocButton = document.querySelector('[data-toc-toggle]');
          tocButton?.click();
          interactionWorks = interactionWorks && tocButton?.getAttribute('aria-expanded') === 'true' && document.querySelector('.doc-toc')?.classList.contains('is-open');
        }
        if (innerWidth <= 760) {
          const treeButton = document.querySelector('[data-tree-toggle]');
          treeButton?.click();
          interactionWorks = interactionWorks && treeButton?.getAttribute('aria-expanded') === 'true' && document.querySelector('.doc-tree')?.classList.contains('is-open');
        }
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      }
      let topDelta = null;
      let bottomDelta = null;
      if (${Boolean(item.checkAlignment)}) {
        const top = document.querySelector('[data-align-top]')?.getBoundingClientRect();
        const bottom = document.querySelector('[data-align-bottom]')?.getBoundingClientRect();
        const map = document.querySelector('.knowledge-map')?.getBoundingClientRect();
        topDelta = top && map ? Math.abs(top.top - map.top) : 999;
        bottomDelta = bottom && map ? Math.abs(bottom.bottom - map.bottom) : 999;
      }
      const titleLinesSingleRow = !${Boolean(item.checkTitleLines)} || [...document.querySelectorAll('.title-line')].every((line) => {
        const lineHeight = Number.parseFloat(getComputedStyle(line).lineHeight);
        return line.getBoundingClientRect().height <= lineHeight * 1.25;
      });
      const runningAnimations = document.getAnimations().filter((animation) => animation.playState === 'running' && Number(animation.effect?.getComputedTiming().duration || 0) > 10).length;
      return {
        mainExists: Boolean(document.querySelector('main#main')),
        documentWidth: document.documentElement.scrollWidth,
        viewportWidth: innerWidth,
        horizontalOverflow: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
        interactionWorks,
        reducedMotionRunningAnimations: runningAnimations,
        topDelta,
        bottomDelta,
        titleLinesSingleRow,
      };
    })()`);
    const screenshotName = `${requestedTarget}-${item.kind}-${item.width}.png`;
    const screenshot = await client.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
    await writeFile(path.join(artifactsDir, screenshotName), Buffer.from(screenshot.data, 'base64'));
    removeListeners.forEach((remove) => remove());
    reports.push({ ...item, url, httpStatus: response.status, consoleErrors: errors.length, errors, screenshot: `artifacts/${screenshotName}`, ...checks });
  }

  const failed = reports.filter((report) => report.httpStatus !== 200
    || report.consoleErrors !== 0
    || report.horizontalOverflow !== 0
    || !report.mainExists
    || !report.interactionWorks
    || !report.titleLinesSingleRow
    || report.reducedMotionRunningAnimations !== 0
    || (report.checkAlignment && (report.topDelta > 1 || report.bottomDelta > 1)));
  const summary = { browser: 'Microsoft Edge', target: requestedTarget, url: baseUrl, checkedAt: new Date().toISOString(), result: failed.length ? 'FAIL' : 'PASS', cases: reports };
  await writeFile(path.join(artifactsDir, `browser-check-${requestedTarget}.json`), `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
  for (const report of reports) {
    const alignment = report.checkAlignment ? ` topDelta=${report.topDelta.toFixed(2)} bottomDelta=${report.bottomDelta.toFixed(2)}` : '';
    console.log(`BROWSER_CHECK target=${report.target} page=${report.kind} width=${report.width} http=${report.httpStatus} consoleErrors=${report.consoleErrors} overflow=${report.horizontalOverflow} reducedMotion=${report.reducedMotionRunningAnimations}${alignment}`);
  }
  if (failed.length) {
    console.error(`BROWSER_FAIL target=${requestedTarget} cases=${failed.map((item) => `${item.kind}:${item.width}`).join(',')}`);
    process.exitCode = 1;
  } else {
    console.log(`BROWSER_OK target=${requestedTarget} cases=${reports.length} consoleErrors=0 horizontalOverflow=0`);
  }
} finally {
  client?.close();
  if (targetId && devToolsPort) {
    try { await fetch(`http://127.0.0.1:${devToolsPort}/json/close/${targetId}`); } catch { /* Browser is terminated below. */ }
  }
  await new Promise((resolve) => server.close(resolve));
  if (edge.exitCode === null && edge.pid) {
    const taskkillExit = await new Promise((resolve, reject) => {
      const killer = spawn('taskkill.exe', ['/PID', String(edge.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
      killer.once('error', reject);
      killer.once('exit', resolve);
    });
    if (taskkillExit !== 0 && edge.exitCode === null) throw new Error(`无法结束本轮 Edge 进程树，PID ${edge.pid}，taskkill=${taskkillExit}`);
    await Promise.race([new Promise((resolve) => edge.once('exit', resolve)), delay(3000)]);
  }
  await stopEdgeProfile(uniqueProfileDir);
  await delay(500);
  await rm(uniqueProfileDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
}

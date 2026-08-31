import { access, readFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const launcherPath = path.join(root, '打开双站.cmd');
const stopPath = path.join(root, '停止双站.cmd');
const updatePath = path.join(root, '更新知识库.cmd');
const corePath = path.join(root, 'scripts', 'local-system.ps1');
const servePath = path.join(root, 'scripts', 'serve.mjs');
const readmePath = path.join(root, 'README.md');
const failures = [];

try {
  await access(launcherPath);
  const launcher = await readFile(launcherPath, 'utf8');
  if (!/chcp\s+65001/iu.test(launcher)) failures.push('打开网页.cmd 未启用 UTF-8 输出');
  if (!/local-system\.ps1"\s+-Open/iu.test(launcher)) failures.push('打开双站.cmd 未调用统一核心');
  const stop = await readFile(stopPath, 'utf8');
  const update = await readFile(updatePath, 'utf8');
  const core = await readFile(corePath, 'utf8');
  if (!/local-system\.ps1"\s+-Stop/iu.test(stop)) failures.push('停止双站.cmd 未调用统一核心');
  if (!/local-system\.ps1"\s+-Update/iu.test(update)) failures.push('更新知识库.cmd 未调用统一核心');
  if (!/Test-ServiceHealth/iu.test(core) || !/Get-CimInstance\s+Win32_Process/iu.test(core)) failures.push('统一核心缺少身份健康或 PID 命令行校验');
  if (/Invoke-KnowledgeUpdate\s*\n\s*Start-LocalService/iu.test(core)) failures.push('打开流程仍无条件构建');
} catch {
  failures.push('缺少双站打开、停止、更新入口或统一核心');
}

const serve = await readFile(servePath, 'utf8');
if (!/process\.argv\.includes\(['"]--open['"]\)/.test(serve)) failures.push('serve.mjs 不支持 --open');

const readme = await readFile(readmePath, 'utf8');
if (!readme.includes('双击 `打开双站.cmd`')) failures.push('README 未说明双击打开双站');

if (failures.length) {
  console.error(`OPEN_ENTRY_FAIL count=${failures.length}`);
  failures.forEach((failure) => console.error(`- ${failure}`));
  process.exitCode = 1;
} else {
  console.log('OPEN_ENTRY_OK launchers=打开双站.cmd,停止双站.cmd,更新知识库.cmd ports=4173,4174 identity_check=true');
}

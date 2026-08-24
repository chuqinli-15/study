import { access, readFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const launcherPath = path.join(root, '打开网页.cmd');
const servePath = path.join(root, 'scripts', 'serve.mjs');
const readmePath = path.join(root, 'README.md');
const failures = [];

try {
  await access(launcherPath);
  const launcher = await readFile(launcherPath, 'utf8');
  if (!/chcp\s+65001/iu.test(launcher)) failures.push('打开网页.cmd 未启用 UTF-8 输出');
  if (!/node\s+scripts\\build\.mjs\s+\|\|\s+goto\s+:fail/iu.test(launcher)) failures.push('打开网页.cmd 未先执行双站原子构建');
  if (!/node\s+scripts\\final-check\.mjs\s+\|\|\s+goto\s+:fail/iu.test(launcher)) failures.push('打开网页.cmd 未执行最终验收');
  if (!/node\s+scripts\\serve\.mjs\s+--target\s+%SITE_TARGET%\s+--port\s+4173\s+--open/iu.test(launcher)) failures.push('打开网页.cmd 未按选择启动并自动打开站点');
  if (!/if\s+"%SITE_TARGET%"==""\s+set\s+"SITE_TARGET=local"/iu.test(launcher)) failures.push('打开网页.cmd 默认目标不是 local');
} catch {
  failures.push('缺少可双击的 打开网页.cmd');
}

const serve = await readFile(servePath, 'utf8');
if (!/process\.argv\.includes\(['"]--open['"]\)/.test(serve)) failures.push('serve.mjs 不支持 --open');

const readme = await readFile(readmePath, 'utf8');
if (!readme.includes('双击 `打开网页.cmd`')) failures.push('README 未说明双击打开方式');

if (failures.length) {
  console.error(`OPEN_ENTRY_FAIL count=${failures.length}`);
  failures.forEach((failure) => console.error(`- ${failure}`));
  process.exitCode = 1;
} else {
  console.log('OPEN_ENTRY_OK launcher=打开网页.cmd default=local optional=public auto_open=true port=4173');
}

import { access, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { domainDefinitions } from '../config/site.config.mjs';

const legacyVaultRoots = [
  '00-主页与导航', '10-AI产品经理学习', '20-产品项目与作品集', '30-AI行业研究', '40-职业发展',
  '50-公开主页', '60-AI第二大脑', '80-工具与通识',
];
const vaultRootNames = [...domainDefinitions.map((domain) => domain.name), ...legacyVaultRoots];
const vaultRootPattern = new RegExp(`(?:^|[\\\\/\\s])(?:${vaultRootNames.map((name) => name.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')).join('|')})(?:[\\\\/])`, 'u');

const patterns = [
  [/PRIVACY_TEST_DO_NOT_PUBLISH/iu, '隐私测试标记'],
  [/data-visibility=["']private/iu, 'private 标记'],
  [/data-status=["']draft/iu, 'draft 标记'],
  [/\bsk-[A-Za-z0-9_-]{20,}\b/u, 'API 密钥格式'],
  [/\bgh[pousr]_[A-Za-z0-9]{30,}\b/u, 'GitHub 密钥格式'],
  [vaultRootPattern, '本地知识库路径'],
  [/(?:\.obsidian|\.agents|\.claude|dist-local|search-index\.json)/iu, '本地系统标记'],
];

export function findPublicLeaks(text) {
  return patterns.filter(([pattern]) => pattern.test(text)).map(([, label]) => label);
}

async function collectFiles(root) {
  const files = [];
  for (const entry of await readdir(root, { withFileTypes: true })) {
    const target = path.join(root, entry.name);
    if (entry.isDirectory()) files.push(...await collectFiles(target));
    else if (entry.isFile()) files.push(target);
  }
  return files;
}

async function exists(target) { try { await access(target); return true; } catch { return false; } }

export async function verifyPublicOutput(root) {
  const failures = [];
  const required = ['index.html', 'about/index.html', 'now/index.html', 'projects/index.html', 'articles/index.html', 'assets/public.css', 'assets/public.js', 'assets/public-build-report.json'];
  for (const route of required) if (!(await exists(path.join(root, ...route.split('/'))))) failures.push(`公开路由或资源缺失: ${route}`);
  const files = await collectFiles(root);
  for (const file of files.filter((item) => /\.(?:html|css|js|json)$/iu.test(item))) {
    const text = await readFile(file, 'utf8');
    for (const leak of findPublicLeaks(text)) failures.push(`${path.relative(root, file)}: ${leak}`);
  }
  const home = await readFile(path.join(root, 'index.html'), 'utf8').catch(() => '');
  if (!home.includes('<main id="main">')) failures.push('公开首页主内容缺失');
  if (!home.includes('把<span>真实问题')) failures.push('公开首页固定主标题缺失');
  return { failures, files: files.length };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const result = await verifyPublicOutput(path.resolve('dist-public'));
  if (result.failures.length) {
    console.error(`PUBLIC_VERIFY_FAIL count=${result.failures.length}`);
    result.failures.forEach((failure) => console.error(`- ${failure}`));
    process.exitCode = 1;
  } else console.log(`PUBLIC_VERIFY_OK privacy=pass files=${result.files}`);
}

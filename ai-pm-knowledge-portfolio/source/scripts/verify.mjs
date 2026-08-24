import { access, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const distDir = path.join(root, 'dist');
const htmlPath = path.join(distDir, 'index.html');
const failures = [];
const requiredEntryFields = [
  'title', 'summary', 'status', 'visibility', 'featured', 'order',
  'updatedAt', 'tags', 'cover', 'link', 'maturity',
];
const allowedStatuses = new Set(['draft', 'active', 'evergreen', 'archived']);
const allowedVisibility = new Set(['public', 'private']);
const allowedMaturity = new Set(['concept', 'design', 'prototype', 'validated', '']);

function fail(message) {
  failures.push(message);
}

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function loadJson(filePath, label) {
  try {
    return JSON.parse(await readFile(filePath, 'utf8'));
  } catch (error) {
    fail(`${label}: JSON 无法读取 (${error.message})`);
    return null;
  }
}

async function loadEntries(kind) {
  const directory = path.join(root, 'content', kind);
  if (!(await exists(directory))) {
    fail(`内容目录缺失: content/${kind}`);
    return [];
  }
  const names = (await readdir(directory)).filter((name) => name.endsWith('.json')).sort();
  const entries = [];
  for (const name of names) {
    const entry = await loadJson(path.join(directory, name), `content/${kind}/${name}`);
    if (entry) entries.push({ ...entry, __file: `content/${kind}/${name}` });
  }
  return entries;
}

function validateEntry(entry) {
  for (const field of requiredEntryFields) {
    if (!Object.hasOwn(entry, field)) fail(`${entry.__file}: 缺少字段 ${field}`);
  }
  if (typeof entry.title !== 'string' || !entry.title.trim()) fail(`${entry.__file}: title 必须是非空文本`);
  if (typeof entry.summary !== 'string' || !entry.summary.trim()) fail(`${entry.__file}: summary 必须是非空文本`);
  if (!allowedStatuses.has(entry.status)) fail(`${entry.__file}: status 无效`);
  if (!allowedVisibility.has(entry.visibility)) fail(`${entry.__file}: visibility 无效`);
  if (typeof entry.featured !== 'boolean') fail(`${entry.__file}: featured 必须是布尔值`);
  if (!Number.isFinite(entry.order)) fail(`${entry.__file}: order 必须是数字`);
  if (typeof entry.updatedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(entry.updatedAt)) fail(`${entry.__file}: updatedAt 必须是 YYYY-MM-DD`);
  if (!Array.isArray(entry.tags) || entry.tags.some((tag) => typeof tag !== 'string')) fail(`${entry.__file}: tags 必须是文本数组`);
  if (typeof entry.cover !== 'string') fail(`${entry.__file}: cover 必须是文本，可为空`);
  if (typeof entry.link !== 'string') fail(`${entry.__file}: link 必须是文本，可为空`);
  if (!allowedMaturity.has(entry.maturity)) fail(`${entry.__file}: maturity 无效`);
}

const htmlExists = await exists(htmlPath);
if (!htmlExists) fail('输出文件缺失: dist/index.html');
const html = htmlExists ? await readFile(htmlPath, 'utf8') : '';

const profile = await loadJson(path.join(root, 'content', 'profile.json'), 'content/profile.json');
const now = await loadJson(path.join(root, 'content', 'now.json'), 'content/now.json');
for (const [label, record] of [['profile', profile], ['now', now]]) {
  if (!record) continue;
  if (record.visibility !== 'public' || record.status === 'draft') fail(`content/${label}.json: 首屏内容必须获准公开且非 draft`);
}

const projects = await loadEntries('projects');
const articles = await loadEntries('articles');
for (const entry of [...projects, ...articles]) validateEntry(entry);

if (html) {
  for (const id of ['top', 'about', 'now', 'works', 'writing', 'method', 'footer']) {
    if (!new RegExp(`\\bid=["']${id}["']`).test(html)) fail(`必需区块缺失: #${id}`);
  }
  if (!/data-site-nav/.test(html)) fail('固定导航标记缺失: data-site-nav');

  const restrictedEntries = [...projects, ...articles].filter((entry) => entry.visibility !== 'public' || entry.status === 'draft');
  for (const entry of restrictedEntries) {
    if (entry.title && html.includes(entry.title)) fail(`受限条目标题泄漏: ${entry.__file}`);
  }
  const leakPatterns = [
    [/data-visibility=["']private["']/i, '输出含 private 标记'],
    [/data-status=["']draft["']/i, '输出含 draft 标记'],
    [/PRIVACY_TEST_DO_NOT_PUBLISH/i, '输出含隐私反向测试标记'],
  ];
  for (const [pattern, message] of leakPatterns) if (pattern.test(html)) fail(message);

  const prohibitedPatterns = [
    [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i, '真实邮箱格式'],
    [/(?<!\d)1[3-9]\d{9}(?!\d)/, '中国大陆手机号格式'],
    [/(?<!\d)\d{17}[\dXx](?!\d)/, '身份证号格式'],
    [/\bAKIA[0-9A-Z]{16}\b/, '访问密钥格式'],
    [/\bsk-[A-Za-z0-9_-]{20,}\b/, 'API 密钥格式'],
    [/(学校|客户|供应商|合同|金额|内部简历|内部附件)/, '禁止公开信息关键词'],
  ];
  for (const [pattern, label] of prohibitedPatterns) if (pattern.test(html)) fail(`输出命中${label}`);

  const resourcePattern = /<(?:link|script|img|source)\b[^>]+?(?:href|src)=["']([^"']+)["']/gi;
  for (const match of html.matchAll(resourcePattern)) {
    const reference = match[1];
    if (/^(?:https?:|data:|#)/i.test(reference)) {
      if (/^https?:/i.test(reference)) fail(`输出引用外部资源: ${reference}`);
      continue;
    }
    const clean = reference.split(/[?#]/)[0].replace(/^\//, '');
    const assetPath = path.resolve(distDir, clean);
    if (!assetPath.startsWith(distDir) || !(await exists(assetPath))) fail(`本地资源不可访问: ${reference}`);
  }
}

if (failures.length) {
  console.error(`VERIFY_FAIL count=${failures.length}`);
  for (const message of failures) console.error(`- ${message}`);
  process.exitCode = 1;
} else {
  console.log('VERIFY_OK failures=0');
  console.log(`sections=7 projects=${projects.filter((entry) => entry.visibility === 'public' && entry.status !== 'draft').length} articles=${articles.filter((entry) => entry.visibility === 'public' && entry.status !== 'draft').length}`);
  console.log('privacy=clean local_assets=accessible fields=valid');
}

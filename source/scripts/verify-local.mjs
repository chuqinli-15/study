import { access, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

async function exists(filePath) {
  try { await access(filePath); return true; } catch { return false; }
}

function duplicates(records, field) {
  const seen = new Set();
  const values = new Set();
  for (const record of records) {
    const value = record?.[field];
    if (typeof value !== 'string' || !value) continue;
    if (seen.has(value)) values.add(value);
    seen.add(value);
  }
  return [...values];
}

export async function verifyLocalOutput(root, { expectedDocuments = null } = {}) {
  const failures = [];
  const homePath = path.join(root, 'index.html');
  const home = await readFile(homePath, 'utf8').catch(() => '');
  if (!home) failures.push('本地知识首页缺失');
  const lifecycleStages = [...home.matchAll(/data-lifecycle-stage="([^"]+)"/gu)].map((match) => match[1]);
  if (lifecycleStages.length !== 6) failures.push(`知识首页工作闭环阶段应为 6，实际 ${lifecycleStages.length}`);
  if (!/<main\b[^>]*\bid="main"/u.test(home)) failures.push('知识首页主内容缺失');

  const searchPath = path.join(root, 'assets', 'search-index.json');
  const search = JSON.parse(await readFile(searchPath, 'utf8').catch(() => '[]'));
  if (expectedDocuments !== null && search.length !== expectedDocuments) failures.push(`搜索索引应为 ${expectedDocuments}，实际 ${search.length}`);
  const duplicatePaths = duplicates(search, 'path');
  const duplicateSlugs = duplicates(search, 'slug');
  if (duplicatePaths.length) failures.push(`搜索索引文档路径重复: ${duplicatePaths.join('；')}`);
  if (duplicateSlugs.length) failures.push(`搜索索引 slug 重复: ${duplicateSlugs.join('；')}`);
  for (const record of search) {
    const documentPath = path.join(root, 'docs', ...record.slug.split('/').map(decodeURIComponent), 'index.html');
    if (!(await exists(documentPath))) failures.push(`文档页缺失: ${record.path}`);
  }
  for (const required of ['lifecycle/index.html', 'projects/index.html', 'library/index.html', 'search/index.html', 'tags/index.html', 'assets/local.css', 'assets/local.js', 'assets/search.js', 'assets/local-build-report.json']) {
    if (!(await exists(path.join(root, ...required.split('/'))))) failures.push(`本地站资源或路由缺失: ${required}`);
  }

  const reportPath = path.join(root, 'assets', 'local-build-report.json');
  const report = JSON.parse(await readFile(reportPath, 'utf8').catch(() => '{}'));
  const lifecycle = Array.isArray(report.lifecycle) ? report.lifecycle : [];
  const projects = Number(report.projects);
  const warnings = Array.isArray(report.classificationWarnings) ? report.classificationWarnings.length : -1;
  if (report.documents !== search.length) failures.push(`本地构建报告文档数不一致: ${report.documents ?? '缺失'}，实际 ${search.length}`);
  if (lifecycle.length !== 6 || lifecycle.some((stage) => !stage?.key)) failures.push('本地构建报告工作闭环数据无效');
  if (new Set(lifecycle.map((stage) => stage.key)).size !== lifecycle.length) failures.push('本地构建报告工作闭环阶段重复');
  if (lifecycle.map((stage) => stage.key).join('|') !== lifecycleStages.join('|')) failures.push('首页与本地构建报告工作闭环阶段不一致');
  for (const stage of lifecycle) {
    const core = search.filter((record) => record.lifecycleStage === stage.key && record.libraryKind === 'lifecycle-core').length;
    const supporting = search.filter((record) => record.lifecycleStage === stage.key && record.libraryKind === 'lifecycle-supporting').length;
    if (!Number.isInteger(stage.core) || stage.core < 0 || stage.core !== core) failures.push(`本地构建报告 ${stage.key} 核心文档数不一致: ${stage.core ?? '缺失'}，实际 ${core}`);
    if (!Number.isInteger(stage.supporting) || stage.supporting < 0 || stage.supporting !== supporting) failures.push(`本地构建报告 ${stage.key} 支撑文档数不一致: ${stage.supporting ?? '缺失'}，实际 ${supporting}`);
    const route = path.join(root, 'lifecycle', stage.key, 'index.html');
    if (!(await exists(route))) failures.push(`工作闭环阶段路由缺失: ${stage.key}`);
  }
  const projectsPage = await readFile(path.join(root, 'projects', 'index.html'), 'utf8').catch(() => '');
  const projectCards = (projectsPage.match(/class="project-index-card"/gu) || []).length;
  if (!Number.isInteger(projects) || projects < 0 || projects !== projectCards) failures.push(`本地构建报告项目数不一致: ${report.projects ?? '缺失'}，实际 ${projectCards}`);
  if (warnings < 0) failures.push('本地构建报告分类警告数据无效');
  if (!home.includes(`<dt>分类警告：</dt><dd>${warnings}</dd>`)) failures.push('首页与本地构建报告分类警告不一致');
  return { failures, documents: search.length, lifecycle: lifecycle.map((stage) => stage.key), projects, warnings };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const root = path.resolve('dist-local');
  const result = await verifyLocalOutput(root);
  if (result.failures.length) {
    console.error(`LOCAL_VERIFY_FAIL count=${result.failures.length}`);
    result.failures.forEach((failure) => console.error(`- ${failure}`));
    process.exitCode = 1;
  } else {
    console.log(`LOCAL_VERIFY_OK documents=${result.documents} lifecycle=${result.lifecycle.length} projects=${result.projects} warnings=${result.warnings}`);
  }
}

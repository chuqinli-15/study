import { access, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

async function exists(filePath) {
  try { await access(filePath); return true; } catch { return false; }
}

export async function verifyLocalOutput(root, { expectedDocuments = 300, expectedNodes = 8 } = {}) {
  const failures = [];
  const homePath = path.join(root, 'index.html');
  const home = await readFile(homePath, 'utf8').catch(() => '');
  if (!home) failures.push('本地知识首页缺失');
  const nodes = (home.match(/class="knowledge-node\b/gu) || []).length;
  if (nodes !== expectedNodes) failures.push(`知识首页节点应为 ${expectedNodes}，实际 ${nodes}`);
  if (!home.includes('data-align-top') || !home.includes('data-align-bottom')) failures.push('V13 对齐测量锚点缺失');
  if (!home.includes('<main id="main">')) failures.push('知识首页主内容缺失');

  const searchPath = path.join(root, 'assets', 'search-index.json');
  const search = JSON.parse(await readFile(searchPath, 'utf8').catch(() => '[]'));
  if (search.length !== expectedDocuments) failures.push(`搜索索引应为 ${expectedDocuments}，实际 ${search.length}`);
  for (const record of search) {
    const documentPath = path.join(root, 'docs', ...record.slug.split('/').map(decodeURIComponent), 'index.html');
    if (!(await exists(documentPath))) failures.push(`文档页缺失: ${record.path}`);
  }
  for (const required of ['search/index.html', 'tags/index.html', 'assets/local.css', 'assets/local.js', 'assets/search.js', 'assets/local-build-report.json']) {
    if (!(await exists(path.join(root, ...required.split('/'))))) failures.push(`本地站资源或路由缺失: ${required}`);
  }
  return { failures, documents: search.length, nodes };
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
    console.log(`LOCAL_VERIFY_OK documents=${result.documents} nodes=${result.nodes}`);
  }
}

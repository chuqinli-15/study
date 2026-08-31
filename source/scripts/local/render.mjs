import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { projectRoot } from '../../config/site.config.mjs';
import { writeJson } from '../lib/fs-utils.mjs';
import { copyReferencedAssets } from './assets.mjs';
import { renderDocumentPage } from './document.mjs';
import { renderDomainPage, renderLibraryIndex } from './domain.mjs';
import { renderKnowledgeHome } from './home.mjs';
import { renderLifecycleIndex, renderLifecyclePage } from './lifecycle.mjs';
import { renderProjectsIndex } from './projects.mjs';
import { escape, renderLocalShell } from './shell.mjs';

async function writePage(directory, html) {
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, 'index.html'), html, 'utf8');
}

function renderSearchPage(total) {
  const body = `<main id="main" class="search-page"><header><p class="breadcrumb"><a href="/">知识总览</a> / 搜索</p><small>FULL TEXT / LOCAL</small><h1>搜索知识库</h1><p>联合匹配标题、正文、标签和文件路径。</p></header><section class="search-panel"><label for="knowledge-search">输入关键词</label><div><input id="knowledge-search" data-search-input type="search" autocomplete="off" autofocus placeholder="例如：RAG 评测、用户研究、工作流" aria-controls="search-results" aria-describedby="search-help"><kbd>Ctrl K</kbd></div><p id="search-help">可在输入关键词后按闭环语义缩小结果。</p><fieldset data-search-filters aria-label="搜索筛选" aria-controls="search-results"><label>工作阶段<select data-search-filter="lifecycleStage" aria-controls="search-results"><option value="">全部阶段</option></select></label><label>知识角色<select data-search-filter="knowledgeRole" aria-controls="search-results"><option value="">全部知识角色</option></select></label><label>项目成熟度<select data-search-filter="maturity" aria-controls="search-results"><option value="">全部成熟度</option></select></label><label>资料层<select data-search-filter="libraryKind" aria-controls="search-results"><option value="">全部资料层</option></select></label><label>资料目录<select data-search-filter="domain" aria-controls="search-results"><option value="">全部资料目录</option></select></label></fieldset><p data-search-count id="search-count" role="status" aria-live="polite" aria-atomic="true">共 ${total} 篇可搜索文档</p></section><ol id="search-results" class="search-results" data-search-results aria-live="polite" aria-atomic="true"></ol></main><script type="module" src="/assets/search.js"></script>`;
  return renderLocalShell({ title: '搜索｜个人知识系统', description: `搜索 ${total} 篇本地知识文档`, body, active: 'search', pageClass: 'search-view' });
}

function renderTagsIndex(model) {
  const items = model.tags.map((tag) => `<a href="/tags/${encodeURIComponent(tag.name)}/"><span>#</span><strong>${escape(tag.name)}</strong><small>${tag.count} 篇</small></a>`).join('');
  const body = `<main id="main" class="tags-page"><header><p class="breadcrumb"><a href="/">知识总览</a> / 标签</p><small>CROSS / DOMAIN</small><h1>标签索引</h1><p>${model.tags.length} 个标签，连接不同目录中的相关知识。</p></header><div class="tag-cloud">${items}</div></main>`;
  return renderLocalShell({ title: '标签索引｜个人知识系统', body, active: 'tags', pageClass: 'tags-view' });
}

function renderTagPage(tag, model) {
  const byPath = new Map(model.documents.map((document) => [document.relativePath, document]));
  const documents = tag.paths.map((item) => byPath.get(item)).filter(Boolean);
  const items = documents.map((document) => `<li><a href="/docs/${document.slug}/"><span>${escape(model.domains.find((domain) => domain.name === document.domain)?.label || document.domain)}</span><strong>${escape(document.title)}</strong><p>${escape(document.plainText.slice(0, 150))}</p><small>${escape(document.relativePath)}</small></a></li>`).join('');
  const body = `<main id="main" class="tag-page"><header><p class="breadcrumb"><a href="/">知识总览</a> / <a href="/tags/">标签</a></p><small>TAG / INDEX</small><h1>#${escape(tag.name)}</h1><p>${documents.length} 篇相关文档</p></header><ol>${items}</ol></main>`;
  return renderLocalShell({ title: `#${tag.name}｜个人知识系统`, body, active: 'tags', pageClass: 'tags-view' });
}

export async function renderLocalSite(model, outputDir, { vaultRoot } = {}) {
  await mkdir(path.join(outputDir, 'assets'), { recursive: true });
  await Promise.all([
    copyFile(path.join(projectRoot, 'src/local/styles.css'), path.join(outputDir, 'assets/local.css')),
    copyFile(path.join(projectRoot, 'src/local/main.js'), path.join(outputDir, 'assets/local.js')),
    copyFile(path.join(projectRoot, 'src/local/search.js'), path.join(outputDir, 'assets/search.js')),
  ]);
  const assetReport = vaultRoot ? await copyReferencedAssets(model, vaultRoot, outputDir) : { lookup: new Map(), copied: 0, missing: 0, issues: [] };
  await writeFile(path.join(outputDir, 'index.html'), renderKnowledgeHome(model), 'utf8');
  await writeJson(path.join(outputDir, 'assets/search-index.json'), model.search);
  await writePage(path.join(outputDir, 'search'), renderSearchPage(model.totalDocuments));
  await writePage(path.join(outputDir, 'library'), renderLibraryIndex(model));
  await writePage(path.join(outputDir, 'tags'), renderTagsIndex(model));
  await writePage(path.join(outputDir, 'lifecycle'), renderLifecycleIndex(model));
  await writePage(path.join(outputDir, 'projects'), renderProjectsIndex(model));

  for (const tag of model.tags) await writePage(path.join(outputDir, 'tags', tag.name), renderTagPage(tag, model));
  for (const stage of model.lifecycle || []) await writePage(path.join(outputDir, 'lifecycle', stage.key), renderLifecyclePage(stage, model));
  for (const domain of model.domains) {
    const documents = model.documents.filter((document) => document.domain === domain.name);
    await writePage(path.join(outputDir, 'domains', domain.name), renderDomainPage({ domain, documents, tags: model.tags }));
  }
  for (const document of model.documents) {
    const directory = path.join(outputDir, 'docs', ...document.slug.split('/').map(decodeURIComponent));
    await writePage(directory, renderDocumentPage({ document, model, assets: assetReport.lookup }));
  }
  const report = {
    documents: model.totalDocuments,
    domains: model.domains.length,
    tags: model.tags.length,
    referencedAttachments: model.documents.reduce((sum, document) => sum + document.attachments.length, 0),
    copiedAttachments: assetReport.copied,
    missingAttachments: assetReport.missing,
    attachmentIssues: assetReport.issues,
    lifecycle: (model.lifecycle || []).map(({ key, core = [], supporting = [] }) => ({ key, core: core.length, supporting: supporting.length })),
    projects: (model.projects || []).length,
    classificationWarnings: model.classificationWarnings || [],
  };
  await writeJson(path.join(outputDir, 'assets/local-build-report.json'), report);
  return report;
}

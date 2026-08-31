import path from 'node:path';
import { escape, renderLocalShell } from './shell.mjs';

const documentHref = (document) => `/docs/${document.slug}/`;
const directoryId = (name) => `docs-${name}`;
const directoryFragment = (name) => `#${encodeURIComponent(directoryId(name))}`;

const layerDescriptions = {
  workspace: '工作台与导航用于定位和维护资料结构，不作为工作闭环结论。',
  knowledge: '知识材料保留原始上下文；是否进入工作闭环由文档的有效分类决定。',
  evidence: '项目实践与证据保留原始记录；项目表达以可检查证据为边界。',
  business: '行业与商业材料用于补充判断背景，仍以原文为准。',
  career: '职业与表达材料保留可追溯的个人实践与表达记录。',
  candidate: '公开候选内容仍是候选，候选不等于已获准发布。',
  practice: '工具与技能实践保留过程材料，不自动等同于工作闭环结论。',
  system: '系统与归档保留历史与维护线索，方便追溯而不参与行动聚合。',
  source: '课程来源属于来源材料，不会自动进入工作闭环，也不等于已掌握。',
};

function layerDescription(domain) {
  return layerDescriptions[domain.layer] || '本资料层保留原始文档，具体判断以文档元信息和正文为准。';
}

export function renderLibraryIndex(model) {
  const domains = model.domains || [];
  const items = domains.map((domain) => `<li><a href="/domains/${encodeURIComponent(domain.name)}/"><small>${escape(domain.layer || 'library')}</small><strong>${escape(domain.label)}</strong><span>${domain.count} 篇文档</span><p>${escape(layerDescription(domain))}</p></a></li>`).join('');
  const body = `<main id="main" class="library-page"><header class="page-intro"><small>LIBRARY / ROOTS</small><h1>资料库</h1><p>全部可扫描文档按实际根目录保留，课程、候选和归档均可阅读、可追溯。</p></header><ol class="library-root-list">${items || '<li class="empty-state">暂无可展示的资料根目录。</li>'}</ol></main>`;
  return renderLocalShell({ title: '资料库｜个人知识系统', description: `本地资料库，${domains.length} 个实际根目录`, body, active: 'library', pageClass: 'library-view' });
}

export function renderDomainPage({ domain, documents, tags }) {
  const directoryMap = new Map();
  for (const document of documents) {
    const relative = document.relativePath.split('/').slice(1, -1);
    const directory = relative.length ? relative.join(' / ') : '根目录';
    directoryMap.set(directory, [...(directoryMap.get(directory) || []), document]);
  }
  const directories = [...directoryMap].map(([name, items]) => `<article><span>${items.length} 篇</span><h3>${escape(name)}</h3><a href="${directoryFragment(name)}">查看文档</a></article>`).join('');
  const latest = [...documents].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0, 6);
  const latestHtml = latest.map((document) => `<li><a href="${documentHref(document)}"><time>${escape(document.updatedAt || '未标日期')}</time><strong>${escape(document.title)}</strong><span>${escape(path.posix.dirname(document.relativePath))}</span></a></li>`).join('');
  const groups = [...directoryMap].map(([name, items]) => `<section class="domain-group" id="${escape(directoryId(name))}"><header><h2>${escape(name)}</h2><span>${items.length} 篇</span></header><ol>${items.map((document) => `<li><a href="${documentHref(document)}"><strong>${escape(document.title)}</strong><span>${escape(document.tags.slice(0, 3).join(' · ') || '未标标签')}</span></a></li>`).join('')}</ol></section>`).join('');
  const domainPaths = new Set(documents.map((document) => document.relativePath));
  const tagHtml = tags.filter((tag) => tag.paths.some((item) => domainPaths.has(item))).slice(0, 18).map((tag) => `<a href="/tags/${encodeURIComponent(tag.name)}/">#${escape(tag.name)} <span>${tag.paths.filter((item) => domainPaths.has(item)).length}</span></a>`).join('');
  const body = `<main id="main" class="domain-page">
    <header class="domain-hero"><p class="breadcrumb"><a href="/library/">资料库</a> / ${escape(domain.label)}</p><small>LIBRARY / ${escape(domain.layer || 'ROOT')}</small><h1>${escape(domain.label)}</h1><p>${domain.count} 篇文档 · 最近更新 ${escape(domain.latestUpdatedAt || '未标日期')}</p><p class="domain-layer-description">${escape(layerDescription(domain))}</p></header>
    <section class="domain-summary"><div><small>STRUCTURE</small><h2>子目录</h2></div><div class="directory-grid">${directories}</div></section>
    <section class="domain-latest"><div><small>RECENT</small><h2>最近更新</h2></div><ol>${latestHtml}</ol></section>
    <section class="domain-tags"><div><small>INDEX</small><h2>标签入口</h2></div><div>${tagHtml || '<span>暂无标签</span>'}</div></section>
    <div class="domain-documents">${groups}</div>
  </main>`;
  return renderLocalShell({ title: `${domain.label}｜个人知识系统`, description: `${domain.label}：${domain.count} 篇文档`, body, active: 'domains', pageClass: 'domain-view' });
}

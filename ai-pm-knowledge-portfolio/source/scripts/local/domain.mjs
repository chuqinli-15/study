import path from 'node:path';
import { escape, renderLocalShell } from './shell.mjs';

const documentHref = (document) => `/docs/${document.slug}/`;

export function renderDomainPage({ domain, documents, tags }) {
  const directoryMap = new Map();
  for (const document of documents) {
    const relative = document.relativePath.split('/').slice(1, -1);
    const directory = relative.length ? relative.join(' / ') : '根目录';
    directoryMap.set(directory, [...(directoryMap.get(directory) || []), document]);
  }
  const directories = [...directoryMap].map(([name, items]) => `<article><span>${items.length} 篇</span><h3>${escape(name)}</h3><a href="#docs-${encodeURIComponent(name)}">查看文档</a></article>`).join('');
  const latest = [...documents].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0, 6);
  const latestHtml = latest.map((document) => `<li><a href="${documentHref(document)}"><time>${escape(document.updatedAt || '未标日期')}</time><strong>${escape(document.title)}</strong><span>${escape(path.posix.dirname(document.relativePath))}</span></a></li>`).join('');
  const groups = [...directoryMap].map(([name, items]) => `<section class="domain-group" id="docs-${encodeURIComponent(name)}"><header><h2>${escape(name)}</h2><span>${items.length} 篇</span></header><ol>${items.map((document) => `<li><a href="${documentHref(document)}"><strong>${escape(document.title)}</strong><span>${escape(document.tags.slice(0, 3).join(' · ') || '未标标签')}</span></a></li>`).join('')}</ol></section>`).join('');
  const domainPaths = new Set(documents.map((document) => document.relativePath));
  const tagHtml = tags.filter((tag) => tag.paths.some((item) => domainPaths.has(item))).slice(0, 18).map((tag) => `<a href="/tags/${encodeURIComponent(tag.name)}/">#${escape(tag.name)} <span>${tag.paths.filter((item) => domainPaths.has(item)).length}</span></a>`).join('');
  const body = `<main id="main" class="domain-page">
    <header class="domain-hero"><p class="breadcrumb"><a href="/">知识总览</a> / 知识域</p><small>DOMAIN / ${String(domainDefinitionsIndex(domain.name)).padStart(2, '0')}</small><h1>${escape(domain.label)}</h1><p>${domain.count} 篇文档 · 最近更新 ${escape(domain.latestUpdatedAt || '未标日期')}</p></header>
    <section class="domain-summary"><div><small>STRUCTURE</small><h2>子目录</h2></div><div class="directory-grid">${directories}</div></section>
    <section class="domain-latest"><div><small>RECENT</small><h2>最近更新</h2></div><ol>${latestHtml}</ol></section>
    <section class="domain-tags"><div><small>INDEX</small><h2>标签入口</h2></div><div>${tagHtml || '<span>暂无标签</span>'}</div></section>
    <div class="domain-documents">${groups}</div>
  </main>`;
  return renderLocalShell({ title: `${domain.label}｜个人知识系统`, description: `${domain.label}：${domain.count} 篇文档`, body, active: 'domains', pageClass: 'domain-view' });
}

function domainDefinitionsIndex(name) {
  return ['10-AI产品经理学习', '20-产品项目与作品集', '30-AI行业研究', '40-职业发展', '50-公开主页', '60-AI第二大脑', '80-工具与通识', 'AI产品经理课程'].indexOf(name) + 1;
}

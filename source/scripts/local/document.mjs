import { escape, renderLocalShell } from './shell.mjs';
import { renderMarkdown } from './markdown.mjs';

function renderTreeNode(node, currentPath) {
  if (node.type === 'document') return `<li><a class="tree-document${node.path === currentPath ? ' is-current' : ''}"${node.path === currentPath ? ' aria-current="page"' : ''} href="/docs/${node.slug}/">${escape(node.name)}</a></li>`;
  const containsCurrent = currentPath === node.path || currentPath.startsWith(`${node.path}/`);
  return `<li><details${containsCurrent ? ' open' : ''}><summary>${escape(node.name)}</summary><ol>${(node.children || []).map((child) => renderTreeNode(child, currentPath)).join('')}</ol></details></li>`;
}

export function renderDocumentPage({ document, model, assets = new Map() }) {
  const byPath = new Map(model.documents.map((item) => [item.relativePath, item]));
  const domain = model.domains.find((item) => item.name === document.domain);
  const domainTree = model.tree.children.find((item) => item.name === document.domain);
  const tree = domainTree ? `<ol>${domainTree.children.map((child) => renderTreeNode(child, document.relativePath)).join('')}</ol>` : '';
  const toc = document.headings.filter((heading) => heading.level > 1).map((heading) => `<li class="toc-level-${heading.level}"><a href="#${encodeURIComponent(heading.id)}">${escape(heading.text)}</a></li>`).join('');
  const backlinks = document.backlinks.map((relativePath) => byPath.get(relativePath)).filter(Boolean).map((item) => `<li><a href="/docs/${item.slug}/">${escape(item.title)}</a><span>${escape(item.relativePath)}</span></li>`).join('') || '<li class="empty-inline">暂无反向链接</li>';
  const related = document.related.map((item) => `<li><a href="/docs/${item.slug}/">${escape(item.title)}</a><span>${escape(item.sharedTags.join(' · ') || '双链关联')}</span></li>`).join('') || '<li class="empty-inline">暂无足够关联信号</li>';
  const tags = document.tags.map((tag) => `<a href="/tags/${encodeURIComponent(tag)}/">#${escape(tag)}</a>`).join('');
  const body = `<div class="reader-shell">
    <div class="reader-toolbar"><button type="button" data-tree-toggle aria-expanded="false" aria-controls="doc-tree">知识目录</button><a href="/domains/${encodeURIComponent(document.domain)}/">${escape(domain?.label || document.domain)}</a><button type="button" data-toc-toggle aria-expanded="false" aria-controls="doc-toc">本文目录</button></div>
    <main id="main" class="doc-layout">
      <aside class="doc-tree" id="doc-tree" aria-label="知识目录"><div class="aside-heading"><span>FILES</span><strong>${escape(domain?.label || document.domain)}</strong></div>${tree}</aside>
      <article class="doc-article">
        <nav class="breadcrumb" aria-label="面包屑"><a href="/">知识总览</a><span>/</span><a href="/domains/${encodeURIComponent(document.domain)}/">${escape(domain?.label || document.domain)}</a><span>/</span><b>${escape(document.title)}</b></nav>
        <header class="article-header"><small>KNOWLEDGE / DOCUMENT</small><h1>${escape(document.title)}</h1><div class="article-meta"><time>${escape(document.updatedAt || '未标日期')}</time><span>${escape(document.relativePath)}</span></div><div class="article-tags">${tags || '<span>未标标签</span>'}</div></header>
        <div class="markdown-body">${renderMarkdown(document, { documentsByPath: byPath, assets, stripFirstTitle: true })}</div>
        <footer class="document-relations"><section><h2>反向链接</h2><ul>${backlinks}</ul></section><section><h2>相关文档</h2><ul>${related}</ul></section></footer>
      </article>
      <aside class="doc-toc" id="doc-toc" aria-label="本文目录"><div class="aside-heading"><span>ON THIS PAGE</span><strong>本文目录</strong></div><ol>${toc || '<li class="empty-inline">本文没有二级标题</li>'}</ol></aside>
    </main>
  </div>`;
  return renderLocalShell({ title: `${document.title}｜个人知识系统`, description: document.plainText.slice(0, 150), body, pageClass: 'reader-view' });
}

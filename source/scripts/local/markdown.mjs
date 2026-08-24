import path from 'node:path';
import MarkdownIt from 'markdown-it';
import sanitizeHtml from 'sanitize-html';
import { escape } from './shell.mjs';

const wikiPattern = /(?<embed>!)?\[\[(?<raw>[^\]]+)\]\]/gu;
const attachmentExtensions = new Set(['.avif', '.doc', '.docx', '.gif', '.jpeg', '.jpg', '.mov', '.mp3', '.mp4', '.pdf', '.png', '.svg', '.webp', '.xls', '.xlsx']);
const imageExtensions = new Set(['.avif', '.gif', '.jpeg', '.jpg', '.png', '.svg', '.webp']);

function headingSlug(value) {
  return String(value).replace(/<[^>]+>/gu, '').replace(/[*_~`]/gu, '').trim().toLocaleLowerCase('zh-CN').replace(/[\s/]+/gu, '-').replace(/[^\p{L}\p{N}-]/gu, '') || 'section';
}

function parseRaw(raw) {
  const [pathAndAnchor, label = ''] = raw.split('|');
  const hash = pathAndAnchor.indexOf('#');
  return { target: (hash >= 0 ? pathAndAnchor.slice(0, hash) : pathAndAnchor).trim(), label: label.trim(), heading: (hash >= 0 ? pathAndAnchor.slice(hash + 1) : '').replace(/^\^/u, '').trim() };
}

function isAttachment(target) {
  return attachmentExtensions.has(path.posix.extname(target.replaceAll('\\', '/')).toLocaleLowerCase());
}

function renderAttachment(asset, label, embed) {
  if (!asset || asset.status !== 'resolved') return `<span class="missing-attachment" role="note">附件缺失：${escape(label)}</span>`;
  const extension = path.posix.extname(asset.relativePath).toLocaleLowerCase();
  if (embed && imageExtensions.has(extension)) return `<figure class="embedded-asset"><img src="${escape(asset.url)}" alt="${escape(label)}" loading="lazy" decoding="async"><figcaption>${escape(label)}</figcaption></figure>`;
  return `<a class="attachment-link" href="${escape(asset.url)}">打开附件：${escape(label)}</a>`;
}

export function renderMarkdown(document, context = {}) {
  const documentsByPath = context.documentsByPath || new Map();
  const assets = context.assets || new Map();
  const placeholders = [];
  const reserve = (html) => {
    const token = `LOCALPLACEHOLDER${placeholders.length}TOKEN`;
    placeholders.push([token, html]);
    return `\n\n${token}\n\n`;
  };
  let linkIndex = 0;
  let source = document.markdown || '';
  if (context.stripFirstTitle) source = source.replace(/^\s*#\s+[^\n]+\r?\n/u, '');
  source = source.replace(wikiPattern, (_match, embedMarker, raw) => {
    const parsed = parseRaw(raw.trim());
    if (isAttachment(parsed.target)) {
      const asset = assets.get(`${document.relativePath}\0${parsed.target}`);
      return reserve(renderAttachment(asset, parsed.label || parsed.target, Boolean(embedMarker)));
    }
    const resolved = document.resolvedLinks?.[linkIndex++] || { status: 'missing', target: parsed.target, label: parsed.label || parsed.target, embed: Boolean(embedMarker) };
    const label = resolved.label || parsed.label || parsed.heading || parsed.target || document.title;
    if (resolved.status !== 'resolved') return reserve(`<span class="unresolved-link" title="${escape(resolved.status || 'missing')}">未解析：${escape(label)}</span>`);
    const target = documentsByPath.get(resolved.relativePath);
    if (!target) return reserve(`<span class="unresolved-link">未解析：${escape(label)}</span>`);
    const href = `/docs/${target.slug}/${resolved.heading ? `#${encodeURIComponent(headingSlug(resolved.heading))}` : ''}`;
    if (embedMarker && context.allowEmbeds !== false) {
      const embedded = renderMarkdown(target, { ...context, allowEmbeds: false, stripFirstTitle: true });
      return reserve(`<section class="doc-embed"><header><span>嵌入文档</span><a href="${href}">${escape(target.title)}</a></header><div>${embedded}</div></section>`);
    }
    return `[${label}](${href})`;
  });

  const md = new MarkdownIt({ html: false, linkify: true, typographer: false, breaks: false });
  const headingCounts = new Map();
  md.renderer.rules.heading_open = (tokens, index) => {
    const base = headingSlug(tokens[index + 1]?.content || '');
    const count = (headingCounts.get(base) || 0) + 1;
    headingCounts.set(base, count);
    return `<${tokens[index].tag} id="${count === 1 ? base : `${base}-${count}`}">`;
  };
  let html = sanitizeHtml(md.render(source), {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(['details', 'summary', 'figure', 'figcaption']),
    allowedAttributes: {
      a: ['href', 'title'],
      h1: ['id'], h2: ['id'], h3: ['id'], h4: ['id'], h5: ['id'], h6: ['id'],
      code: ['class'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowProtocolRelative: false,
  });
  html = html.replace(/<li>\s*\[([ xX])\]\s*/gu, (_match, checked) => `<li class="task-list-item"><input type="checkbox" disabled${checked.toLocaleLowerCase() === 'x' ? ' checked' : ''}> `);
  for (const [token, value] of placeholders) {
    html = html.replace(`<p>${token}</p>`, value).replaceAll(token, value);
  }
  return html;
}

import path from 'node:path';
import matter from 'gray-matter';

const wikiPattern = /(?<embed>!)?\[\[(?<raw>[^\]]+)\]\]/gu;
const markdownImagePattern = /!\[(?<label>[^\]]*)\]\((?<target>[^)\s]+)(?:\s+["'][^"']*["'])?\)/gu;
const attachmentExtensions = new Set(['.avif', '.doc', '.docx', '.gif', '.jpeg', '.jpg', '.mov', '.mp3', '.mp4', '.pdf', '.png', '.svg', '.webp', '.xls', '.xlsx']);

const unique = (values) => [...new Set(values.filter(Boolean))];

function normalizeList(value) {
  if (Array.isArray(value)) return unique(value.flatMap(normalizeList));
  if (value === undefined || value === null) return [];
  return String(value).split(/[,，]/u).map((item) => item.trim().replace(/^#/, '')).filter(Boolean);
}

function normalizeDate(value, fallback = '') {
  if (value instanceof Date && !Number.isNaN(value.valueOf())) return value.toISOString().slice(0, 10);
  const text = String(value ?? '').trim();
  return /^\d{4}-\d{2}-\d{2}/u.test(text) ? text.slice(0, 10) : String(fallback || '').slice(0, 10);
}

export function slugHeading(value) {
  return String(value)
    .replace(/<[^>]+>/gu, '')
    .replace(/[*_~`]/gu, '')
    .trim()
    .toLocaleLowerCase('zh-CN')
    .replace(/[\s/]+/gu, '-')
    .replace(/[^\p{L}\p{N}-]/gu, '') || 'section';
}

function splitWikiTarget(raw) {
  const pipeAt = raw.indexOf('|');
  const pathAndAnchor = (pipeAt >= 0 ? raw.slice(0, pipeAt) : raw).trim();
  const label = (pipeAt >= 0 ? raw.slice(pipeAt + 1) : '').trim();
  const hashAt = pathAndAnchor.indexOf('#');
  const target = (hashAt >= 0 ? pathAndAnchor.slice(0, hashAt) : pathAndAnchor).trim();
  const anchor = (hashAt >= 0 ? pathAndAnchor.slice(hashAt + 1) : '').trim();
  return {
    target,
    label,
    heading: anchor.startsWith('^') ? '' : anchor,
    block: anchor.startsWith('^') ? anchor.slice(1) : '',
  };
}

function extractHeadings(content) {
  const seen = new Map();
  const headings = [];
  let fenced = false;
  for (const line of content.split(/\r?\n/u)) {
    if (/^\s*```/u.test(line)) { fenced = !fenced; continue; }
    if (fenced) continue;
    const match = /^(#{1,6})\s+(.+?)\s*#*\s*$/u.exec(line);
    if (!match) continue;
    const text = match[2].replace(/\s+\^[\w-]+$/u, '').trim();
    const base = slugHeading(text);
    const count = (seen.get(base) || 0) + 1;
    seen.set(base, count);
    headings.push({ level: match[1].length, text, id: count === 1 ? base : `${base}-${count}` });
  }
  return headings;
}

function extractInlineTags(content) {
  return [...content.matchAll(/(?:^|\s)#([\p{L}\p{N}_][\p{L}\p{N}_/-]*)/gmu)].map((match) => match[1]);
}

function isAttachment(target) {
  return attachmentExtensions.has(path.posix.extname(target.replaceAll('\\', '/')).toLocaleLowerCase());
}

export function parseKnowledgeDocument({ relativePath, source, modifiedAt = '', bytes = 0 }) {
  const parsed = matter(String(source).replace(/^\uFEFF/u, ''));
  const headings = extractHeadings(parsed.content);
  const wikiLinks = [];
  const documentEmbeds = [];
  const attachments = [];
  for (const match of parsed.content.matchAll(wikiPattern)) {
    const reference = splitWikiTarget(match.groups.raw.trim());
    const embed = Boolean(match.groups.embed);
    if (isAttachment(reference.target)) {
      attachments.push({ target: reference.target, label: reference.label || reference.target, embed });
    } else {
      const item = { ...reference, label: reference.label || reference.target, embed };
      wikiLinks.push(item);
      if (embed) documentEmbeds.push(item);
    }
  }
  for (const match of parsed.content.matchAll(markdownImagePattern)) {
    attachments.push({ target: match.groups.target, label: match.groups.label || match.groups.target, embed: true });
  }
  const fileTitle = path.posix.basename(relativePath.replaceAll('\\', '/')).replace(/\.md$/iu, '');
  const title = String(parsed.data.title || headings[0]?.text || fileTitle).trim();
  const tags = unique([...normalizeList(parsed.data.tags), ...extractInlineTags(parsed.content)]);
  const aliases = normalizeList(parsed.data.aliases ?? parsed.data.alias);
  const plainText = parsed.content
    .replace(wikiPattern, (_match, embed, raw) => embed ? '' : (splitWikiTarget(raw).label || splitWikiTarget(raw).target))
    .replace(markdownImagePattern, ' ')
    .replace(/```[\s\S]*?```/gu, (block) => block.replace(/```[^\n]*|```/gu, ' '))
    .replace(/`([^`]+)`/gu, '$1')
    .replace(/<[^>]*>/gu, ' ')
    .replace(/[#>*_~|\[\]()!-]/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim();
  const unsupportedSyntax = [];
  if (/```(?:dataview|dataviewjs)/iu.test(parsed.content)) unsupportedSyntax.push('dataview-codeblock');
  if (/!\[\[[^\]]+\.(?:canvas|base)\b/iu.test(parsed.content)) unsupportedSyntax.push('obsidian-canvas-embed');
  return {
    relativePath: relativePath.replaceAll('\\', '/'),
    title,
    aliases,
    tags,
    headings,
    wikiLinks,
    documentEmbeds,
    attachments: unique(attachments.map((item) => JSON.stringify(item))).map((item) => JSON.parse(item)),
    markdown: parsed.content,
    plainText,
    frontmatter: parsed.data,
    updatedAt: normalizeDate(parsed.data.updated ?? parsed.data.updatedAt ?? parsed.data.date, modifiedAt),
    modifiedAt,
    bytes,
    unsupportedSyntax,
  };
}

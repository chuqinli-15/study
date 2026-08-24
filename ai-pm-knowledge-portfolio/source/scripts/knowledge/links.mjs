import path from 'node:path';
import { slugHeading } from './parse.mjs';

const withoutExtension = (value) => value.replace(/\.md$/iu, '');
const key = (value) => withoutExtension(String(value).replaceAll('\\', '/').replace(/^\/+|\/+$/gu, '')).normalize('NFC').toLocaleLowerCase('zh-CN');
const stem = (value) => path.posix.basename(withoutExtension(value)).normalize('NFC').toLocaleLowerCase('zh-CN');

function addIndex(map, indexKey, document) {
  if (!indexKey) return;
  map.set(indexKey, [...(map.get(indexKey) || []), document]);
}

function dedupe(documents) {
  return [...new Map(documents.map((document) => [document.relativePath, document])).values()];
}

function resolveLink(source, target, indexes) {
  const normalized = target.replaceAll('\\', '/').replace(/\.md$/iu, '');
  if (!normalized) return { status: 'resolved', candidates: [source] };
  const sourceDirectory = path.posix.dirname(source.relativePath);
  if (/^\.\.?\//u.test(normalized)) {
    const match = indexes.byPath.get(key(path.posix.normalize(path.posix.join(sourceDirectory, normalized))));
    return match ? { status: 'resolved', candidates: [match] } : { status: 'missing', candidates: [] };
  } else if (normalized.includes('/')) {
    const sourceDomain = source.relativePath.split('/')[0];
    const directPaths = [
      normalized,
      path.posix.join(sourceDomain, normalized),
      path.posix.normalize(path.posix.join(sourceDirectory, normalized)),
    ];
    for (const directPath of directPaths) {
      const match = indexes.byPath.get(key(directPath));
      if (match) return { status: 'resolved', candidates: [match] };
    }
    const suffixKey = `/${key(normalized)}`;
    const suffixMatches = dedupe([...indexes.byPath].filter(([documentKey]) => `/${documentKey}`.endsWith(suffixKey)).map(([, document]) => document));
    if (suffixMatches.length === 1) return { status: 'resolved', candidates: suffixMatches };
    return { status: suffixMatches.length ? 'ambiguous' : 'missing', candidates: suffixMatches };
  }

  const sameDirectory = indexes.byPath.get(key(path.posix.join(sourceDirectory, normalized)));
  if (sameDirectory) return { status: 'resolved', candidates: [sameDirectory] };

  const candidates = dedupe([
    ...(indexes.byStem.get(stem(normalized)) || []),
    ...(indexes.byTitle.get(key(normalized)) || []),
    ...(indexes.byAlias.get(key(normalized)) || []),
  ]);
  if (candidates.length === 1) return { status: 'resolved', candidates };
  return { status: candidates.length ? 'ambiguous' : 'missing', candidates };
}

export function buildKnowledgeGraph(inputDocuments) {
  const documents = inputDocuments.map((document) => ({ ...document, outgoing: [], backlinks: [], unresolved: [], resolvedLinks: [] }));
  const indexes = { byPath: new Map(), byStem: new Map(), byTitle: new Map(), byAlias: new Map() };
  for (const document of documents) {
    indexes.byPath.set(key(document.relativePath), document);
    addIndex(indexes.byStem, stem(document.relativePath), document);
    addIndex(indexes.byTitle, key(document.title), document);
    for (const alias of document.aliases || []) addIndex(indexes.byAlias, key(alias), document);
  }

  const issues = [];
  for (const source of documents) {
    for (const link of source.wikiLinks || []) {
      const resolution = resolveLink(source, link.target, indexes);
      if (resolution.status !== 'resolved') {
        const issue = {
          type: resolution.status === 'ambiguous' ? 'ambiguous-link' : 'missing-link',
          source: source.relativePath,
          target: link.target,
          candidates: resolution.candidates.map((item) => item.relativePath),
        };
        issues.push(issue);
        source.unresolved.push({ ...link, issue: issue.type, candidates: issue.candidates });
        source.resolvedLinks.push({ ...link, status: resolution.status, candidates: issue.candidates });
        continue;
      }
      const target = resolution.candidates[0];
      const outgoing = {
        relativePath: target.relativePath,
        label: link.label || link.heading || target.title,
        heading: link.heading || '',
        block: link.block || '',
        embed: Boolean(link.embed),
      };
      source.outgoing.push(outgoing);
      source.resolvedLinks.push({ ...outgoing, status: 'resolved', target: link.target, targetTitle: target.title });
      if (!target.backlinks.includes(source.relativePath)) target.backlinks.push(source.relativePath);
      if (link.heading) {
        const headingId = slugHeading(link.heading);
        if (!(target.headings || []).some((heading) => heading.id === headingId)) {
          issues.push({ type: 'missing-heading', source: source.relativePath, target: target.relativePath, heading: link.heading, candidates: [] });
        }
      }
    }
  }
  documents.forEach((document) => document.backlinks.sort((a, b) => a.localeCompare(b, 'zh-CN')));
  return { documents, issues };
}

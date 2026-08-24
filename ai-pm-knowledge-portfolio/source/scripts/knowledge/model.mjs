import { domainDefinitions } from '../../config/site.config.mjs';

const definitionByName = new Map(domainDefinitions.map((definition) => [definition.name, definition]));
const toSlug = (relativePath) => relativePath.replace(/\.md$/iu, '').split('/').map(encodeURIComponent).join('/');

function createTree(documents) {
  const root = { name: '', path: '', type: 'directory', children: [] };
  for (const document of documents) {
    let cursor = root;
    const segments = document.relativePath.split('/');
    segments.forEach((segment, index) => {
      const isDocument = index === segments.length - 1;
      const itemName = isDocument ? document.title : segment;
      const itemPath = segments.slice(0, index + 1).join('/');
      let child = cursor.children.find((item) => item.path === itemPath);
      if (!child) {
        child = isDocument
          ? { name: itemName, fileName: segment, path: itemPath, slug: document.slug, type: 'document' }
          : { name: itemName, path: itemPath, type: 'directory', children: [] };
        cursor.children.push(child);
      }
      if (!isDocument) cursor = child;
    });
  }
  const sort = (node) => {
    node.children?.sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name, 'zh-CN') : a.type === 'directory' ? -1 : 1));
    node.children?.forEach(sort);
  };
  sort(root);
  return root;
}

function relatedFor(document, documents, byPath) {
  const linked = new Set([...(document.outgoing || []).map((item) => item.relativePath), ...(document.backlinks || [])]);
  return documents
    .filter((candidate) => candidate.relativePath !== document.relativePath)
    .map((candidate) => {
      const sharedTags = (document.tags || []).filter((tag) => candidate.tags.includes(tag));
      let score = sharedTags.length * 2;
      if (linked.has(candidate.relativePath)) score += 5;
      if ((candidate.outgoing || []).some((link) => link.relativePath === document.relativePath)) score += 3;
      if (candidate.domain === document.domain) score += 1;
      return { relativePath: candidate.relativePath, title: candidate.title, slug: candidate.slug, score, sharedTags };
    })
    .filter((candidate) => candidate.score > 1 && byPath.has(candidate.relativePath))
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, 'zh-CN'))
    .slice(0, 6);
}

export function createKnowledgeModel(inputDocuments, issues) {
  const documents = inputDocuments.map((document) => ({
    ...document,
    slug: toSlug(document.relativePath),
    domain: document.relativePath.split('/')[0],
  }));
  const byPath = new Map(documents.map((document) => [document.relativePath, document]));
  documents.forEach((document) => { document.related = relatedFor(document, documents, byPath); });

  const domains = domainDefinitions.map((definition) => {
    const matching = documents.filter((document) => document.domain === definition.name);
    return {
      ...definition,
      count: matching.length,
      paths: matching.map((document) => document.relativePath),
      latestUpdatedAt: matching.map((document) => document.updatedAt).filter(Boolean).sort().at(-1) || '',
    };
  }).filter((domain) => domain.count > 0);

  const tagMap = new Map();
  for (const document of documents) {
    for (const tag of document.tags) tagMap.set(tag, [...(tagMap.get(tag) || []), document.relativePath]);
  }
  const tags = [...tagMap].map(([name, paths]) => ({ name, count: paths.length, paths }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN'));
  const search = documents.map((document) => ({
    title: document.title,
    slug: document.slug,
    domain: document.domain,
    domainLabel: definitionByName.get(document.domain)?.label || document.domain,
    path: document.relativePath,
    tags: document.tags,
    updatedAt: document.updatedAt,
    excerpt: document.plainText.slice(0, 220),
    text: [document.title, ...document.aliases, ...document.tags, document.plainText, document.relativePath].join(' '),
  }));
  const recent = [...documents].filter((document) => document.updatedAt)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.title.localeCompare(b.title, 'zh-CN'))
    .slice(0, 12)
    .map(({ title, slug, domain, updatedAt, relativePath }) => ({ title, slug, domain, updatedAt, relativePath }));
  return {
    generatedAt: new Date().toISOString(),
    totalDocuments: documents.length,
    domains,
    documents,
    tree: createTree(documents),
    tags,
    search,
    recent,
    issues,
  };
}

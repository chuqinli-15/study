import { domainDefinitions } from '../../config/site.config.mjs';
import { classifyDocument, lifecycleStages } from './classify.mjs';
import { extractProjectEvidence } from './project-evidence.mjs';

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

function projectSummary(document) {
  const evidence = extractProjectEvidence(document.markdown);
  return {
    title: document.title,
    slug: document.slug,
    path: document.relativePath,
    relativePath: document.relativePath,
    maturity: document.classification.maturity,
    updatedAt: document.updatedAt,
    evidence,
    decisionLinks: document.outgoing || [],
  };
}

export function createKnowledgeModel(inputDocuments, issues) {
  const documents = inputDocuments.map((document) => ({
    ...document,
    slug: toSlug(document.relativePath),
    domain: document.relativePath.split('/')[0],
    classification: classifyDocument(document),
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
  });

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
    type: document.classification.type,
    knowledgeRole: document.classification.knowledgeRole,
    lifecycleStage: document.classification.lifecycleStage,
    maturity: document.classification.maturity,
    visibility: document.classification.visibility,
    publishStatus: document.classification.publishStatus,
    isPublicationCandidate: document.classification.isPublicationCandidate,
    libraryKind: document.classification.libraryKind,
    excerpt: document.plainText.slice(0, 220),
    text: [document.title, ...document.aliases, ...document.tags, document.plainText, document.relativePath].join(' '),
  }));
  const recent = [...documents].filter((document) => document.updatedAt)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.title.localeCompare(b.title, 'zh-CN'))
    .slice(0, 12)
    .map(({ title, slug, domain, updatedAt, relativePath }) => ({ title, slug, domain, updatedAt, relativePath }));
  const lifecycle = lifecycleStages.map((stage) => ({
    ...stage,
    core: documents.filter((document) => document.classification.kind === 'lifecycle-core' && document.classification.lifecycleStage === stage.key),
    supporting: documents.filter((document) => document.classification.kind === 'lifecycle-supporting' && document.classification.lifecycleStage === stage.key),
  }));
  const countBy = (values) => {
    const counts = new Map();
    for (const value of values) counts.set(value, (counts.get(value) || 0) + 1);
    return counts;
  };
  const domainOrder = new Map(domainDefinitions.map((definition, index) => [definition.name, index]));
  const countsByDomain = Object.fromEntries([...countBy(documents.map((document) => document.domain))]
    .sort(([left], [right]) => (domainOrder.get(left) ?? Number.MAX_SAFE_INTEGER) - (domainOrder.get(right) ?? Number.MAX_SAFE_INTEGER) || left.localeCompare(right, 'zh-CN')));
  const countsByKind = Object.fromEntries([...countBy(documents.map((document) => document.classification.libraryKind))]
    .sort(([left], [right]) => left.localeCompare(right, 'en')));
  const classificationWarnings = documents.flatMap((document) => document.classification.classificationWarnings
    .map((item) => ({ relativePath: document.relativePath, ...item })));
  return {
    generatedAt: new Date().toISOString(),
    totalDocuments: documents.length,
    domains,
    documents,
    tree: createTree(documents),
    tags,
    search,
    recent,
    lifecycle,
    projects: documents.filter((document) => document.classification.kind === 'project-home').map(projectSummary),
    library: { total: documents.length, countsByDomain, countsByKind },
    classificationWarnings,
    issues,
  };
}

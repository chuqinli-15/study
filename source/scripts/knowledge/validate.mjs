import { lstat } from 'node:fs/promises';
import path from 'node:path';
import { domainDefinitions } from '../../config/site.config.mjs';

function isConfiguredDocumentPath(relativePath, configuredRoots) {
  const raw = String(relativePath || '').replaceAll('\\', '/');
  if (!raw || path.posix.isAbsolute(raw)) return false;
  const rawSegments = raw.split('/');
  if (rawSegments.some((segment) => segment === '.' || segment === '..')) return false;

  const normalized = path.posix.normalize(raw);
  const segments = normalized.split('/').filter(Boolean);
  const root = segments[0];
  if (segments.length < 2 || !configuredRoots.has(root) || !normalized.startsWith(`${root}/`)) return false;
  const relativeToRoot = path.posix.relative(root, normalized);
  if (!relativeToRoot || relativeToRoot.startsWith('../') || path.posix.isAbsolute(relativeToRoot)) return false;
  return segments.at(-1).toLocaleLowerCase().endsWith('.md');
}

export async function validateKnowledgeSource(model, sourceRoot) {
  const configuredRoots = new Set(domainDefinitions.map((domain) => domain.name));
  const rootChecks = await Promise.all(domainDefinitions.map(async ({ name }) => {
    try {
      const metadata = await lstat(path.join(sourceRoot, name));
      return metadata.isDirectory() && !metadata.isSymbolicLink() ? '' : name;
    } catch (error) {
      if (error.code === 'ENOENT') return name;
      throw error;
    }
  }));
  const missingRoots = rootChecks.filter(Boolean);
  if (missingRoots.length) {
    throw new Error(`缺少知识根目录：${missingRoots.join('；')}`);
  }

  const outsideDocuments = (model.documents || []).filter((document) => {
    return !isConfiguredDocumentPath(document.relativePath, configuredRoots);
  });
  if (outsideDocuments.length) {
    throw new Error(`知识模型包含未配置根目录文档：${outsideDocuments.map((document) => document.relativePath).join('；')}`);
  }
  return model;
}

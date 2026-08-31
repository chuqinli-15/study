import { lstat, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { excludedSegments, knowledgeDomains } from '../../config/site.config.mjs';
import { toPosix } from '../lib/fs-utils.mjs';

function isExcluded(name) {
  return name.startsWith('.') || excludedSegments.has(name);
}

async function walk(root, directory, files) {
  const entries = await readdir(directory, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
  for (const entry of entries) {
    if (isExcluded(entry.name) || entry.isSymbolicLink()) continue;
    const absolutePath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await walk(root, absolutePath, files);
      continue;
    }
    if (!entry.isFile() || !entry.name.toLocaleLowerCase().endsWith('.md')) continue;
    const metadata = await stat(absolutePath);
    const relativePath = toPosix(path.relative(root, absolutePath));
    files.push({
      absolutePath,
      relativePath,
      domain: relativePath.split('/')[0],
      modifiedAt: metadata.mtime.toISOString(),
      bytes: metadata.size,
    });
  }
}

export async function scanKnowledgeFiles(root) {
  const sourceRoot = path.resolve(root);
  const files = [];
  files.excludedDocuments = 0;
  for (const domain of knowledgeDomains) {
    try {
      const domainPath = path.join(sourceRoot, domain);
      const metadata = await lstat(domainPath);
      if (!metadata.isDirectory() || metadata.isSymbolicLink()) continue;
      await walk(sourceRoot, domainPath, files);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  return files.sort((a, b) => a.relativePath.localeCompare(b.relativePath, 'zh-CN'));
}

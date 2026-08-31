import { copyFile, mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { excludedSegments, knowledgeDomains } from '../../config/site.config.mjs';
import { toPosix } from '../lib/fs-utils.mjs';

const assetKey = (documentPath, target) => `${documentPath}\0${target}`;

async function walkAssets(root, directory, files) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.') || excludedSegments.has(entry.name) || entry.isSymbolicLink()) continue;
    const absolutePath = path.join(directory, entry.name);
    if (entry.isDirectory()) await walkAssets(root, absolutePath, files);
    else if (entry.isFile() && !entry.name.toLocaleLowerCase().endsWith('.md')) files.push({ absolutePath, relativePath: toPosix(path.relative(root, absolutePath)) });
  }
}

function cleanTarget(value) {
  const raw = String(value || '').split(/[?#]/u)[0].replaceAll('\\', '/').trim();
  try { return decodeURIComponent(raw); } catch { return raw; }
}

function resolveAsset(document, target, byPath, byName) {
  const normalized = cleanTarget(target);
  if (!normalized || /^(?:https?:|data:)/iu.test(normalized)) return null;
  const sourceDirectory = path.posix.dirname(document.relativePath);
  const domain = document.relativePath.split('/')[0];
  const direct = normalized.includes('/')
    ? [normalized, path.posix.join(domain, normalized), path.posix.normalize(path.posix.join(sourceDirectory, normalized))]
    : [path.posix.join(sourceDirectory, normalized)];
  for (const candidate of direct) if (byPath.has(candidate.toLocaleLowerCase('zh-CN'))) return byPath.get(candidate.toLocaleLowerCase('zh-CN'));
  const suffix = `/${normalized.toLocaleLowerCase('zh-CN')}`;
  const suffixMatches = [...byPath].filter(([key]) => `/${key}`.endsWith(suffix)).map(([, item]) => item);
  if (suffixMatches.length === 1) return suffixMatches[0];
  const nameMatches = byName.get(path.posix.basename(normalized).toLocaleLowerCase('zh-CN')) || [];
  return nameMatches.length === 1 ? nameMatches[0] : null;
}

export async function collectReferencedAssets(model, vaultRoot) {
  const inventory = [];
  for (const domain of knowledgeDomains) {
    try { await walkAssets(vaultRoot, path.join(vaultRoot, domain), inventory); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  const byPath = new Map(inventory.map((item) => [item.relativePath.toLocaleLowerCase('zh-CN'), item]));
  const byName = new Map();
  for (const item of inventory) {
    const name = path.posix.basename(item.relativePath).toLocaleLowerCase('zh-CN');
    byName.set(name, [...(byName.get(name) || []), item]);
  }

  const lookup = new Map();
  const resolvedPaths = new Map();
  const issues = [];
  for (const document of model.documents) {
    for (const reference of document.attachments || []) {
      const resolved = resolveAsset(document, reference.target, byPath, byName);
      if (!resolved) {
        lookup.set(assetKey(document.relativePath, reference.target), { status: 'missing', target: reference.target });
        issues.push({ type: 'missing-attachment', source: document.relativePath, target: reference.target });
        continue;
      }
      const url = `/assets/vault/${resolved.relativePath.split('/').map(encodeURIComponent).join('/')}`;
      lookup.set(assetKey(document.relativePath, reference.target), { status: 'resolved', relativePath: resolved.relativePath, url });
      resolvedPaths.set(resolved.relativePath, resolved);
    }
  }
  return { lookup, resolved: [...resolvedPaths.values()].sort((a, b) => a.relativePath.localeCompare(b.relativePath, 'zh-CN')), missing: issues.length, issues };
}

export async function copyReferencedAssets(model, vaultRoot, outputDir) {
  const collected = await collectReferencedAssets(model, vaultRoot);
  for (const resolved of collected.resolved) {
    const destination = path.join(outputDir, 'assets', 'vault', ...resolved.relativePath.split('/'));
    await mkdir(path.dirname(destination), { recursive: true });
    await copyFile(resolved.absolutePath, destination);
  }
  return { lookup: collected.lookup, copied: collected.resolved.length, missing: collected.missing, issues: collected.issues };
}

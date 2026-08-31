import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

function validatePublic(entry, label = '公开条目') {
  for (const field of ['title', 'summary', 'visibility', 'status']) {
    if (typeof entry?.[field] !== 'string' || !entry[field].trim()) throw new Error(`${label} 缺少 ${field}`);
  }
  if (entry.type === 'product') {
    for (const field of ['targetUsers', 'problem', 'maturity', 'demoUrl', 'repositoryUrl']) {
      if (typeof entry[field] !== 'string' || !entry[field].trim()) throw new Error(`${label} 缺少 ${field}`);
    }
    if (!Array.isArray(entry.capabilities) || !entry.capabilities.length) throw new Error(`${label} 缺少 capabilities`);
  }
}

export function selectPublicEntries(entries) {
  const selected = entries.filter((entry) => entry?.visibility === 'public' && entry.status !== 'draft');
  selected.forEach((entry) => validatePublic(entry));
  return selected.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured))
    || Number(a.order ?? 0) - Number(b.order ?? 0)
    || String(b.updatedAt ?? '').localeCompare(String(a.updatedAt ?? '')));
}

async function readJson(filePath) {
  return JSON.parse(await readFile(filePath, 'utf8'));
}

async function loadDirectory(directory) {
  const files = (await readdir(directory, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    .map((entry) => entry.name)
    .sort();
  return Promise.all(files.map(async (file) => ({
    ...await readJson(path.join(directory, file)),
    slug: path.basename(file, '.json'),
  })));
}

export async function loadPublicContent(root) {
  const contentRoot = path.join(root, 'content');
  const profile = await readJson(path.join(contentRoot, 'profile.json'));
  const now = await readJson(path.join(contentRoot, 'now.json'));
  if (profile.visibility !== 'public' || profile.status === 'draft') throw new Error('profile 未通过公开闸门');
  if (now.visibility !== 'public' || now.status === 'draft') throw new Error('now 未通过公开闸门');
  return {
    profile,
    now,
    projects: selectPublicEntries(await loadDirectory(path.join(contentRoot, 'projects'))),
    articles: selectPublicEntries(await loadDirectory(path.join(contentRoot, 'articles'))),
  };
}

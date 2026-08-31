import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { scanKnowledgeFiles } from '../knowledge/scan.mjs';
import { collectReferencedAssets } from '../local/assets.mjs';

async function hashRecords(records) {
  const aggregate = createHash('sha256');
  const files = [];
  for (const record of records) {
    const content = await readFile(record.absolutePath);
    const sha256 = createHash('sha256').update(content).digest('hex');
    const relativePath = record.relativePath.normalize('NFC');
    aggregate.update(record.kind);
    aggregate.update('\0');
    aggregate.update(relativePath);
    aggregate.update('\0');
    aggregate.update(content);
    aggregate.update('\0');
    files.push({ kind: record.kind, path: relativePath, bytes: content.length, sha256 });
  }
  return { digest: aggregate.digest('hex'), files };
}

export async function hashMarkdownTree(root) {
  const files = await scanKnowledgeFiles(root);
  const hash = createHash('sha256');
  for (const file of files) {
    hash.update(file.relativePath.normalize('NFC'));
    hash.update('\0');
    hash.update(await readFile(file.absolutePath));
    hash.update('\0');
  }
  return { digest: hash.digest('hex'), count: files.length };
}

export async function hashKnowledgeInputs(root, model) {
  const markdown = await scanKnowledgeFiles(root);
  const assets = await collectReferencedAssets(model, root);
  const records = [
    ...markdown.map((file) => ({ ...file, kind: 'markdown' })),
    ...assets.resolved.map((file) => ({ ...file, kind: 'attachment' })),
  ].sort((a, b) => a.kind.localeCompare(b.kind) || a.relativePath.localeCompare(b.relativePath, 'zh-CN'));
  const result = await hashRecords(records);
  return {
    digest: result.digest,
    count: result.files.length,
    markdownCount: markdown.length,
    attachmentCount: assets.resolved.length,
    files: result.files,
  };
}

export function compareKnowledgeInputFiles(expected, current) {
  const expectedByKey = new Map(expected.map((file) => [`${file.kind}\0${file.path}`, file]));
  const currentByKey = new Map(current.map((file) => [`${file.kind}\0${file.path}`, file]));
  const keys = [...new Set([...expectedByKey.keys(), ...currentByKey.keys()])].sort();
  return keys.flatMap((key) => {
    const before = expectedByKey.get(key);
    const after = currentByKey.get(key);
    if (before?.sha256 === after?.sha256 && before?.bytes === after?.bytes) return [];
    return [{ key: key.replace('\0', ':'), before: before?.sha256 || '[missing]', after: after?.sha256 || '[missing]' }];
  });
}

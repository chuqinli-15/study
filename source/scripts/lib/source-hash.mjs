import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { scanKnowledgeFiles } from '../knowledge/scan.mjs';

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

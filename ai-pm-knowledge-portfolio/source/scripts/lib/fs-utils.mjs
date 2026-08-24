import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

export function assertInside(parent, target) {
  const root = path.resolve(parent);
  const resolved = path.resolve(target);
  const relative = path.relative(root, resolved);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(`路径越界或过于宽泛: ${resolved}`);
  }
  return resolved;
}

export async function writeJson(filePath, value) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

export const toPosix = (value) => value.split(path.sep).join('/');

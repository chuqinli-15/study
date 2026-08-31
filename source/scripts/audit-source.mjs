import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, open, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { classifyAuditPath } from './lib/source-audit-policy.mjs';

const sourceRoot = 'E:\\20260713_OPC\\AI学习';
const projectRoot = path.resolve(import.meta.dirname, '..');
const docsDir = path.join(projectRoot, 'docs');
const artifactsDir = path.join(projectRoot, 'artifacts');
const mode = process.argv.includes('--final') ? 'final' : 'baseline';

const toPosix = (value) => value.split(path.sep).join('/');

function parseScalar(value) {
  const clean = value.trim();
  if (clean.startsWith('[') && clean.endsWith(']')) {
    return clean.slice(1, -1).split(',').map((item) => item.trim()).filter(Boolean);
  }
  if (clean === 'true') return true;
  if (clean === 'false') return false;
  if (clean === 'null' || clean === '~') return null;
  return clean.replace(/^['"]|['"]$/g, '');
}

function parseFrontmatter(text) {
  const normalized = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  if (!normalized.startsWith('---\n')) return {};
  const end = normalized.indexOf('\n---\n', 4);
  if (end === -1) return {};
  const data = {};
  for (const line of normalized.slice(4, end).split('\n')) {
    const match = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (match) data[match[1]] = parseScalar(match[2]);
  }
  return data;
}

async function readFrontmatter(filePath) {
  const handle = await open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(64 * 1024);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    return parseFrontmatter(buffer.subarray(0, bytesRead).toString('utf8'));
  } finally {
    await handle.close();
  }
}

function sha256(filePath) {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256');
    const stream = createReadStream(filePath);
    stream.on('error', reject);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
  });
}

async function walk(directory, directories, files) {
  const entries = await readdir(directory, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
  for (const entry of entries) {
    const absolute = path.join(directory, entry.name);
    const relative = toPosix(path.relative(sourceRoot, absolute));
    if (entry.isDirectory()) {
      directories.push(relative);
      await walk(absolute, directories, files);
    } else if (entry.isFile()) {
      const metadata = await stat(absolute);
      const extension = path.extname(entry.name).toLowerCase() || '[no extension]';
      const record = {
        path: relative,
        type: extension,
        size: metadata.size,
        sha256: await sha256(absolute),
      };
      if (extension === '.md') record.frontmatter = await readFrontmatter(absolute);
      files.push(record);
    }
  }
}

const directories = [];
const files = [];
await walk(sourceRoot, directories, files);
files.sort((a, b) => a.path.localeCompare(b.path, 'zh-CN'));

const markdown = files.filter((file) => file.type === '.md');
const otherFiles = files.filter((file) => file.type !== '.md').map(({ path: filePath, type, size }) => ({
  path: filePath,
  type,
  size,
}));
const inventory = {
  generatedAt: new Date().toISOString(),
  sourceRoot,
  policy: 'Markdown records include frontmatter. Other files are registered only by path, type, and size.',
  counts: {
    files: files.length,
    directories: directories.length,
    markdown: markdown.length,
    otherFiles: otherFiles.length,
    bytes: files.reduce((sum, file) => sum + file.size, 0),
  },
  directories,
  markdown: markdown.map(({ path: filePath, size, sha256: digest, frontmatter }) => ({
    path: filePath,
    size,
    sha256: digest,
    frontmatter,
  })),
  otherFiles,
};

await mkdir(docsDir, { recursive: true });
await mkdir(artifactsDir, { recursive: true });
const manifest = `${files.map((file) => `${file.sha256} *${file.path}`).join('\n')}\n`;

if (mode === 'baseline') {
  await writeFile(path.join(docsDir, 'SOURCE_INVENTORY.json'), `${JSON.stringify(inventory, null, 2)}\n`, 'utf8');
  await writeFile(path.join(docsDir, 'source-sha256.baseline.txt'), manifest, 'utf8');
} else {
  const finalManifestPath = path.join(artifactsDir, 'source-sha256.final.txt');
  await writeFile(finalManifestPath, manifest, 'utf8');
  const baselineLines = (await readFile(path.join(docsDir, 'source-sha256.baseline.txt'), 'utf8')).trim().split(/\r?\n/u);
  const baseline = new Map(baselineLines.map((line) => {
    const match = /^([0-9a-f]{64}) \*(.+)$/iu.exec(line);
    return match ? [match[2], match[1]] : [line, 'invalid'];
  }));
  const current = new Map(files.map((file) => [file.path, file.sha256]));
  const changedPaths = [...new Set([...baseline.keys(), ...current.keys()])]
    .filter((filePath) => baseline.get(filePath) !== current.get(filePath));
  const categories = {};
  for (const filePath of changedPaths) {
    const category = classifyAuditPath(filePath);
    categories[category] = (categories[category] || 0) + 1;
  }
  const auditReport = {
    generatedAt: new Date().toISOString(),
    policy: 'Full-tree changes are audit-only. Mandatory knowledge inputs are verified separately.',
    baselineFiles: baseline.size,
    currentFiles: current.size,
    changedFiles: changedPaths.length,
    categories,
    sample: changedPaths.slice(0, 100).map((filePath) => ({ path: filePath, category: classifyAuditPath(filePath) })),
  };
  await writeFile(path.join(artifactsDir, 'source-audit-report.json'), `${JSON.stringify(auditReport, null, 2)}\n`, 'utf8');
  console.log(`SOURCE_AUDIT_CHANGES baseline=${baseline.size} current=${current.size} changed=${changedPaths.length} blocking=false categories=${JSON.stringify(categories)}`);
}

console.log(`SOURCE_AUDIT mode=${mode}`);
console.log(`files=${inventory.counts.files} directories=${inventory.counts.directories} markdown=${inventory.counts.markdown} bytes=${inventory.counts.bytes}`);
console.log(mode === 'baseline' ? 'baseline=docs/source-sha256.baseline.txt' : 'final=artifacts/source-sha256.final.txt');

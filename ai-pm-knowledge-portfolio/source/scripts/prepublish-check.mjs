import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { projectRoot } from '../config/site.config.mjs';

const blocked = [
  /^dist(?:-local|-public)?\//u,
  /^\.build\//u,
  /^\.superpowers\/brainstorm\//u,
  /^artifacts\//u,
  /^docs\/SOURCE_INVENTORY\.json$/u,
  /^docs\/source-sha256\.baseline\.txt$/u,
];
const secretPatterns = [
  /\bsk-[A-Za-z0-9_-]{20,}\b/u,
  /\bgh[pousr]_[A-Za-z0-9]{30,}\b/u,
  /AKIA[0-9A-Z]{16}/u,
];
const documentedTestSentinels = ['sk-abcdefghijklmnopqrstuvwxyz123456'];
const publishRoots = [
  '.gitignore', 'README.md', '打开网页.cmd', 'package.json', 'package-lock.json',
  'assets', 'cms', 'config', 'content', 'docs', 'scripts', 'src', 'tests',
];

const toPosix = (value) => value.split(path.sep).join('/');

export function findBlockedTrackedPaths(files) {
  return files.filter((file) => blocked.some((pattern) => pattern.test(toPosix(file))));
}

export async function inspectTrackedFiles(files, root = projectRoot) {
  const failures = [];
  for (const file of files) {
    let text = await readFile(path.resolve(root, file), 'utf8').catch(() => '');
    for (const sentinel of documentedTestSentinels) text = text.replaceAll(sentinel, '');
    if (secretPatterns.some((pattern) => pattern.test(text))) failures.push(`${toPosix(file)}: 命中密钥格式`);
  }
  return failures;
}

async function collect(target, root, files) {
  const relative = toPosix(path.relative(root, target));
  if (findBlockedTrackedPaths([relative]).length) return;
  const entries = await readdir(target, { withFileTypes: true }).catch(() => null);
  if (!entries) {
    files.push(relative);
    return;
  }
  for (const entry of entries) await collect(path.join(target, entry.name), root, files);
}

export async function collectLocalPublishCandidates(root = projectRoot) {
  const files = [];
  for (const item of publishRoots) await collect(path.join(root, item), root, files);
  return files.sort((a, b) => a.localeCompare(b, 'en'));
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const files = await collectLocalPublishCandidates();
  const failures = [...findBlockedTrackedPaths(files), ...await inspectTrackedFiles(files)];
  if (failures.length) {
    console.error(`PREPUBLISH_FAIL count=${failures.length}`);
    failures.forEach((failure) => console.error(`- ${failure}`));
    process.exitCode = 1;
  } else {
    console.log(`PREPUBLISH_OK mode=local-candidate-set files=${files.length} private_outputs=0 secrets=0`);
  }
}

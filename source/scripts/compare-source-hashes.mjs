import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { vaultRoot } from '../config/site.config.mjs';
import { buildKnowledge } from './build-knowledge.mjs';
import { compareKnowledgeInputFiles, hashKnowledgeInputs } from './lib/source-hash.mjs';

const root = path.resolve(import.meta.dirname, '..');
const buildReportPath = path.join(root, 'artifacts', 'build-report.json');
const resultPath = path.join(root, 'artifacts', 'source-hash-comparison.txt');

const report = JSON.parse(await readFile(buildReportPath, 'utf8'));
const expected = report?.source;
if (!expected?.unchanged || !Array.isArray(expected.files) || !expected.files.length) {
  throw new Error(`构建报告缺少知识输入强制基线：${buildReportPath}`);
}

const model = await buildKnowledge(vaultRoot);
const current = await hashKnowledgeInputs(vaultRoot, model);
const differences = compareKnowledgeInputFiles(expected.files, current.files);

if (expected.after !== current.digest || differences.length) {
  const text = [
    `KNOWLEDGE_INPUT_HASH_MISMATCH expected=${expected.after} current=${current.digest} differences=${differences.length}`,
    ...differences.slice(0, 20).map((item) => `input=${item.key}\nbefore=${item.before}\nafter=${item.after}`),
    '',
  ].join('\n');
  await writeFile(resultPath, text, 'utf8');
  console.error(text.trim());
  process.exitCode = 1;
} else {
  const text = `KNOWLEDGE_INPUT_HASH_MATCH markdown=${current.markdownCount} attachments=${current.attachmentCount} files=${current.count} differences=0\n`;
  await writeFile(resultPath, text, 'utf8');
  console.log(text.trim());
}

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const baselinePath = path.join(root, 'docs', 'source-sha256.baseline.txt');
const finalPath = path.join(root, 'artifacts', 'source-sha256.final.txt');
const resultPath = path.join(root, 'artifacts', 'source-hash-comparison.txt');

const baseline = (await readFile(baselinePath, 'utf8')).trim().split('\n');
const final = (await readFile(finalPath, 'utf8')).trim().split('\n');
const max = Math.max(baseline.length, final.length);
const differences = [];
for (let index = 0; index < max; index += 1) {
  if (baseline[index] !== final[index]) differences.push({ line: index + 1, baseline: baseline[index] ?? '[missing]', final: final[index] ?? '[missing]' });
}

if (differences.length) {
  const report = [
    `SOURCE_HASH_MISMATCH baseline_files=${baseline.length} final_files=${final.length} differences=${differences.length}`,
    ...differences.slice(0, 20).map((item) => `line=${item.line}\nbaseline=${item.baseline}\nfinal=${item.final}`),
    '',
  ].join('\n');
  await writeFile(resultPath, report, 'utf8');
  console.error(report.trim());
  process.exitCode = 1;
} else {
  const report = `SOURCE_HASH_MATCH files=${baseline.length} differences=0\n`;
  await writeFile(resultPath, report, 'utf8');
  console.log(report.trim());
}

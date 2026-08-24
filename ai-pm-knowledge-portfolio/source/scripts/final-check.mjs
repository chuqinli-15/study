import { spawnSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { outputs, projectRoot } from '../config/site.config.mjs';
import { getFinalChecks } from './final-check-config.mjs';

const artifactPath = path.join(outputs.reports, 'final-verification.txt');
const report = [];
let failed = false;

for (const check of getFinalChecks()) {
  const startedAt = Date.now();
  const result = spawnSync(check.command, check.args, {
    cwd: projectRoot,
    encoding: 'utf8',
    windowsHide: true,
    maxBuffer: 16 * 1024 * 1024,
  });
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim();
  const status = result.status ?? 1;
  report.push(`$ ${check.label}`, `exit=${status} duration_ms=${Date.now() - startedAt}`, output || '[no output]', '');
  console.log(`FINAL_STEP ${status === 0 ? 'PASS' : 'FAIL'} ${check.label}`);
  if (status !== 0) failed = true;
}

report.push(`FINAL_CHECK ${failed ? 'FAIL' : 'PASS'}`, '');
const text = report.join('\n');
await mkdir(path.dirname(artifactPath), { recursive: true });
await writeFile(artifactPath, text, 'utf8');
console.log(`FINAL_CHECK ${failed ? 'FAIL' : 'PASS'} report=${path.relative(projectRoot, artifactPath)}`);
if (failed) process.exitCode = 1;

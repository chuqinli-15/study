import assert from 'node:assert/strict';
import test from 'node:test';
import { getFinalChecks } from '../scripts/final-check-config.mjs';

test('final acceptance covers tests, dual build, both sites, privacy, browsers and source integrity', () => {
  const labels = getFinalChecks().map((check) => check.label);
  assert.deepEqual(labels, [
    'npm test',
    'npm run build',
    'npm run verify:public',
    'npm run verify:local',
    'node --check src/public/main.js',
    'node --check src/local/main.js',
    'node --check src/local/search.js',
    'node scripts/check-open-entry.mjs',
    'node scripts/privacy-redgreen.mjs',
    'node scripts/browser-check.mjs --target local',
    'node scripts/browser-check.mjs --target public',
    'npm run prepublish',
    'node scripts/audit-source.mjs --final',
    'node scripts/compare-source-hashes.mjs',
  ]);
});

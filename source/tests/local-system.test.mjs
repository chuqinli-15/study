import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');

test('three double-click entries delegate to one local system core', async () => {
  const entries = [
    ['打开双站.cmd', 'open'],
    ['停止双站.cmd', 'stop'],
    ['更新知识库.cmd', 'update'],
  ];
  for (const [file, action] of entries) {
    const source = await readFile(path.join(root, file), 'utf8');
    assert.match(source, /scripts\\local-system\.ps1/iu);
    assert.match(source, new RegExp(`-${action}`, 'iu'));
    assert.match(source, /chcp\s+65001/iu);
  }
});

test('local system core validates identities and stops only matching owned processes', async () => {
  const source = await readFile(path.join(root, 'scripts', 'local-system.ps1'), 'utf8');
  const config = await readFile(path.join(root, 'config', 'local-system.json'), 'utf8');
  assert.match(config, /ai-pm-knowledge-portfolio/u);
  assert.match(config, /ai-product-manager-workbench/u);
  assert.match(source, /Test-ServiceHealth/iu);
  assert.match(source, /result\.service/iu);
  assert.match(source, /Get-CimInstance\s+Win32_Process/iu);
  assert.match(source, /CommandLine/iu);
  assert.match(source, /WindowStyle\s+Hidden/iu);
  assert.match(source, /Port.*conflict/iu);
  assert.match(source, /dist-local/iu);
  assert.doesNotMatch(source, /npm\s+run\s+build[^\n]+Start-Process/iu);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

function relativeLuminance(hex) {
  const channels = hex.match(/[\da-f]{2}/giu).map((value) => Number.parseInt(value, 16) / 255)
    .map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(foreground, background) {
  const [lighter, darker] = [relativeLuminance(foreground), relativeLuminance(background)].sort((left, right) => right - left);
  return (lighter + 0.05) / (darker + 0.05);
}

function rule(css, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
  return [...css.matchAll(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`, 'gsu'))].at(-1)?.[1] || '';
}

test('lifecycle and project panels declare readable foreground colors for their backgrounds', async () => {
  const css = await readFile(path.resolve('src/local/styles.css'), 'utf8');

  assert.match(rule(css, '.lifecycle-index-page, .lifecycle-stage-page'), /color:\s*#1a1d23;/u);
  assert.match(rule(css, '.lifecycle-index-page, .lifecycle-stage-page'), /background:\s*#f2f0e9;/u);
  assert.match(rule(css, '.lifecycle-index-grid a'), /color:\s*#1a1d23;/u);
  assert.match(rule(css, '.lifecycle-index-grid p, .lifecycle-knowledge-list p, .stage-applications dt'), /color:\s*#535b68;/u);
  assert.match(rule(css, '.stage-applications h3 a'), /color:\s*#133f9e;/u);
  assert.match(rule(css, '.projects-index-page'), /background:\s*#0b182d;/u);
  assert.match(rule(css, '.projects-index-page .page-intro p'), /color:\s*#d7dfed;/u);
  assert.match(rule(css, '.project-index-card'), /color:\s*#f6f8ff;/u);
  assert.match(rule(css, '.project-index-evidence div'), /color:\s*#d7dfed;/u);
  assert.match(rule(css, '.lifecycle-index-page .page-intro small, .lifecycle-stage-page .page-intro small, .lifecycle-stage-page section > header small'), /color:\s*#174f9e;/u);
  assert.match(rule(css, '.projects-index-page .page-intro small, .project-index-card > small'), /color:\s*#b9caff;/u);
  assert.match(rule(css, '.lifecycle-stage-page .lifecycle-knowledge-list small'), /color:\s*#174f9e;/u);

  assert.ok(contrast('#1a1d23', '#f2f0e9') >= 4.5, 'light lifecycle panel text must meet 4.5:1');
  assert.ok(contrast('#535b68', '#f2f0e9') >= 4.5, 'light lifecycle muted text must meet 4.5:1');
  assert.ok(contrast('#d7dfed', '#0b182d') >= 4.5, 'dark project intro muted text must meet 4.5:1');
  assert.ok(contrast('#f6f8ff', '#102440') >= 4.5, 'dark project card text must meet 4.5:1');
  assert.ok(contrast('#174f9e', '#f2f0e9') >= 4.5, 'light lifecycle labels must meet 4.5:1');
  assert.ok(contrast('#b9caff', '#0b182d') >= 4.5, 'dark project labels must meet 4.5:1');
  assert.ok(contrast('#b9caff', '#102440') >= 4.5, 'dark project card labels must meet 4.5:1');
  assert.ok(contrast('#174f9e', '#f2f0e9') >= 4.5, 'light lifecycle knowledge labels must meet 4.5:1');
});

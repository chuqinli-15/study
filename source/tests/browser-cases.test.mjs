import test from 'node:test';
import assert from 'node:assert/strict';
import { getBrowserCases } from '../scripts/browser/expectations.mjs';

test('local browser acceptance covers home and document at all required widths', () => {
  const cases = getBrowserCases('local', '/docs/example/');
  assert.deepEqual([...new Set(cases.map((item) => item.width))], [1440, 1024, 390]);
  assert.equal(cases.filter((item) => item.kind === 'home').length, 3);
  assert.equal(cases.filter((item) => item.kind === 'document').length, 3);
  assert.equal(cases.find((item) => item.kind === 'home' && item.width === 1440).checkAlignment, true);
  assert.ok(cases.filter((item) => item.kind === 'home').every((item) => item.checkTitleLines));
});

test('public browser acceptance covers home, products, about and now at all required widths', () => {
  const cases = getBrowserCases('public');
  assert.deepEqual([...new Set(cases.map((item) => item.width))], [1440, 1024, 390]);
  assert.equal(cases.filter((item) => item.kind === 'home').length, 3);
  assert.equal(cases.filter((item) => item.kind === 'about').length, 3);
  assert.equal(cases.filter((item) => item.kind === 'now').length, 3);
  assert.equal(cases.filter((item) => item.kind === 'projects').length, 3);
});

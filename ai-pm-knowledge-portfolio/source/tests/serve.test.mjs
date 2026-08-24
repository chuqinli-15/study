import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { resolveRequest } from '../scripts/serve.mjs';

test('preview request resolver serves directory indexes and blocks traversal', () => {
  const root = path.resolve('dist-local');
  assert.equal(resolveRequest(root, '/'), path.join(root, 'index.html'));
  assert.equal(resolveRequest(root, '/search/'), path.join(root, 'search', 'index.html'));
  assert.equal(resolveRequest(root, '/../../private.txt'), null);
  assert.equal(resolveRequest(root, '/%2e%2e/%2e%2e/private.txt'), null);
});

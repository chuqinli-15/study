import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
globalThis.crypto ||= webcrypto;
const { createStore, STORAGE_KEY } = await import('../public/js/store.js');

function memory() { const data = new Map(); return { getItem: k => data.get(k) || null, setItem: (k, v) => data.set(k, v) }; }

test('seeds demo and persists isolated projects and versions', () => {
  const storage = memory(), store = createStore(storage);
  assert.equal(store.current().name, '零售 AI 客服 MVP');
  store.createProject({ name: '项目二', business: '', users: '', stage: '', scope: '', constraints: '', questions: '' });
  const second = store.current().id;
  store.saveDraft('prd', '项目二草稿');
  store.saveVersion({ type: 'prd', typeLabel: 'PRD 草稿', input: 'x', content: '# PRD', evidence: {}, createdAt: new Date().toISOString() });
  store.selectProject('demo-retail-ai');
  assert.notEqual(store.current().drafts.prd, '项目二草稿');
  store.selectProject(second);
  assert.equal(store.current().versions.length, 1);
  assert.ok(JSON.parse(storage.getItem(STORAGE_KEY)).projects.length === 2);
});

test('edits and deletes one version without deleting project', () => {
  const store = createStore(memory());
  store.updateProject({ stage: '方案设计' });
  assert.equal(store.current().stage, '方案设计');
  const id = store.current().versions[0].id;
  store.deleteVersion(id);
  assert.equal(store.current().versions.length, 0);
  assert.equal(store.getState().projects.length, 1);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { selectPublicEntries } from '../scripts/public/content.mjs';

test('public gate admits only explicit public non-draft records', () => {
  const selected = selectPublicEntries([
    { title: '公开', summary: '可发布', visibility: 'public', status: 'active', order: 2 },
    { title: '私密', summary: '不可发布', visibility: 'private', status: 'active', order: 1 },
    { title: '草稿', summary: '不可发布', visibility: 'public', status: 'draft', order: 0 },
    { title: '未标记', summary: '不可发布', status: 'active', order: 0 },
  ]);
  assert.deepEqual(selected.map((item) => item.title), ['公开']);
});

test('public gate rejects malformed records that claim to be public', () => {
  assert.throws(() => selectPublicEntries([{ title: '缺摘要', visibility: 'public', status: 'active' }]), /summary/);
  assert.throws(() => selectPublicEntries([{ type: 'product', title: '缺产品字段', summary: '摘要', visibility: 'public', status: 'active' }]), /targetUsers/);
});

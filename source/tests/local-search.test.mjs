import test from 'node:test';
import assert from 'node:assert/strict';
import { searchRecords } from '../src/local/search.js';

test('local search matches title, tags, body and path without case sensitivity', () => {
  const records = [
    { title: 'RAG 评测', text: 'RAG 评测 AI产品 召回率 10-AI/RAG.md', path: '10-AI/RAG.md', slug: 'rag', tags: ['AI产品'] },
    { title: '其他', text: '正文提到 rag', path: '其他.md', slug: 'other', tags: [] },
  ];
  assert.equal(searchRecords(records, '召回率')[0].slug, 'rag');
  assert.equal(searchRecords(records, 'rag')[0].slug, 'rag');
  assert.equal(searchRecords(records, 'AI产品 召回率')[0].slug, 'rag');
});

test('local search returns no results for an empty query', () => {
  assert.deepEqual(searchRecords([{ title: 'A', text: 'A', slug: 'a' }], '   '), []);
});

test('local search keeps title, tag and path weighting ahead of body-only matches', () => {
  const records = [
    { title: '其他', text: 'rag 正文命中', path: '其他.md', slug: 'body', tags: [] },
    { title: 'RAG 评测', text: 'RAG 评测', path: '资料.md', slug: 'title', tags: [] },
    { title: '其他', text: 'RAG', path: 'RAG/资料.md', slug: 'path', tags: [] },
  ];
  assert.deepEqual(searchRecords(records, 'rag').map((record) => record.slug), ['title', 'path', 'body']);
});

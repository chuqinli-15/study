import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { filterSearchRecords, searchFilterOptions, searchRecords } from '../src/local/search.js';
import { buildKnowledge } from '../scripts/build-knowledge.mjs';
import { renderLocalSite } from '../scripts/local/render.mjs';

const records = [
  { slug: 'core-discover', lifecycleStage: 'discover', knowledgeRole: 'core', maturity: '', libraryKind: 'lifecycle-core', domain: '10-AI产品经理知识', domainLabel: 'AI 产品经理知识' },
  { slug: 'supporting-define', lifecycleStage: 'define', knowledgeRole: 'supporting', maturity: '', libraryKind: 'lifecycle-supporting', domain: '10-AI产品经理知识', domainLabel: 'AI 产品经理知识' },
  { slug: 'source', lifecycleStage: '', knowledgeRole: 'source', maturity: '', libraryKind: 'source-library', domain: 'AI产品经理课程', domainLabel: '课程来源' },
  { slug: 'project', lifecycleStage: '', knowledgeRole: '', maturity: 'concept', libraryKind: 'project-home', domain: '20-项目实践与证据', domainLabel: '项目实践与证据' },
];

test('search filters match controlled metadata values exactly', () => {
  assert.deepEqual(filterSearchRecords(records, { lifecycleStage: 'discover' }).map((record) => record.slug), ['core-discover']);
  assert.deepEqual(filterSearchRecords(records, { knowledgeRole: 'core' }).map((record) => record.slug), ['core-discover']);
  assert.deepEqual(filterSearchRecords(records, { maturity: 'concept' }).map((record) => record.slug), ['project']);
  assert.deepEqual(filterSearchRecords(records, { libraryKind: 'source-library' }).map((record) => record.slug), ['source']);
  assert.deepEqual(filterSearchRecords(records, { domain: '10-AI产品经理知识' }).map((record) => record.slug), ['core-discover', 'supporting-define']);
});

test('search filters combine active metadata without treating source or candidates as public', () => {
  assert.deepEqual(filterSearchRecords(records, { lifecycleStage: 'discover', knowledgeRole: 'core' }).map((record) => record.slug), ['core-discover']);
  assert.deepEqual(filterSearchRecords(records, { libraryKind: 'source-library', maturity: 'concept' }), []);
});

test('domain filter options expose each present root once with its semantic label', () => {
  const options = searchFilterOptions(records, 'domain');
  assert.deepEqual(options.map((option) => option.value).sort(), ['10-AI产品经理知识', '20-项目实践与证据', 'AI产品经理课程']);
  assert.equal(options.find((option) => option.value === '10-AI产品经理知识').label, 'AI 产品经理知识');
});

test('search applies filters before scoring and result truncation', () => {
  const higherRanked = Array.from({ length: 60 }, (_, index) => ({
    title: `needle ${index}`, text: 'needle', path: `other/${index}.md`, slug: `other-${index}`, tags: [], domain: '其他资料',
  }));
  const target = { title: '目标', text: 'needle', path: 'target.md', slug: 'target', tags: [], domain: '目标资料' };
  assert.deepEqual(searchRecords([...higherRanked, target], 'needle', { domain: '目标资料' }).map((record) => record.slug), ['target']);
});

test('rendered local search includes an accessible, clearable domain filter', async () => {
  const output = await mkdtemp(path.join(os.tmpdir(), 'local-search-filter-'));
  const vault = path.resolve('tests/fixtures/vault-v2');
  try {
    await renderLocalSite(await buildKnowledge(vault), output, { vaultRoot: vault });
    const html = await readFile(path.join(output, 'search/index.html'), 'utf8');
    assert.match(html, /<label>资料目录<select data-search-filter="domain" aria-controls="search-results"><option value="">全部资料目录<\/option><\/select><\/label>/u);
  } finally {
    await rm(output, { recursive: true, force: true });
  }
});

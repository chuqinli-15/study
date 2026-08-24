import test from 'node:test';
import assert from 'node:assert/strict';
import { createKnowledgeModel } from '../scripts/knowledge/model.mjs';

test('model exposes dynamic counts, hierarchy, tags, relations and searchable text', () => {
  const documents = [
    {
      relativePath: '10-AI产品经理学习/方法/A.md', title: '需求验证', tags: ['AI产品'], aliases: [],
      plainText: '验证问题', headings: [], outgoing: [{ relativePath: '10-AI产品经理学习/方法/B.md' }], backlinks: [],
      attachments: [], updatedAt: '2026-08-24', markdown: '# A',
    },
    {
      relativePath: '10-AI产品经理学习/方法/B.md', title: '问题定义', tags: ['AI产品'], aliases: [],
      plainText: '定义问题', headings: [], outgoing: [], backlinks: ['10-AI产品经理学习/方法/A.md'],
      attachments: [], updatedAt: '2026-08-23', markdown: '# B',
    },
  ];
  const model = createKnowledgeModel(documents, []);
  assert.equal(model.totalDocuments, 2);
  assert.equal(model.domains[0].count, 2);
  assert.equal(model.domains[0].label, 'AI 产品学习');
  assert.equal(model.tree.children[0].children[0].name, '方法');
  assert.match(model.search[0].text, /需求验证 AI产品 验证问题 10-AI产品经理学习\/方法\/A.md/);
  assert.equal(model.documents[0].related[0].relativePath, '10-AI产品经理学习/方法/B.md');
  assert.deepEqual(model.tags[0], { name: 'AI产品', count: 2, paths: ['10-AI产品经理学习/方法/A.md', '10-AI产品经理学习/方法/B.md'] });
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { parseKnowledgeDocument } from '../scripts/knowledge/parse.mjs';

test('parser extracts Obsidian metadata, anchors, links, embeds and GFM signals', () => {
  const document = parseKnowledgeDocument({
    relativePath: '10-AI产品经理学习/需求验证.md',
    modifiedAt: '2026-08-23T10:00:00.000Z',
    source: `---\naliases: [问题验证]\ntags: [AI产品, 验证]\nupdated: 2026-08-24\n---\n# 需求验证\n## 判断问题\n查看 [[问题定义#判断问题|问题]]、[[缺失页面]] 和 ![[资料/图.png]]。\n- [x] 已验证\n| 项目 | 结果 |\n| --- | --- |`,
  });
  assert.equal(document.title, '需求验证');
  assert.deepEqual(document.aliases, ['问题验证']);
  assert.deepEqual(document.tags, ['AI产品', '验证']);
  assert.equal(document.updatedAt, '2026-08-24');
  assert.deepEqual(document.wikiLinks[0], {
    target: '问题定义', label: '问题', heading: '判断问题', block: '', embed: false,
  });
  assert.deepEqual(document.attachments, [{ target: '资料/图.png', label: '资料/图.png', embed: true }]);
  assert.equal(document.headings[1].id, '判断问题');
  assert.match(document.plainText, /已验证/);
});

test('parser makes duplicate heading ids deterministic', () => {
  const document = parseKnowledgeDocument({ relativePath: 'A.md', source: '# A\n## 重复\n## 重复' });
  assert.deepEqual(document.headings.map((item) => item.id), ['a', '重复', '重复-2']);
});

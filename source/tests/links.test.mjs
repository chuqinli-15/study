import test from 'node:test';
import assert from 'node:assert/strict';
import { buildKnowledgeGraph } from '../scripts/knowledge/links.mjs';

const base = (relativePath, title, wikiLinks = [], aliases = [], headings = []) => ({
  relativePath, title, aliases, wikiLinks, tags: [], headings, attachments: [], plainText: title,
});

test('graph prefers explicit paths and same-directory names, and creates backlinks', () => {
  const docs = [
    base('10-AI产品经理学习/A.md', 'A', [
      { target: 'B', label: '', heading: '章节', block: '', embed: false },
      { target: '20-产品项目与作品集/B', label: '项目 B', heading: '', block: '', embed: false },
    ]),
    base('10-AI产品经理学习/B.md', '本目录 B', [], [], [{ id: '章节', text: '章节', level: 2 }]),
    base('20-产品项目与作品集/B.md', '项目 B'),
  ];
  const graph = buildKnowledgeGraph(docs);
  assert.deepEqual(graph.documents[0].outgoing.map((item) => item.relativePath), [
    '10-AI产品经理学习/B.md',
    '20-产品项目与作品集/B.md',
  ]);
  assert.deepEqual(graph.documents[1].backlinks, ['10-AI产品经理学习/A.md']);
  assert.deepEqual(graph.documents[0].resolvedLinks.map((item) => item.status), ['resolved', 'resolved']);
  assert.deepEqual(graph.issues, []);
});

test('graph reports a missing heading on an otherwise resolved document', () => {
  const graph = buildKnowledgeGraph([
    base('10-AI产品经理学习/A.md', 'A', [{ target: 'B', label: '', heading: '不存在', block: '', embed: false }]),
    base('10-AI产品经理学习/B.md', 'B', [], [], [{ id: '已有章节', text: '已有章节', level: 2 }]),
  ]);
  assert.equal(graph.documents[0].outgoing.length, 1);
  assert.deepEqual(graph.issues.map((item) => item.type), ['missing-heading']);
});

test('graph resolves an explicit path relative to the current knowledge-domain root', () => {
  const graph = buildKnowledgeGraph([
    base('AI产品经理课程/00-学习中心/总览.md', '总览', [
      { target: '10-课程/001-开学典礼/课程笔记', label: '', heading: '', block: '', embed: false },
    ]),
    base('AI产品经理课程/10-课程/001-开学典礼/课程笔记.md', '课程笔记'),
    base('AI产品经理课程/10-课程/002-工作流/课程笔记.md', '课程笔记'),
  ]);
  assert.equal(graph.documents[0].outgoing[0].relativePath, 'AI产品经理课程/10-课程/001-开学典礼/课程笔记.md');
  assert.deepEqual(graph.issues, []);
});

test('graph resolves a heading-only wiki link to the source document', () => {
  const graph = buildKnowledgeGraph([
    base('10-AI产品经理学习/A.md', 'A', [
      { target: '', label: '跳到方法', heading: '方法', block: '', embed: false },
    ], [], [{ id: '方法', text: '方法', level: 2 }]),
  ]);
  assert.equal(graph.documents[0].outgoing[0].relativePath, '10-AI产品经理学习/A.md');
  assert.deepEqual(graph.issues, []);
});

test('graph reports missing and ambiguous unique-name links without guessing', () => {
  const docs = [
    base('10-AI产品经理学习/A.md', 'A', [
      { target: '重复', label: '', heading: '', block: '', embed: false },
      { target: '不存在', label: '', heading: '', block: '', embed: false },
    ]),
    base('10-AI产品经理学习/一.md', '重复'),
    base('20-产品项目与作品集/二.md', '重复'),
  ];
  const graph = buildKnowledgeGraph(docs);
  assert.deepEqual(graph.issues.map((item) => item.type), ['ambiguous-link', 'missing-link']);
  assert.equal(graph.documents[0].outgoing.length, 0);
  assert.deepEqual(graph.documents[0].resolvedLinks.map((item) => item.status), ['ambiguous', 'missing']);
});

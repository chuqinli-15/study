import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { loadPublicContent } from '../scripts/public/content.mjs';
import { renderPublicHome } from '../scripts/public/home.mjs';
import { renderPublicList } from '../scripts/public/pages.mjs';
import { renderKnowledgeHome } from '../scripts/local/home.mjs';

const projectRoot = path.resolve(import.meta.dirname, '..');
const localModel = {
  totalDocuments: 2,
  generatedAt: '2026-08-25T00:00:00.000Z',
  lifecycle: [
    ['discover', '发现机会'], ['define', '定义产品'], ['ai-solution', '设计 AI 方案'],
    ['prototype', '原型与构建'], ['validate', '验证与交付'], ['iterate', '运营与迭代'],
  ].map(([key, label]) => ({ key, label, core: [], supporting: [] })),
  projects: [],
  library: { total: 2, countsByDomain: {} },
  recent: [{ title: '最近文档', slug: 'recent', updatedAt: '2026-08-25' }],
  issues: [],
  classificationWarnings: [],
};

test('local knowledge home header contains only the closed-loop navigation', () => {
  const html = renderKnowledgeHome(localModel);
  const nav = /<nav[^>]*id="local-menu"[^>]*>([\s\S]*?)<\/nav>/u.exec(html)?.[1] || '';
  assert.deepEqual([...nav.matchAll(/>([^<]+)<\/a>/gu)].map((match) => match[1]), ['工作闭环', '项目与证据', '资料库', '搜索']);
  assert.match(nav, /href="\/lifecycle\/"/u);
  assert.match(nav, /href="\/projects\/"/u);
  assert.match(nav, /href="\/library\/"/u);
  assert.match(nav, /href="\/search\/"/u);
  assert.doesNotMatch(nav, /个人主页|公开|产品集|知识库|标签|方法/u);
});

test('public portfolio has five-level-consistent navigation, contacts and two approved products', async () => {
  const content = await loadPublicContent(projectRoot);
  assert.deepEqual(content.projects.map((entry) => entry.slug), [
    'ai-product-manager-workbench',
    'ai-industry-research-workbench',
  ]);
  for (const entry of content.projects) {
    for (const field of ['title', 'summary', 'targetUsers', 'problem', 'capabilities', 'maturity', 'demoUrl', 'repositoryUrl']) {
      assert.ok(entry[field], `${entry.slug} missing ${field}`);
    }
  }
  const html = renderPublicHome(content);
  const nav = /<nav[^>]*id="public-menu"[^>]*>([\s\S]*?)<\/nav>/u.exec(html)?.[1] || '';
  for (const label of ['首页', '产品集', '方法', '关于', '联系']) assert.match(nav, new RegExp(`>${label}<`, 'u'));
  assert.doesNotMatch(html, /127\.0\.0\.1/u);
  assert.match(html, />蒋嘉敏</u);
  assert.match(html, /href="tel:18136290698"/u);
  assert.match(html, /href="mailto:2170527783@qq\.com"/u);
  for (const label of ['目标用户', '解决的问题', '核心能力', '当前成熟度', '公开演示', 'GitHub 仓库']) assert.match(html, new RegExp(label, 'u'));
  assert.match(html, /AI 产品经理工作台/u);
  assert.match(html, /AI 行业研究工作台/u);
  assert.doesNotMatch(html, /本页不公开个人联系方式/u);
  assert.doesNotMatch(html, /github\.com\/[^"']*\/study(?:[\/"'])/iu);
  const list = renderPublicList({ entries: content.projects, kind: 'projects', content });
  for (const label of ['目标用户', '解决的问题', '核心能力', '当前成熟度', '公开演示', 'GitHub 仓库']) assert.match(list, new RegExp(label, 'u'));
});

test('project content uses only the approved demo and repository addresses', async () => {
  const content = await loadPublicContent(projectRoot);
  assert.deepEqual(content.projects.map(({ demoUrl, repositoryUrl }) => [demoUrl, repositoryUrl]), [
    ['https://chuqinli-15.github.io/ai-product-manager-workbench/', 'https://github.com/chuqinli-15/ai-product-manager-workbench'],
    ['https://chuqinli-15.github.io/ai-industry-research-workbench/', 'https://github.com/chuqinli-15/ai-industry-research-workbench'],
  ]);
  const serialized = JSON.stringify(content);
  assert.doesNotMatch(serialized, /127\.0\.0\.1/u);
  assert.doesNotMatch(serialized, /github\.com\/[^"']*\/study(?:[\/"'])/iu);
});

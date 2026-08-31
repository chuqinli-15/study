import test from 'node:test';
import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { renderPublicHome } from '../scripts/public/home.mjs';
import { renderPublicDetail } from '../scripts/public/detail.mjs';
import { renderPublicSite } from '../scripts/public/render.mjs';

const content = {
  profile: {
    siteLabel: 'AI 产品经理学习与实践 / 公开档案', intro: '公开介绍', headline: '旧标题', updatedAt: '2026-08-17',
    name: '蒋嘉敏', phone: '18136290698', email: '2170527783@qq.com',
    experience: ['数字媒体艺术', '视频后期'], about: ['公开背景', '公开方法'], methodIntro: '先确认问题。',
    principles: [{ number: '01', title: '问题', description: '先定义问题' }, { number: '02', title: '流程', description: '进入流程' }],
  },
  now: { title: '现在在做什么', updatedAt: '2026-08-17', items: ['学习评测', '设计原型'] },
  projects: [],
  articles: [],
};

test('public home uses the approved headline and keeps the fixed portfolio navigation', () => {
  const html = renderPublicHome(content);
  const visibleText = html.replace(/<[^>]+>/gu, '').replace(/\s+/gu, ' ');
  assert.match(visibleText, /把真实问题，做成能落地、可验收的 AI 产品。/);
  assert.match(html, /href="\/projects\/"/);
  assert.doesNotMatch(html, /href="\/articles\/"/);
  assert.doesNotMatch(html, /id="work"/);
  assert.match(html, /href="\/about\/"/);
  assert.match(html, /href="\/now\/"/);
  assert.match(html, /rel="icon" href="data:image\/svg\+xml/);
});

test('public home exposes the approved contact details as direct actions', () => {
  const html = renderPublicHome(content);
  assert.match(html, />蒋嘉敏</);
  assert.match(html, /href="tel:18136290698"/);
  assert.match(html, /href="mailto:2170527783@qq\.com"/);
  assert.doesNotMatch(html, /本页不公开个人联系方式/);
});

test('public detail renders only the supplied approved record', () => {
  const html = renderPublicDetail({ title: '项目', summary: '摘要', tags: ['AI产品'], body: '正文第一段\n\n正文第二段', updatedAt: '2026-08-24' }, { label: '项目', backHref: '/projects/' });
  assert.match(html, /项目/);
  assert.match(html, /AI产品/);
  assert.match(html, /正文第一段/);
});

test('public renderer writes core pages, conditional list navigation and approved details', async () => {
  const output = await mkdtemp(path.join(os.tmpdir(), 'public-site-'));
  const data = { ...content, projects: [{ title: '公开项目', summary: '公开摘要', visibility: 'public', status: 'active', slug: 'public-project', tags: ['AI产品'], body: '公开正文', updatedAt: '2026-08-24', cover: '' }] };
  const report = await renderPublicSite(data, output);
  assert.equal(report.projects, 1);
  for (const route of ['index.html', 'about/index.html', 'now/index.html', 'projects/index.html', 'articles/index.html', 'projects/public-project/index.html']) await access(path.join(output, ...route.split('/')));
  assert.match(await readFile(path.join(output, 'index.html'), 'utf8'), /href="\/projects\/"/);
  assert.doesNotMatch(await readFile(path.join(output, 'index.html'), 'utf8'), /href="\/articles\/"/);
  await rm(output, { recursive: true, force: true });
});

test('public renderer applies an explicit GitHub Pages project prefix to internal routes', async () => {
  const output = await mkdtemp(path.join(os.tmpdir(), 'public-site-prefix-'));
  await renderPublicSite(content, output, { basePath: '/ai-pm-knowledge-portfolio/' });
  const html = await readFile(path.join(output, 'index.html'), 'utf8');
  assert.match(html, /href="\/ai-pm-knowledge-portfolio\/projects\/"/);
  assert.match(html, /src="\/ai-pm-knowledge-portfolio\/assets\/public\.js"/);
  await rm(output, { recursive: true, force: true });
});

import { access, copyFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { projectRoot } from '../../config/site.config.mjs';
import { writeJson } from '../lib/fs-utils.mjs';
import { renderPublicDetail } from './detail.mjs';
import { renderPublicHome } from './home.mjs';
import { renderAboutPage, renderNowPage, renderPublicList } from './pages.mjs';

async function exists(filePath) { try { await access(filePath); return true; } catch { return false; } }
async function writePage(directory, html) { await mkdir(directory, { recursive: true }); await writeFile(path.join(directory, 'index.html'), html, 'utf8'); }

function safeSlug(entry) {
  const slug = String(entry.slug || entry.title).trim();
  if (!slug || /[\\/]/u.test(slug) || slug === '.' || slug === '..') throw new Error(`公开条目 slug 无效: ${entry.title}`);
  return slug;
}

async function copyApprovedCovers(content, outputDir) {
  let copied = 0;
  for (const entry of [...content.projects, ...content.articles]) {
    const cover = String(entry.cover || '').replaceAll('\\', '/').replace(/^\/+/, '');
    if (!cover) continue;
    if (!cover.startsWith('assets/uploads/')) throw new Error(`公开图片路径不在白名单目录: ${entry.title}`);
    const source = path.resolve(projectRoot, cover);
    if (!source.startsWith(`${path.resolve(projectRoot, 'assets/uploads')}${path.sep}`) || !(await exists(source))) throw new Error(`公开图片缺失: ${entry.title} -> ${cover}`);
    const destination = path.join(outputDir, ...cover.split('/'));
    await mkdir(path.dirname(destination), { recursive: true });
    await copyFile(source, destination);
    copied += 1;
  }
  return copied;
}

export async function renderPublicSite(content, outputDir) {
  await mkdir(path.join(outputDir, 'assets'), { recursive: true });
  await Promise.all([
    copyFile(path.join(projectRoot, 'src/public/styles.css'), path.join(outputDir, 'assets/public.css')),
    copyFile(path.join(projectRoot, 'src/public/main.js'), path.join(outputDir, 'assets/public.js')),
  ]);
  const covers = await copyApprovedCovers(content, outputDir);
  await writeFile(path.join(outputDir, 'index.html'), renderPublicHome(content), 'utf8');
  await writePage(path.join(outputDir, 'about'), renderAboutPage(content));
  await writePage(path.join(outputDir, 'now'), renderNowPage(content));
  await writePage(path.join(outputDir, 'projects'), renderPublicList({ entries: content.projects, kind: 'projects', content }));
  await writePage(path.join(outputDir, 'articles'), renderPublicList({ entries: content.articles, kind: 'articles', content }));
  const navigation = { projects: content.projects.length > 0, articles: content.articles.length > 0 };
  for (const entry of content.projects) await writePage(path.join(outputDir, 'projects', safeSlug(entry)), renderPublicDetail(entry, { label: '项目', backHref: '/projects/', navigation }));
  for (const entry of content.articles) await writePage(path.join(outputDir, 'articles', safeSlug(entry)), renderPublicDetail(entry, { label: '文章', backHref: '/articles/', navigation }));
  const report = { projects: content.projects.length, articles: content.articles.length, approvedCovers: covers, privacyGate: 'visibility=public,status!=draft' };
  await writeJson(path.join(outputDir, 'assets/public-build-report.json'), report);
  return report;
}

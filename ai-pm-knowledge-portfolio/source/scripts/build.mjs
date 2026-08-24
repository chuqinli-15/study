import { mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { outputs, projectRoot, vaultRoot } from '../config/site.config.mjs';
import { buildKnowledge } from './build-knowledge.mjs';
import { replaceOutputs } from './lib/atomic-output.mjs';
import { writeJson } from './lib/fs-utils.mjs';
import { hashMarkdownTree } from './lib/source-hash.mjs';
import { renderLocalSite } from './local/render.mjs';
import { loadPublicContent } from './public/content.mjs';
import { renderPublicSite } from './public/render.mjs';
import { verifyLocalOutput } from './verify-local.mjs';
import { verifyPublicOutput } from './verify-public.mjs';

function formatReport(report) {
  return [
    '双站本地构建报告',
    `时间：${report.generatedAt}`,
    `知识文档：${report.knowledge.documents} 篇`,
    `知识域：${report.knowledge.domains.map((item) => `${item.label} ${item.count}`).join('；')}`,
    `链接问题：${report.knowledge.linkIssues}`,
    `本地附件：引用 ${report.local.referencedAttachments}，复制 ${report.local.copiedAttachments}，缺失 ${report.local.missingAttachments}`,
    `公开内容：项目 ${report.public.projects}，文章 ${report.public.articles}，获批图片 ${report.public.approvedCovers}`,
    `公开隐私闸门：${report.public.privacyGate}`,
    `源库摘要：${report.source.before} → ${report.source.after}（${report.source.unchanged ? '一致' : '不一致'}）`,
    `本地站：${report.outputs.local}`,
    `公开站：${report.outputs.public}`,
    '结果：构建、产物校验、源库只读检查和双站原子切换均通过。',
    '',
  ].join('\n');
}

export async function buildSites({
  sourceRoot = vaultRoot,
  localOutput = outputs.local,
  publicOutput = outputs.public,
  expectedDocuments = 300,
} = {}) {
  await mkdir(outputs.build, { recursive: true });
  await mkdir(outputs.reports, { recursive: true });
  const runRoot = await mkdtemp(path.join(outputs.build, 'run-'));
  const nextLocal = path.join(runRoot, 'dist-local');
  const nextPublic = path.join(runRoot, 'dist-public');

  try {
    const sourceBefore = await hashMarkdownTree(sourceRoot);
    const [model, publicContent] = await Promise.all([
      buildKnowledge(sourceRoot),
      loadPublicContent(projectRoot),
    ]);
    if (model.totalDocuments !== expectedDocuments) {
      throw new Error(`知识范围应为 ${expectedDocuments} 篇，实际 ${model.totalDocuments} 篇`);
    }
    if (model.issues.length) throw new Error(`知识链接校验失败，共 ${model.issues.length} 项`);

    const [localReport, publicReport] = await Promise.all([
      renderLocalSite(model, nextLocal, { vaultRoot: sourceRoot }),
      renderPublicSite(publicContent, nextPublic),
    ]);
    const [localVerification, publicVerification] = await Promise.all([
      verifyLocalOutput(nextLocal, { expectedDocuments }),
      verifyPublicOutput(nextPublic),
    ]);
    const failures = [...localVerification.failures, ...publicVerification.failures];
    if (failures.length) throw new Error(`暂存产物校验失败：\n${failures.map((item) => `- ${item}`).join('\n')}`);

    const sourceAfter = await hashMarkdownTree(sourceRoot);
    if (sourceBefore.count !== sourceAfter.count || sourceBefore.digest !== sourceAfter.digest) {
      throw new Error('构建期间知识源库发生变化，已取消产物切换');
    }

    const report = {
      generatedAt: new Date().toISOString(),
      knowledge: {
        documents: model.totalDocuments,
        domains: model.domains.map(({ name, label, count }) => ({ name, label, count })),
        tags: model.tags.length,
        linkIssues: model.issues.length,
      },
      local: localReport,
      public: publicReport,
      verification: {
        local: { documents: localVerification.documents, nodes: localVerification.nodes, failures: [] },
        public: { files: publicVerification.files, failures: [] },
      },
      source: {
        count: sourceAfter.count,
        before: sourceBefore.digest,
        after: sourceAfter.digest,
        unchanged: true,
      },
      outputs: { local: localOutput, public: publicOutput },
    };

    const stagedJson = path.join(runRoot, 'build-report.json');
    const stagedText = path.join(runRoot, 'build-report.txt');
    await writeJson(stagedJson, report);
    await writeFile(stagedText, formatReport(report), 'utf8');

    await replaceOutputs([
      { current: localOutput, next: nextLocal },
      { current: publicOutput, next: nextPublic },
    ]);
    await rename(stagedJson, path.join(outputs.reports, 'build-report.json'));
    await rename(stagedText, path.join(outputs.reports, 'build-report.txt'));
    return report;
  } finally {
    await rm(runRoot, { recursive: true, force: true });
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const report = await buildSites();
  console.log(`DUAL_BUILD_OK local_documents=${report.local.documents} public_projects=${report.public.projects} public_articles=${report.public.articles}`);
  console.log(`SOURCE_UNCHANGED count=${report.source.count} sha256=${report.source.after}`);
}

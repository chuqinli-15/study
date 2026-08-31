import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { outputs, projectRoot, vaultRoot } from '../config/site.config.mjs';
import { buildKnowledge } from './build-knowledge.mjs';
import { validateKnowledgeSource } from './knowledge/validate.mjs';
import { replaceOutputs } from './lib/atomic-output.mjs';
import { writeJson } from './lib/fs-utils.mjs';
import { hashKnowledgeInputs, hashMarkdownTree } from './lib/source-hash.mjs';
import { renderLocalSite } from './local/render.mjs';
import { loadPublicContent } from './public/content.mjs';
import { renderPublicSite } from './public/render.mjs';
import { verifyLocalOutput } from './verify-local.mjs';
import { verifyPublicOutput } from './verify-public.mjs';

function formatReport(report) {
  return [
    '双站本地构建报告',
    `时间：${report.generatedAt}`,
    `知识根目录：${report.knowledge.root}`,
    `知识文档：${report.knowledge.documents} 篇`,
    `内容分类：${report.knowledge.domains.map((item) => `${item.label} ${item.count}`).join('；')}`,
    `工作闭环：${report.knowledge.lifecycle} 阶段`,
    `项目证据：${report.knowledge.projects} 项`,
    `分类警告：${report.knowledge.warnings} 项`,
    `链接问题：${report.knowledge.linkIssues}`,
    `更新变化：新增 ${report.changes.added.length}，修改 ${report.changes.modified.length}，删除 ${report.changes.deleted.length}，排除 ${report.changes.excluded}`,
    `新增文件：${report.changes.added.join('；') || '无'}`,
    `修改文件：${report.changes.modified.join('；') || '无'}`,
    `删除文件：${report.changes.deleted.join('；') || '无'}`,
    `本地附件：引用 ${report.local.referencedAttachments}，复制 ${report.local.copiedAttachments}，缺失 ${report.local.missingAttachments}`,
    `本地校验：文档 ${report.verification.local.documents}，工作闭环 ${report.verification.local.lifecycle.join('；')}，项目 ${report.verification.local.projects}，分类警告 ${report.verification.local.warnings}`,
    `公开内容：项目 ${report.public.projects}，文章 ${report.public.articles}，获批图片 ${report.public.approvedCovers}`,
    `公开隐私闸门：${report.public.privacyGate}`,
    `知识输入：Markdown ${report.source.count}，实际附件 ${report.source.attachmentCount}，合计 ${report.source.inputCount}`,
    `知识输入摘要：${report.source.before} → ${report.source.after}（${report.source.unchanged ? '一致' : '不一致'}）`,
    '全库环境噪声：由独立审计报告记录，不参与知识输入强制阻断。',
    `本地站：${report.outputs.local}`,
    `公开站：${report.outputs.public}`,
    '结果：构建、产物校验、源库只读检查和双站原子切换均通过。',
    '',
  ].join('\n');
}

export function summarizeKnowledgeChanges(model, previousSearch = []) {
  const currentByPath = new Map(model.search.map(record => [record.path, record]));
  const previousByPath = new Map(previousSearch.map(record => [record.path, record]));
  const added = [...currentByPath.keys()].filter(file => !previousByPath.has(file));
  const modified = [...currentByPath].filter(([file, record]) => previousByPath.has(file) && previousByPath.get(file).updatedAt !== record.updatedAt).map(([file]) => file);
  const deleted = [...previousByPath.keys()].filter(file => !currentByPath.has(file));
  const sort = files => files.sort((a, b) => a.localeCompare(b, 'zh-CN'));
  return { added: sort(added), modified: sort(modified), deleted: sort(deleted), excluded: model.excludedDocuments || 0 };
}

export function assertSafeKnowledgeChanges(changes) {
  if (changes.deleted.length > 5) {
    throw new Error(`检测到异常批量删除 ${changes.deleted.length} 篇，已停止更新：${changes.deleted.join('；')}`);
  }
}

export function formatKnowledgeIssues(issues) {
  return issues.map(issue => `- ${issue.source || '未知文件'}：${issue.type || 'link-issue'} → ${issue.target || '未知目标'}`).join('\n');
}

export function summarizeLocalVerification(verification) {
  return {
    documents: verification.documents,
    lifecycle: verification.lifecycle,
    projects: verification.projects,
    warnings: verification.warnings,
    failures: [],
  };
}

async function readPreviousSearch(localOutput) {
  const file = path.join(localOutput, 'assets', 'search-index.json');
  try {
    const records = JSON.parse(await readFile(file, 'utf8'));
    if (!Array.isArray(records)) throw new Error(`上一成功索引结构无效：${file}`);
    return records;
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

export async function buildSites({
  sourceRoot = vaultRoot,
  localOutput = outputs.local,
  publicOutput = outputs.public,
} = {}) {
  await mkdir(outputs.build, { recursive: true });
  await mkdir(outputs.reports, { recursive: true });
  const runRoot = await mkdtemp(path.join(outputs.build, 'run-'));
  const nextLocal = path.join(runRoot, 'dist-local');
  const nextPublic = path.join(runRoot, 'dist-public');

  try {
    const markdownAtStart = await hashMarkdownTree(sourceRoot);
    const [model, publicContent] = await Promise.all([
      buildKnowledge(sourceRoot),
      loadPublicContent(projectRoot),
    ]);
    await validateKnowledgeSource(model, sourceRoot);
    if (model.issues.length) throw new Error(`知识链接校验失败，共 ${model.issues.length} 项：\n${formatKnowledgeIssues(model.issues)}`);
    const changes = summarizeKnowledgeChanges(model, await readPreviousSearch(localOutput));
    assertSafeKnowledgeChanges(changes);
    const markdownBeforeRender = await hashMarkdownTree(sourceRoot);
    if (markdownAtStart.count !== markdownBeforeRender.count || markdownAtStart.digest !== markdownBeforeRender.digest) {
      throw new Error('读取知识模型期间 Markdown 输入发生变化，已停止构建');
    }
    const sourceBefore = await hashKnowledgeInputs(sourceRoot, model);

    const [localReport, publicReport] = await Promise.all([
      renderLocalSite(model, nextLocal, { vaultRoot: sourceRoot }),
      renderPublicSite(publicContent, nextPublic),
    ]);
    const [localVerification, publicVerification] = await Promise.all([
      verifyLocalOutput(nextLocal, { expectedDocuments: model.totalDocuments }),
      verifyPublicOutput(nextPublic),
    ]);
    const failures = [...localVerification.failures, ...publicVerification.failures];
    if (failures.length) throw new Error(`暂存产物校验失败：\n${failures.map((item) => `- ${item}`).join('\n')}`);

    const sourceAfter = await hashKnowledgeInputs(sourceRoot, model);
    if (sourceBefore.count !== sourceAfter.count || sourceBefore.digest !== sourceAfter.digest) {
      throw new Error('构建期间知识源库发生变化，已取消产物切换');
    }

    const report = {
      generatedAt: new Date().toISOString(),
      knowledge: {
        root: sourceRoot,
        documents: model.totalDocuments,
        domains: model.domains.map(({ name, label, count }) => ({ name, label, count })),
        tags: model.tags.length,
        lifecycle: model.lifecycle.length,
        projects: model.projects.length,
        warnings: model.classificationWarnings.length,
        linkIssues: model.issues.length,
      },
      changes,
      local: localReport,
      public: publicReport,
      verification: {
        local: summarizeLocalVerification(localVerification),
        public: { files: publicVerification.files, failures: [] },
      },
      source: {
        count: sourceAfter.markdownCount,
        attachmentCount: sourceAfter.attachmentCount,
        inputCount: sourceAfter.count,
        before: sourceBefore.digest,
        after: sourceAfter.digest,
        unchanged: true,
        files: sourceAfter.files,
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

export { validateKnowledgeSource };

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const report = await buildSites();
  console.log(`DUAL_BUILD_OK knowledge_root=${report.knowledge.root} local_root=${report.outputs.local} public_root=${report.outputs.public} local_documents=${report.local.documents} lifecycle=${report.knowledge.lifecycle} projects=${report.knowledge.projects} warnings=${report.knowledge.warnings} public_projects=${report.public.projects} public_articles=${report.public.articles}`);
  console.log(`SOURCE_UNCHANGED count=${report.source.count} attachments=${report.source.attachmentCount} inputs=${report.source.inputCount} sha256=${report.source.after}`);
}

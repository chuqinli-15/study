import { escape, renderLocalShell } from './shell.mjs';
import { domainDefinitions } from '../../config/site.config.mjs';

const maturityLabels = {
  concept: '概念阶段 concept',
  design: '设计阶段 design',
  prototype: '原型阶段 prototype',
  validated: '已验证 validated',
};
const evidenceWarningLabels = {
  'missing-evidence-table': '尚未形成可识别的工作闭环证据表',
};
const libraryCategoryOrder = [
  '10-AI产品经理知识', '20-项目实践与证据', '60-工具与技能实践', '30-行业与商业',
  '40-职业与表达', '50-公开候选内容', '99-系统与归档', 'AI产品经理课程',
];
const domainByName = new Map(domainDefinitions.map((domain) => [domain.name, domain]));
const libraryCategories = libraryCategoryOrder.map((name) => domainByName.get(name)).filter(Boolean);

function documentLink(document, fallback = '#') {
  return document?.slug ? `/docs/${document.slug}/` : fallback;
}

function lifecycleCards(model) {
  return (model.lifecycle || []).slice(0, 6).map((stage) => {
    const core = stage.core || [];
    const supporting = stage.supporting || [];
    const coreEntry = core[0];
    const coreContent = coreEntry
      ? `<a class="stage-core-link" href="${documentLink(coreEntry)}">${escape(coreEntry.title)}</a>`
      : '<p class="empty-state">暂未形成核心判断</p>';
    return `<article class="lifecycle-stage-card" data-lifecycle-stage="${escape(stage.key || 'unknown')}"><small>${escape(stage.key || 'STAGE')}</small><h3>${escape(stage.label || '未命名阶段')}</h3><p class="stage-counts"><span>核心 ${core.length} 篇</span><span>支撑 ${supporting.length} 篇</span></p>${coreContent}</article>`;
  }).join('');
}

function projectEvidence(project, stageLabels) {
  const rows = (project.evidence?.rows || []).filter((row) => row.evidenceGap || row.nextStep);
  const formedStages = (project.evidence?.completeStages || []).length;
  const current = rows[0];
  const warnings = (project.evidence?.warnings || []).map((warning) => warning.code).filter(Boolean);
  const evidenceSummary = current
    ? `<dl class="project-evidence-list"><div><dt>${escape(stageLabels.get(current.stage) || current.stage || '工作环节')}</dt><dd>证据缺口：${escape(current.evidenceGap || '未记录')}</dd><dd>下一步：${escape(current.nextStep || '未记录')}</dd></div></dl>`
    : '<p class="empty-state">暂无已记录的证据缺口与下一步。</p>';
  const warningMarker = warnings.length
    ? `<p class="evidence-warning">${warnings.map((code) => escape(evidenceWarningLabels[code] || '工作闭环证据表需要检查')).join('、')}</p>`
    : '';
  return `<p class="evidence-formed">已形成证据阶段：${formedStages} / ${stageLabels.size || 6}</p>${evidenceSummary}${warningMarker}`;
}

function projectCards(model) {
  const stageLabels = new Map((model.lifecycle || []).map((stage) => [stage.key, stage.label]));
  const projects = model.projects || [];
  if (!projects.length) return '<p class="empty-state">暂无可展示的项目证据。</p>';
  return projects.map((project) => {
    const title = project.slug ? `<a href="${documentLink(project)}">${escape(project.title)}</a>` : escape(project.title);
    return `<article class="project-evidence-card"><small>PROJECT / EVIDENCE</small><h3>${title}</h3><p class="maturity-label">当前成熟度：${escape(maturityLabels[project.maturity] || project.maturity || '未标注')}</p>${projectEvidence(project, stageLabels)}</article>`;
  }).join('');
}

function libraryStats(model) {
  const counts = model.library?.countsByDomain || {};
  return `<ul class="library-stat-list">${libraryCategories.map((category) => `<li class="library-category">${escape(category.label)}：${Number(counts[category.name]) || 0} 篇</li>`).join('')}</ul>`;
}

function recentDocuments(model) {
  const documents = (model.recent || []).slice(0, 6);
  return documents.length ? `<ol class="maintenance-recent">${documents.map((document) => `<li><a href="${documentLink(document)}"><time>${escape(document.updatedAt || '未标日期')}</time><strong>${escape(document.title)}</strong></a></li>`).join('')}</ol>` : '<p class="empty-state">暂无最近维护记录。</p>';
}

export function renderKnowledgeHome(model) {
  const generatedAt = String(model.generatedAt || '').slice(0, 10) || '暂无成功记录';
  const linkIssues = (model.issues || []).length;
  const classificationWarnings = (model.classificationWarnings || []).length;
  const libraryTotal = Number(model.library?.total ?? model.totalDocuments) || 0;
  const documentTotal = Number(model.totalDocuments ?? libraryTotal) || 0;
  const body = `<main id="main" class="workloop-home">
    <section class="workloop-hero"><div><small>LOCAL READ ONLY</small><h1>从知识输入到可验证的 AI 产品判断</h1><p>本地只读；阶段可回退，不是瀑布流程。</p><div class="hero-actions"><a href="/lifecycle/">查看工作闭环</a><a href="/projects/">查看项目与证据</a></div></div><aside aria-label="本地站状态"><strong>LOCAL / READ ONLY</strong><span>本地只读；阶段可回退，不是瀑布流程。</span><span>本地资料，不对外发布</span></aside></section>
    <section class="workloop-section lifecycle-section" id="workflow" aria-labelledby="workflow-title"><header><small>01 / WORKFLOW</small><h2 id="workflow-title">工作闭环</h2><p>核心知识和支撑知识按产品工作阶段归位。</p></header><div class="lifecycle-stage-grid">${lifecycleCards(model)}</div></section>
    <section class="workloop-section projects-section" id="projects" aria-labelledby="projects-title"><header><small>02 / PROJECT EVIDENCE</small><h2 id="projects-title">项目与证据</h2><p>成熟度以文字标注；证据缺口和下一步直接保留在项目卡片中。</p></header><div class="project-evidence-grid">${projectCards(model)}</div></section>
    <section class="workloop-section library-section" id="library" aria-labelledby="library-title"><header><small>03 / LIBRARY &amp; MAINTENANCE</small><h2 id="library-title">资料库与维护</h2><p>资料库共 ${libraryTotal} 篇，最近维护记录来自本地知识构建。</p></header><div class="library-maintenance-grid"><div><h3>资料库统计</h3>${libraryStats(model)}<p class="course-source-warning">课程来源层，不等于已掌握；不计入工作闭环核心知识。</p></div><div><h3>最近维护</h3>${recentDocuments(model)}</div></div></section>
    <section class="workloop-section build-health" aria-labelledby="health-title"><header><small>04 / BUILD HEALTH</small><h2 id="health-title">构建健康</h2><p>构建时间和检查结果均取自当前本地模型。</p></header><dl class="health-grid"><div><dt>构建时间：</dt><dd>${escape(generatedAt)}</dd></div><div><dt>文档总数：</dt><dd>${documentTotal}</dd></div><div><dt>链接问题：</dt><dd>${linkIssues}</dd></div><div><dt>分类警告：</dt><dd>${classificationWarnings}</dd></div></dl></section>
  </main>`;
  return renderLocalShell({ title: '工作闭环｜本地 AI 产品知识系统', description: '本地只读的 AI 产品工作闭环', body, active: 'workflow', pageClass: 'workloop-home' });
}

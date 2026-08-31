import { escape, renderLocalShell } from './shell.mjs';

const maturityLabels = { validated: '已验证 validated', prototype: '原型阶段 prototype', design: '设计阶段 design', concept: '概念阶段 concept' };
const maturityOrder = new Map(['validated', 'prototype', 'design', 'concept'].map((value, index) => [value, index]));
const evidenceWarningLabels = { 'missing-evidence-table': '尚未形成可识别的工作闭环证据表' };

function documentLink(project) {
  return project?.slug ? `/docs/${project.slug}/` : '#';
}

function projectOrder(left, right) {
  return (maturityOrder.get(left.maturity) ?? Number.MAX_SAFE_INTEGER) - (maturityOrder.get(right.maturity) ?? Number.MAX_SAFE_INTEGER)
    || String(right.updatedAt || '').localeCompare(String(left.updatedAt || ''))
    || String(left.title || '').localeCompare(String(right.title || ''), 'zh-CN');
}

function nextEvidence(project, stages) {
  const rows = project.evidence?.rows || [];
  const complete = new Set(project.evidence?.completeStages || []);
  const row = rows.find((item) => !complete.has(item.stage)) || rows.find((item) => item.evidenceGap || item.nextStep);
  const fallback = stages.find((stage) => !complete.has(stage.key));
  return { row, label: stages.find((stage) => stage.key === (row?.stage || fallback?.key))?.label || '工作闭环' };
}

function projectCard(project, stages) {
  const warnings = (project.evidence?.warnings || []).map((warning) => evidenceWarningLabels[warning.code] || '工作闭环证据表需要检查');
  const { row, label } = nextEvidence(project, stages);
  const evidence = row
    ? `<dl class="project-index-evidence"><div><dt>当前关注阶段</dt><dd>${escape(label)}</dd></div><div><dt>证据缺口</dt><dd>${escape(row.evidenceGap || '未记录')}</dd></div><div><dt>下一步</dt><dd>${escape(row.nextStep || '未记录')}</dd></div></dl>`
    : '<p class="empty-state">暂无已记录的证据缺口与下一步。</p>';
  return `<article class="project-index-card"><small>PROJECT / EVIDENCE</small><h2><a href="${documentLink(project)}">${escape(project.title)}</a></h2><p class="maturity-label">当前成熟度：${escape(maturityLabels[project.maturity] || project.maturity || '未标注')}</p><p class="project-progress">六阶段进度：${project.evidence?.completeStages?.length || 0} / ${stages.length}</p>${evidence}${warnings.length ? `<p class="evidence-warning">${warnings.map(escape).join('、')}</p>` : ''}</article>`;
}

export function renderProjectsIndex(model) {
  const stages = model.lifecycle || [];
  const projects = [...(model.projects || [])].sort(projectOrder);
  const cards = projects.length ? projects.map((project) => projectCard(project, stages)).join('') : '<p class="empty-state">暂无可展示的项目证据。</p>';
  const body = `<main id="main" class="projects-index-page"><header class="page-intro"><small>PROJECT / INDEX</small><h1>项目与证据</h1><p>项目成熟度、进度、证据缺口和下一步均来自项目原文；项目详情仍以原文页面为准。</p></header><section class="projects-index-grid" aria-label="项目列表">${cards}</section></main>`;
  return renderLocalShell({ title: '项目与证据｜个人知识系统', description: '按成熟度和证据呈现本地项目', body, active: 'projects', pageClass: 'projects-view' });
}

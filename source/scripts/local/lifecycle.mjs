import { escape, renderLocalShell } from './shell.mjs';

function documentLink(document) {
  return document?.slug ? `/docs/${document.slug}/` : '#';
}

function isSource(document) {
  return document?.knowledgeRole === 'source'
    || document?.classification?.knowledgeRole === 'source'
    || document?.classification?.kind === 'source-library';
}

function knowledgeList(documents, emptyMessage) {
  const visible = (documents || []).filter((document) => !isSource(document));
  if (!visible.length) return `<p class="empty-state">${emptyMessage}</p>`;
  return `<ol class="lifecycle-knowledge-list">${visible.map((document) => `<li><a href="${documentLink(document)}"><h3>${escape(document.title)}</h3><p>${escape(document.plainText?.slice(0, 160) || '暂无摘要')}</p><small>${(document.tags || []).map((tag) => `#${escape(tag)}`).join(' ') || '未标注标签'}</small></a></li>`).join('')}</ol>`;
}

function applications(stage, projects) {
  const rows = (projects || []).flatMap((project) => (project.evidence?.rows || [])
    .filter((row) => row.stage === stage.key)
    .map((row) => ({ project, row })));
  if (!rows.length) return '<p class="empty-state">暂无与此阶段关联的项目证据。</p>';
  return `<ol class="stage-applications">${rows.map(({ project, row }) => `<li><article><h3><a href="${documentLink(project)}">${escape(project.title)}</a></h3><dl><div><dt>当前判断</dt><dd>${escape(row.currentJudgment || '未记录')}</dd></div><div><dt>已有证据</dt><dd>${escape(row.existingEvidence || '未记录')}</dd></div><div><dt>证据缺口</dt><dd>${escape(row.evidenceGap || '未记录')}</dd></div><div><dt>下一步</dt><dd>${escape(row.nextStep || '未记录')}</dd></div></dl></article></li>`).join('')}</ol>`;
}

export function renderLifecycleIndex(model) {
  const stages = model.lifecycle || [];
  const body = `<main id="main" class="lifecycle-index-page"><header class="page-intro"><small>WORKFLOW / INDEX</small><h1>工作闭环</h1><p>按阶段查看核心判断、支持材料及来自项目原文的实际证据。阶段可回退，并非瀑布流程。</p></header><ol class="lifecycle-index-grid">${stages.map((stage) => `<li><a href="/lifecycle/${encodeURIComponent(stage.key)}/"><small>${escape(stage.key)}</small><h2>${escape(stage.label)}</h2><p>核心 ${stage.core?.filter((document) => !isSource(document)).length || 0} 篇 · 支撑 ${stage.supporting?.length || 0} 篇</p></a></li>`).join('')}</ol></main>`;
  return renderLocalShell({ title: '工作闭环｜个人知识系统', description: 'AI 产品工作闭环阶段索引', body, active: 'lifecycle', pageClass: 'lifecycle-view' });
}

export function renderLifecyclePage(stage, model) {
  const body = `<main id="main" class="lifecycle-stage-page"><header class="page-intro"><p class="breadcrumb"><a href="/lifecycle/">工作闭环</a> / ${escape(stage.label)}</p><small>WORKFLOW / ${escape(stage.key)}</small><h1>${escape(stage.label)}</h1><p>阶段知识与项目证据分开呈现，避免把资料数量误读为已验证成果。</p></header><section aria-labelledby="core-title"><header><small>CORE</small><h2 id="core-title">核心判断</h2></header>${knowledgeList(stage.core, '暂未形成核心判断。')}</section><section aria-labelledby="support-title"><header><small>SUPPORTING</small><h2 id="support-title">支持材料</h2></header>${knowledgeList(stage.supporting, '暂无支持材料。')}</section><section aria-labelledby="applications-title"><header><small>PROJECT EVIDENCE</small><h2 id="applications-title">项目应用</h2></header>${applications(stage, model.projects)}</section></main>`;
  return renderLocalShell({ title: `${stage.label}｜工作闭环`, description: `${stage.label}阶段的本地知识与项目证据`, body, active: 'lifecycle', pageClass: 'lifecycle-view' });
}

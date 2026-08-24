import { escape, renderLocalShell } from './shell.mjs';

const nodeAreas = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function documentLink(document, fallback = '#') {
  return document?.slug ? `/docs/${document.slug}/` : fallback;
}

function learningPath(model) {
  const preferred = ['个人知识库首页', 'AI产品经理学习与证据机制', '06-AI产品评测集', '01-需求变更确认助手案例'];
  const selected = preferred.map((needle) => model.documents?.find((document) => document.title.includes(needle))).filter(Boolean);
  for (const recent of model.recent || []) if (selected.length < 4 && !selected.some((item) => item.slug === recent.slug)) selected.push(recent);
  return selected.slice(0, 4);
}

export function renderKnowledgeHome(model) {
  const domains = model.domains.filter((domain) => domain.visible);
  const nodes = domains.map((domain, index) => `<a class="knowledge-node node-${nodeAreas[index]}" href="/domains/${encodeURIComponent(domain.name)}/">
      <strong>${escape(domain.label)}</strong><span>${domain.count} 篇</span>
    </a>`).join('');
  const recent = (model.recent || []).slice(0, 6).map((document) => `<li>
      <a href="${documentLink(document)}"><span>${escape(document.updatedAt || '未标日期')}</span><strong>${escape(document.title)}</strong></a>
    </li>`).join('') || '<li class="empty-inline">暂无最近更新</li>';
  const pathItems = learningPath(model).map((document, index) => `<li><a href="${documentLink(document)}"><span>0${index + 1}</span><strong>${escape(document.title)}</strong></a></li>`).join('') || '<li class="empty-inline">从知识地图选择一个领域开始。</li>';
  const body = `<main id="main">
    <section class="knowledge-hero">
      <i class="edge-light" aria-hidden="true"></i>
      <div class="knowledge-hero__inner">
        <div class="hero-copy">
          <small class="hero-eyebrow" data-align-top>个人 AI 产品知识系统 <b>LOCAL / READ ONLY</b></small>
          <h1><span class="title-line">把<span>分散的学习，</span></span><span class="title-line">连成可检索、</span><span class="title-line title-outline">可复用的知识系统。</span></h1>
          <p>内容来自 AI 产品方法、真实项目、行业研究与工具实践。<br>文档通过目录、标签和双链持续连接。</p>
          <a class="search-entry" data-align-bottom href="/search/"><span>搜索标题、正文、标签与路径…</span><kbd>Ctrl K</kbd></a>
        </div>
        <div class="map-column">
          <section class="knowledge-map" id="domains" aria-labelledby="map-title">
            <header><div><small>KNOWLEDGE / MAP</small><h2 id="map-title">知识地图</h2></div><p>8 个领域<br><strong>${model.totalDocuments}</strong> 篇文档</p></header>
            <div class="map-canvas" data-total="${model.totalDocuments}">
              <svg aria-hidden="true" viewBox="0 0 780 480" preserveAspectRatio="none"><path d="M390 240 C305 158 242 112 122 78 M390 240 C390 160 390 118 390 78 M390 240 C475 158 538 112 658 78 M390 240 C286 240 222 240 122 240 M390 240 C494 240 558 240 658 240 M390 240 C305 322 242 368 122 402 M390 240 C390 320 390 362 390 402 M390 240 C475 322 538 368 658 402"/></svg>
              ${nodes}
              <div class="map-center"><div><strong>${model.totalDocuments}</strong><span>篇知识文档</span></div></div>
            </div>
          </section>
        </div>
      </div>
    </section>
    <section class="home-support" id="recent">
      <div class="support-heading"><small>UPDATE / STREAM</small><h2>最近更新</h2><p>按 Obsidian 文档中的更新时间自动排列。</p></div>
      <ol class="recent-list">${recent}</ol>
      <div class="support-heading path-heading"><small>LEARNING / ROUTE</small><h2>当前学习路径</h2><p>从导航、方法、评测走向可以验证的项目证据。</p></div>
      <ol class="learning-path">${pathItems}</ol>
    </section>
  </main>`;
  return renderLocalShell({ title: '个人 AI 产品知识系统', description: `本地只读知识站，共 ${model.totalDocuments} 篇文档`, body, active: 'home', pageClass: 'knowledge-home' });
}

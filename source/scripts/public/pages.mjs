import { escape, renderPublicShell } from './shell.mjs';

export function renderAboutPage(content) {
  const { profile, projects, articles } = content;
  const body = `<main id="main" class="public-inner"><header class="inner-hero"><small>ABOUT / PROFILE</small><h1>关于我</h1><p>${escape(profile.intro)}</p></header><section class="inner-section profile-story"><div><small>BACKGROUND</small><h2>从视觉、协作与项目推进，<br>走向 AI 产品。</h2></div><div>${profile.about.map((paragraph) => `<p>${escape(paragraph)}</p>`).join('')}</div></section><section class="inner-section"><div><small>EXPERIENCE</small><h2>经验信号</h2></div><ol class="signal-list">${profile.experience.map((item, index) => `<li><span>0${index + 1}</span><strong>${escape(item)}</strong></li>`).join('')}</ol></section><section class="inner-section"><div><small>METHOD</small><h2>工作方式</h2><p>${escape(profile.methodIntro)}</p></div><div class="inner-principles">${profile.principles.map((item) => `<article><span>${escape(item.number)}</span><h3>${escape(item.title)}</h3><p>${escape(item.description)}</p></article>`).join('')}</div></section></main>`;
  return renderPublicShell({ title: '关于我｜蒋嘉敏', description: profile.intro, body, navigation: { projects: projects.length > 0, articles: articles.length > 0, active: 'about' }, pageClass: 'public-inner-view' });
}

export function renderNowPage(content) {
  const { now, projects, articles } = content;
  const body = `<main id="main" class="public-inner"><header class="inner-hero now-inner"><small>NOW / ${escape(now.updatedAt)}</small><h1>${escape(now.title)}</h1><p>当前学习与实践动态，以结构化内容持续更新。</p></header><ol class="now-page-list">${now.items.map((item, index) => `<li><span>${String(index + 1).padStart(2, '0')}</span><p>${escape(item)}</p><b>ACTIVE</b></li>`).join('')}</ol></main>`;
  return renderPublicShell({ title: `${now.title}｜蒋嘉敏`, description: now.items.join('；'), body, navigation: { projects: projects.length > 0, articles: articles.length > 0, active: 'now' }, pageClass: 'public-inner-view' });
}

export function renderPublicList({ entries, kind, content }) {
  const label = kind === 'projects' ? '产品集' : '文章与研究';
  const eyebrow = kind === 'projects' ? 'PROJECTS / APPROVED' : 'WRITING / APPROVED';
  const items = entries.map((entry, index) => kind === 'projects'
    ? `<li class="product-list-card"><span>0${index + 1}</span><article><small>${escape(entry.updatedAt || '')}</small><h2><a href="/projects/${encodeURIComponent(entry.slug || entry.title)}/">${escape(entry.title)}</a></h2><p>${escape(entry.summary)}</p><dl><div><dt>目标用户</dt><dd>${escape(entry.targetUsers)}</dd></div><div><dt>解决的问题</dt><dd>${escape(entry.problem)}</dd></div><div><dt>核心能力</dt><dd>${(entry.capabilities || []).map(escape).join(' · ')}</dd></div><div><dt>当前成熟度</dt><dd>${escape(entry.maturity)}</dd></div></dl><div class="product-actions"><a href="${escape(entry.demoUrl)}" target="_blank" rel="noreferrer">公开演示</a><a href="${escape(entry.repositoryUrl)}" target="_blank" rel="noreferrer">GitHub 仓库</a></div></article></li>`
    : `<li><a href="/${kind}/${encodeURIComponent(entry.slug || entry.title)}/"><span>0${index + 1}</span><div><small>${escape(entry.updatedAt || '')}</small><h2>${escape(entry.title)}</h2><p>${escape(entry.summary)}</p><ul>${(entry.tags || []).map((tag) => `<li>${escape(tag)}</li>`).join('')}</ul></div></a></li>`).join('') || `<li class="public-empty"><span>[ 0 ]</span><p>当前没有通过公开闸门的${label}条目。</p></li>`;
  const body = `<main id="main" class="public-inner"><header class="inner-hero"><small>${eyebrow}</small><h1>${label}</h1><p>这里只展示明确公开、非草稿且已脱敏的结构化内容。</p></header><ol class="public-list">${items}</ol></main>`;
  return renderPublicShell({ title: `${label}｜蒋嘉敏`, description: `已批准公开的${label}`, body, navigation: { projects: content.projects.length > 0, articles: content.articles.length > 0, active: kind }, pageClass: 'public-inner-view' });
}

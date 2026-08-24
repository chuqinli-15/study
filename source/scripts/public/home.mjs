import { escape, renderPublicShell } from './shell.mjs';

const entryHref = (kind, entry) => `/${kind}/${encodeURIComponent(entry.slug || entry.title)}/`;

function entryCards(entries, kind) {
  return entries.map((entry, index) => `<a class="public-card" href="${entryHref(kind, entry)}" data-reveal><div class="card-visual">${entry.cover ? `<img src="/${escape(entry.cover)}" alt="" loading="lazy">` : `<span>0${index + 1}</span><i></i><i></i>`}</div><div class="card-copy"><small>${kind === 'projects' ? 'PROJECT' : 'WRITING'} / ${escape(entry.updatedAt || '')}</small><h3>${escape(entry.title)}</h3><p>${escape(entry.summary)}</p><ul>${(entry.tags || []).map((tag) => `<li>${escape(tag)}</li>`).join('')}</ul></div></a>`).join('');
}

export function renderPublicHome({ profile, now, projects, articles }) {
  const projectSection = projects.length ? `<section class="public-section catalog-section" id="work"><div class="section-heading"><small>03 / SELECTED WORK</small><h2>把方法放进<br>真实项目。</h2><a href="/projects/">查看全部作品</a></div><div class="public-card-grid">${entryCards(projects, 'projects')}</div></section>` : '';
  const articleSection = articles.length ? `<section class="public-section catalog-section" id="writing"><div class="section-heading"><small>04 / WRITING</small><h2>持续公开<br>可以复核的思考。</h2><a href="/articles/">查看全部文章</a></div><div class="public-card-grid">${entryCards(articles, 'articles')}</div></section>` : '';
  const methodIndex = 3 + Number(Boolean(projects.length)) + Number(Boolean(articles.length));
  const body = `<main id="main">
    <section class="public-hero"><i class="hero-edge" aria-hidden="true"></i><div class="public-hero__copy" data-reveal><small>${escape(profile.siteLabel)}</small><h1><span class="title-line">把<span>真实问题，</span></span><span class="title-line">做成能落地、</span><span class="title-line title-outline">可验收的 AI 产品。</span></h1><p>${escape(profile.intro)}</p><div class="hero-actions"><a href="/about/">了解我的工作方式</a><a href="/now/">查看当前重点</a></div></div><div class="product-system" aria-label="产品判断路径"><header><span>PRODUCT / SYSTEM</span><b>04 SIGNALS</b></header><svg aria-hidden="true" viewBox="0 0 520 500"><path d="M260 250 L120 110 M260 250 L400 145 M260 250 L120 390 M260 250 L400 405"/></svg><div class="system-center"><span>AI PM</span></div>${profile.principles.map((item, index) => `<div class="system-node node-${index + 1}"><b>${escape(item.number)}</b><span>${escape(item.title)}</span></div>`).join('')}</div></section>
    <section class="public-section about-section" id="about"><div class="section-heading"><small>01 / ABOUT</small><h2>经验的交叉点，<br>也是产品的起点。</h2><a href="/about/">完整了解我</a></div><div class="about-layout"><ul>${profile.experience.map((item, index) => `<li><span>0${index + 1}</span>${escape(item)}</li>`).join('')}</ul><div>${profile.about.slice(0, 2).map((paragraph) => `<p>${escape(paragraph)}</p>`).join('')}</div></div></section>
    <section class="public-section now-section" id="now"><div class="section-heading"><small>02 / NOW</small><h2>${escape(now.title)}</h2><a href="/now/">打开 Now 页面</a></div><ol>${now.items.map((item, index) => `<li data-reveal><span>0${index + 1}</span><p>${escape(item)}</p><b>ACTIVE</b></li>`).join('')}</ol></section>
    ${projectSection}${articleSection}
    <section class="public-section method-section" id="method"><div class="section-heading"><small>${String(methodIndex).padStart(2, '0')} / METHOD</small><h2>从可验证的<br>问题开始。</h2><p>${escape(profile.methodIntro)}</p></div><div class="principle-grid">${profile.principles.map((item) => `<article data-reveal><span>${escape(item.number)}</span><h3>${escape(item.title)}</h3><p>${escape(item.description)}</p></article>`).join('')}</div></section>
    <section class="contact-section" id="contact"><small>CONTACT / NEXT STEP</small><h2>如果你也关心真实问题、<br><span>落地流程与验收结果，</span><br>欢迎继续交流。</h2><p>本页不公开个人联系方式，请通过你收到此页面的渠道联系。</p><a href="#main">回到顶部 ↑</a></section>
  </main><footer class="public-footer"><span>AI PRODUCT LEARNING LOG</span><b>BUILD / LEARN / VERIFY</b><span>UPDATED ${escape(profile.updatedAt)}</span></footer>`;
  return renderPublicShell({ title: '蒋嘉敏｜AI 产品经理', description: profile.intro, body, navigation: { projects: projects.length > 0, articles: articles.length > 0 }, pageClass: 'public-home' });
}

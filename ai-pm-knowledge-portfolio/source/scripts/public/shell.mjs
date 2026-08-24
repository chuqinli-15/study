export const escape = (value = '') => String(value)
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#39;');

export function renderPublicNav({ projects = false, articles = false, active = '' } = {}) {
  const link = (href, label, name) => `<a${active === name ? ' aria-current="page"' : ''} href="${href}">${label}</a>`;
  return `<header class="public-nav"><a class="public-brand" href="/"><span>JIAMIN</span> / AI PM</a><button type="button" data-menu-toggle aria-expanded="false" aria-controls="public-menu">菜单</button><nav id="public-menu" data-menu>${link('/about/', '关于', 'about')}${projects ? link('/projects/', '作品', 'projects') : ''}${articles ? link('/articles/', '文章', 'articles') : ''}${link('/now/', 'Now', 'now')}<a href="/#contact">联系</a></nav></header>`;
}

export function renderPublicShell({ title, description, body, navigation = {}, pageClass = '' }) {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${escape(description)}"><meta name="theme-color" content="#080b11"><title>${escape(title)}</title><link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' fill='%23080b11'/%3E%3Cpath d='M12 12h17v17H12zm23 0h17v17H35zM12 35h17v17H12zm23 0h17v17H35z' fill='%233168ff'/%3E%3C/svg%3E"><link rel="stylesheet" href="/assets/public.css"><script type="module" src="/assets/public.js"></script></head><body class="${escape(pageClass)}"><a class="skip-link" href="#main">跳到主要内容</a>${renderPublicNav(navigation)}${body}</body></html>`;
}

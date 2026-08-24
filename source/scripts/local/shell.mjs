export const escape = (value = '') => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#39;');

export function renderLocalHeader(active = '') {
  const link = (href, label, name) => `<a${active === name ? ' aria-current="page"' : ''} href="${href}">${label}</a>`;
  return `<header class="local-nav">
    <a class="local-brand" href="/"><span>JIAMIN</span> / KNOWLEDGE</a>
    <button class="nav-toggle" type="button" data-menu-toggle aria-expanded="false" aria-controls="local-menu">菜单</button>
    <nav id="local-menu" data-menu aria-label="知识站导航">
      ${link('/', '总览', 'home')}${link('/#domains', '知识域', 'domains')}${link('/#recent', '最近更新', 'recent')}${link('/tags/', '标签', 'tags')}${link('/search/', '搜索', 'search')}
    </nav>
  </header>`;
}

export function renderLocalShell({ title, description = '个人 AI 产品知识系统', body, active = '', pageClass = '' }) {
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="description" content="${escape(description)}">
  <meta name="theme-color" content="#070b12">
  <title>${escape(title)}</title>
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' fill='%23070b12'/%3E%3Cpath d='M13 13h15v15H13zm23 0h15v15H36zM13 36h15v15H13zm23 0h15v15H36z' fill='%23316cff'/%3E%3C/svg%3E">
  <link rel="stylesheet" href="/assets/local.css">
  <script type="module" src="/assets/local.js"></script>
</head>
<body class="${escape(pageClass)}">
  <a class="skip-link" href="#main">跳到正文</a>
  ${renderLocalHeader(active)}
  ${body}
</body>
</html>`;
}

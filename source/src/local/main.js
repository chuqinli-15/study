const menuButton = document.querySelector('[data-menu-toggle]');
const menu = document.querySelector('[data-menu]');

function setMenu(open) {
  menuButton?.setAttribute('aria-expanded', String(open));
  menu?.classList.toggle('is-open', open);
}

menuButton?.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true'));
menu?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setMenu(false)));

const drawers = [
  { button: document.querySelector('[data-tree-toggle]'), panel: document.querySelector('.doc-tree') },
  { button: document.querySelector('[data-toc-toggle]'), panel: document.querySelector('.doc-toc') },
];

function setDrawer(target, open) {
  for (const drawer of drawers) {
    const active = drawer === target && open;
    drawer.panel?.classList.toggle('is-open', active);
    drawer.button?.setAttribute('aria-expanded', String(active));
  }
}

drawers.forEach((drawer) => drawer.button?.addEventListener('click', () => setDrawer(drawer, !drawer.panel?.classList.contains('is-open'))));
drawers.forEach((drawer) => drawer.panel?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setDrawer(drawer, false))));

document.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === 'k') {
    const search = document.querySelector('[data-search-input]');
    if (search) { event.preventDefault(); search.focus(); }
    else { event.preventDefault(); location.href = '/search/'; }
  }
  if (event.key === 'Escape') {
    setMenu(false);
    drawers.forEach((drawer) => setDrawer(drawer, false));
  }
});

const tocLinks = [...document.querySelectorAll('.doc-toc a[href^="#"]')];
if (tocLinks.length && 'IntersectionObserver' in window) {
  const byId = new Map(tocLinks.map((link) => [decodeURIComponent(link.hash.slice(1)), link]));
  const observer = new IntersectionObserver((entries) => {
    const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
    if (!visible) return;
    tocLinks.forEach((link) => link.removeAttribute('aria-current'));
    byId.get(visible.target.id)?.setAttribute('aria-current', 'true');
  }, { rootMargin: '-15% 0px -72% 0px', threshold: [0, 1] });
  byId.forEach((_link, id) => { const heading = document.getElementById(id); if (heading) observer.observe(heading); });
}

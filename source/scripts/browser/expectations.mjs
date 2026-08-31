const viewports = [
  { width: 1440, height: 1000 },
  { width: 1024, height: 900 },
  { width: 390, height: 844 },
];

export function getBrowserCases(target, documentRoute = '') {
  if (target === 'public') return [
    ...viewports.map((viewport) => ({ target: 'public', kind: 'home', route: '/', checkAlignment: false, checkTitleLines: true, ...viewport })),
    ...viewports.map((viewport) => ({ target: 'public', kind: 'projects', route: '/projects/', checkAlignment: false, checkTitleLines: false, ...viewport })),
    ...viewports.map((viewport) => ({ target: 'public', kind: 'about', route: '/about/', checkAlignment: false, checkTitleLines: false, ...viewport })),
    ...viewports.map((viewport) => ({ target: 'public', kind: 'now', route: '/now/', checkAlignment: false, checkTitleLines: false, ...viewport })),
  ];
  if (target !== 'local') throw new Error(`未知浏览器验收目标: ${target}`);
  return [
    ...viewports.map((viewport) => ({ target: 'local', kind: 'home', route: '/', checkAlignment: viewport.width === 1440, checkTitleLines: true, ...viewport })),
    ...viewports.map((viewport) => ({ target: 'local', kind: 'document', route: documentRoute, checkAlignment: false, checkTitleLines: false, ...viewport })),
  ];
}

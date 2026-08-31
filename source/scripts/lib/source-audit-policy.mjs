const generatedSegments = new Set(['.build', '.cache', 'node_modules', 'dist', 'dist-local', 'dist-public']);

export function classifyAuditPath(value) {
  const relativePath = String(value || '').replaceAll('\\', '/').replace(/^\/+/, '');
  const segments = relativePath.split('/');
  if (segments[0] === '.obsidian') return 'obsidian-state';
  if (segments.includes('.git')) return 'nested-git';
  if (segments.some((segment) => generatedSegments.has(segment))) return 'excluded-generated';
  return 'other';
}

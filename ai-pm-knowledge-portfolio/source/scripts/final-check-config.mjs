export function getFinalChecks() {
  const npmCheck = (label, args) => process.platform === 'win32'
    ? { label, command: process.env.ComSpec || 'cmd.exe', args: ['/d', '/s', '/c', 'npm', ...args] }
    : { label, command: 'npm', args };
  return [
    npmCheck('npm test', ['test']),
    npmCheck('npm run build', ['run', 'build']),
    npmCheck('npm run verify:public', ['run', 'verify:public']),
    npmCheck('npm run verify:local', ['run', 'verify:local']),
    { label: 'node --check src/public/main.js', command: process.execPath, args: ['--check', 'src/public/main.js'] },
    { label: 'node --check src/local/main.js', command: process.execPath, args: ['--check', 'src/local/main.js'] },
    { label: 'node --check src/local/search.js', command: process.execPath, args: ['--check', 'src/local/search.js'] },
    { label: 'node scripts/check-open-entry.mjs', command: process.execPath, args: ['scripts/check-open-entry.mjs'] },
    { label: 'node scripts/privacy-redgreen.mjs', command: process.execPath, args: ['scripts/privacy-redgreen.mjs'] },
    { label: 'node scripts/browser-check.mjs --target local', command: process.execPath, args: ['scripts/browser-check.mjs', '--target', 'local'] },
    { label: 'node scripts/browser-check.mjs --target public', command: process.execPath, args: ['scripts/browser-check.mjs', '--target', 'public'] },
    npmCheck('npm run prepublish', ['run', 'prepublish']),
    { label: 'node scripts/audit-source.mjs --final', command: process.execPath, args: ['scripts/audit-source.mjs', '--final'] },
    { label: 'node scripts/compare-source-hashes.mjs', command: process.execPath, args: ['scripts/compare-source-hashes.mjs'] },
  ];
}

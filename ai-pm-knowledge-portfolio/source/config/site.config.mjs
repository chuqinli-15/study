import path from 'node:path';

export const projectRoot = path.resolve(import.meta.dirname, '..');
export const vaultRoot = path.resolve(process.env.AI_LEARNING_VAULT || path.join(projectRoot, 'vault'));

export const outputs = Object.freeze({
  public: path.join(projectRoot, 'dist-public'),
  local: path.join(projectRoot, 'dist-local'),
  build: path.join(projectRoot, '.build'),
  reports: path.join(projectRoot, 'artifacts'),
});

export const domainDefinitions = Object.freeze([
  { name: '00-主页与导航', label: '主页与导航', visible: false, baseline: 2 },
  { name: '10-AI产品经理学习', label: 'AI 产品学习', visible: true, baseline: 20 },
  { name: '20-产品项目与作品集', label: '项目与作品', visible: true, baseline: 14 },
  { name: '30-AI行业研究', label: '行业研究', visible: true, baseline: 6 },
  { name: '40-职业发展', label: '职业发展', visible: true, baseline: 2 },
  { name: '50-公开主页', label: '公开表达', visible: true, baseline: 7 },
  { name: '60-AI第二大脑', label: 'AI 第二大脑', visible: true, baseline: 70 },
  { name: '80-工具与通识', label: '工具与通识', visible: true, baseline: 7 },
  { name: 'AI产品经理课程', label: '课程资料', visible: true, baseline: 172 },
]);

export const knowledgeDomains = Object.freeze(domainDefinitions.map((domain) => domain.name));
export const excludedSegments = new Set([
  '.agents', '.claude', '.claudian', '.git', '.obsidian', '.system',
  '.build', '.cache', 'node_modules', 'dist', 'dist-local', 'dist-public',
]);

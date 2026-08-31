import path from 'node:path';

export const projectRoot = path.resolve(import.meta.dirname, '..');
export const vaultRoot = path.resolve(process.env.AI_LEARNING_VAULT || 'E:/20260713_OPC/AI学习');

export const outputs = Object.freeze({
  public: path.join(projectRoot, 'dist-public'),
  local: path.join(projectRoot, 'dist-local'),
  build: path.join(projectRoot, '.build'),
  reports: path.join(projectRoot, 'artifacts'),
});

export const domainDefinitions = Object.freeze([
  { name: '00-工作台与导航', label: '工作台与导航', visible: true, layer: 'workspace' },
  { name: '10-AI产品经理知识', label: 'AI 产品经理知识', visible: true, layer: 'knowledge' },
  { name: '20-项目实践与证据', label: '项目实践与证据', visible: true, layer: 'evidence' },
  { name: '30-行业与商业', label: '行业与商业', visible: true, layer: 'business' },
  { name: '40-职业与表达', label: '职业与表达', visible: true, layer: 'career' },
  { name: '50-公开候选内容', label: '公开候选内容', visible: true, layer: 'candidate' },
  { name: '60-工具与技能实践', label: '工具与技能实践', visible: true, layer: 'practice' },
  { name: '99-系统与归档', label: '系统与归档', visible: true, layer: 'system' },
  { name: 'AI产品经理课程', label: '课程来源', visible: true, layer: 'source' },
]);

export const knowledgeDomains = Object.freeze(domainDefinitions.map((domain) => domain.name));
export const excludedSegments = new Set([
  '.agents', '.claude', '.claudian', '.git', '.obsidian', '.system',
  '.build', '.cache', 'node_modules', 'dist', 'dist-local', 'dist-public',
]);

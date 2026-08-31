import path from 'node:path';

export const lifecycleStages = Object.freeze([
  Object.freeze({ key: 'discover', label: '发现机会' }),
  Object.freeze({ key: 'define', label: '定义产品' }),
  Object.freeze({ key: 'ai-solution', label: '设计 AI 方案' }),
  Object.freeze({ key: 'prototype', label: '原型与构建' }),
  Object.freeze({ key: 'validate', label: '验证与交付' }),
  Object.freeze({ key: 'iterate', label: '运营与迭代' }),
]);

export const knowledgeRoles = Object.freeze(['core', 'supporting', 'source']);
export const projectMaturities = Object.freeze(['concept', 'design', 'prototype', 'validated']);
export const publicationVisibilities = Object.freeze(['private', 'public']);
export const publishStatuses = Object.freeze(['candidate', 'approved']);

const lifecycleStageKeys = new Set(lifecycleStages.map((stage) => stage.key));
const knowledgeRoleKeys = new Set(knowledgeRoles);
const projectMaturityKeys = new Set(projectMaturities);
const publicationVisibilityKeys = new Set(publicationVisibilities);
const publishStatusKeys = new Set(publishStatuses);

function frontmatterValue(frontmatter, field) {
  const value = frontmatter?.[field];
  return value === undefined || value === null ? '' : String(value);
}

function warning(field, value) {
  const suffix = field.replaceAll('_', '-');
  return { code: `${value ? 'invalid' : 'missing'}-${suffix}`, field, value };
}

function isProjectHomePath(relativePath) {
  const normalizedPath = path.posix.normalize(String(relativePath || '').replaceAll('\\', '/'));
  return normalizedPath.startsWith('20-项目实践与证据/') && path.posix.basename(normalizedPath) === '项目首页.md';
}

export function isProjectHome({ relativePath, frontmatter = {} }) {
  return isProjectHomePath(relativePath)
    && frontmatter?.type === 'project'
    && projectMaturityKeys.has(frontmatter?.maturity);
}

export function classifyDocument({ relativePath, frontmatter = {} }) {
  const normalizedPath = String(relativePath || '').replaceAll('\\', '/');
  const type = frontmatterValue(frontmatter, 'type');
  const roleValue = frontmatterValue(frontmatter, 'knowledge_role');
  const stageValue = frontmatterValue(frontmatter, 'lifecycle_stage');
  const maturityValue = frontmatterValue(frontmatter, 'maturity');
  const visibilityValue = frontmatterValue(frontmatter, 'visibility');
  const publishStatusValue = frontmatterValue(frontmatter, 'publish_status');
  const warnings = [];
  const isKnowledge = type === 'knowledge';
  const isProject = type === 'project';
  const knowledgeRole = isKnowledge && knowledgeRoleKeys.has(roleValue) ? roleValue : '';
  const lifecycleStage = isKnowledge && lifecycleStageKeys.has(stageValue) ? stageValue : '';
  const projectHome = isProjectHome({ relativePath: normalizedPath, frontmatter });
  const projectHomePath = isProject && isProjectHomePath(normalizedPath);
  const visibility = publicationVisibilityKeys.has(visibilityValue) ? visibilityValue : '';
  const publishStatus = publishStatusKeys.has(publishStatusValue) ? publishStatusValue : '';

  if (isKnowledge) {
    if (!roleValue) warnings.push(warning('knowledge_role', roleValue));
    else if (!knowledgeRole) warnings.push(warning('knowledge_role', roleValue));
    if (!stageValue && knowledgeRole !== 'source') warnings.push(warning('lifecycle_stage', stageValue));
    else if (stageValue && !lifecycleStage) warnings.push(warning('lifecycle_stage', stageValue));
  }
  if (isProject && roleValue) warnings.push({ code: 'unexpected-knowledge-role', field: 'knowledge_role', value: roleValue });
  if (isProject && stageValue) warnings.push({ code: 'unexpected-lifecycle-stage', field: 'lifecycle_stage', value: stageValue });
  if (projectHomePath && !projectMaturityKeys.has(maturityValue)) warnings.push(warning('maturity', maturityValue));
  if (visibilityValue && !visibility) warnings.push(warning('visibility', visibilityValue));
  if (publishStatusValue && !publishStatus) warnings.push(warning('publish_status', publishStatusValue));

  const isCourseSource = normalizedPath.startsWith('AI产品经理课程/');
  const isCore = normalizedPath.startsWith('10-AI产品经理知识/')
    && isKnowledge && knowledgeRole === 'core' && Boolean(lifecycleStage);
  const isSupporting = isKnowledge && knowledgeRole === 'supporting' && Boolean(lifecycleStage);
  const kind = isCourseSource || (isKnowledge && knowledgeRole === 'source')
    ? 'source-library'
    : isCore
      ? 'lifecycle-core'
      : isSupporting
        ? 'lifecycle-supporting'
        : projectHome
          ? 'project-home'
          : 'library';

  return {
    kind,
    libraryKind: kind,
    type,
    knowledgeRole,
    lifecycleStage,
    maturity: projectHome ? maturityValue : '',
    visibility,
    publishStatus,
    isPublicationCandidate: visibility === 'public' && publishStatus === 'candidate',
    classificationWarnings: warnings,
  };
}

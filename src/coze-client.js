const API_URL = 'https://api.coze.cn/v1/workflow/run';
const EMPTY_MESSAGE = '本次任务已经结束，但没有得到可展示的内容，请检查工作流输出后重试。';

export class WorkflowError extends Error {
  constructor(category, message, status = 500) {
    super(message);
    this.name = 'WorkflowError';
    this.category = category;
    this.status = status;
  }
}

function tryJson(value) {
  if (typeof value !== 'string') return value;
  try { return JSON.parse(value); } catch { return value; }
}

function pick(obj, keys) {
  for (const key of keys) {
    const value = obj?.[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

function list(value) {
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value === 'string' && value.trim()) return value.split(/\n|；|;/).map(x => x.replace(/^[-*]\s*/, '').trim()).filter(Boolean);
  return [];
}

export function normalizeWorkflowData(raw) {
  const first = tryJson(raw);
  const data = tryJson(first?.data ?? first);
  const output = typeof data === 'string' ? data.trim() : pick(data, ['content', 'output', 'answer', 'result', 'markdown', 'document']);
  const signal = String(data?.status || data?.type || data?.result_type || '').toLowerCase();
  const question = pick(data, ['question', 'follow_up', 'clarification', 'need_input']);
  const risk = pick(data, ['risk', 'risk_notice', 'warning']);
  const evidenceSource = data?.evidence || data?.evidence_and_assumptions || {};
  const evidence = {
    confirmedFacts: list(evidenceSource.confirmed_facts ?? data?.confirmed_facts),
    sources: list(evidenceSource.sources ?? evidenceSource.support ?? data?.sources),
    recommendations: list(evidenceSource.recommendations ?? data?.recommendations),
    assumptions: list(evidenceSource.assumptions ?? data?.assumptions),
    risks: list(evidenceSource.risks ?? data?.risks)
  };
  if (question || /need|clarif|question|follow/.test(signal)) {
    return { kind: 'needs-input', question: question || output || '还需要你补充一些信息后才能继续。', content: output, evidence };
  }
  if (risk || /risk|warning|high/.test(signal)) {
    return { kind: 'risk', warning: risk || '工作流返回了需要人工确认的风险内容。', content: output || risk, evidence };
  }
  if (/insufficient|lack|资料不足/.test(signal)) {
    return { kind: 'insufficient-data', content: output || '现有资料不足，建议补充关键业务背景后重试。', evidence };
  }
  if (!output) return { kind: 'empty-result', message: EMPTY_MESSAGE, evidence };
  return { kind: 'completed', content: output, evidence };
}

export function createCozeClient({ workflowId = process.env.COZE_WORKFLOW_ID, pat = process.env.COZE_PAT, fetchImpl = fetch, timeoutMs = 90000 } = {}) {
  const configured = () => Boolean(workflowId && pat);

  async function request(parameters, signal) {
    if (!configured()) throw new WorkflowError('not-configured', '连接信息不完整，请检查连接设置。', 503);
    const timeout = AbortSignal.timeout(timeoutMs);
    const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
    let response;
    try {
      response = await fetchImpl(API_URL, {
        method: 'POST',
        headers: { authorization: `Bearer ${pat}`, 'content-type': 'application/json' },
        body: JSON.stringify({ workflow_id: workflowId, parameters }),
        signal: combined
      });
    } catch (error) {
      if (error?.name === 'AbortError' && signal?.aborted) throw new WorkflowError('cancelled', '任务已取消。', 499);
      if (error?.name === 'TimeoutError' || timeout.aborted) throw new WorkflowError('timeout', '等待时间过长，请稍后重新尝试。', 504);
      throw new WorkflowError('temporarily-unavailable', '暂时无法使用工作流，请稍后重试。', 503);
    }
    if (response.status === 401 || response.status === 403) throw new WorkflowError('unauthorized', '当前连接无权使用该工作流。', response.status);
    if (response.status === 404) throw new WorkflowError('workflow-not-found', '没有找到对应工作流，请检查工作流设置。', 404);
    if (!response.ok) throw new WorkflowError('temporarily-unavailable', '工作流暂时无法使用，请稍后重试。', 503);
    const payload = await response.json();
    if (payload?.code && payload.code !== 0) {
      const message = String(payload.msg || payload.message || '');
      if (/permission|auth|token|权限/i.test(message)) throw new WorkflowError('unauthorized', '当前连接无权使用该工作流。', 403);
      if (/not found|不存在/i.test(message)) throw new WorkflowError('workflow-not-found', '没有找到对应工作流，请检查工作流设置。', 404);
      throw new WorkflowError('temporarily-unavailable', '工作流暂时无法使用，请稍后重试。', 503);
    }
    return normalizeWorkflowData(payload);
  }

  return {
    configured,
    async checkConnection(signal) {
      if (!configured()) return { status: 'not-configured', label: '未配置' };
      const result = await request({ action: 'connection_check', input: '请仅返回连接检查结果，不生成业务交付物。' }, signal);
      return { status: 'connected', label: '已连接', responseKind: result.kind };
    },
    runWorkflow({ project, taskType, input, followUpContext = '', signal }) {
      return request({
        action: 'generate_deliverable',
        task_type: taskType,
        input,
        project_context: JSON.stringify(project),
        follow_up_context: followUpContext
      }, signal);
    }
  };
}

export { EMPTY_MESSAGE };

export const DEMO_NOTICE = '当前内容为演示数据，用于体验页面能力，并非工作流真实运行结果。';

export const DEMO_CONTENT = `# 零售 AI 客服 MVP 需求分析

> 本文档仅用于展示页面结构。所有业务判断均为演示性假设，不代表任何企业的真实情况。

## 1. 分析目标

围绕商品问答与订单状态查询两个已确认范围，形成首期需求边界、用户任务、业务流程和风险检查清单，为后续 AI 方案设计提供输入。

## 2. 用户与核心任务

| 用户角色 | 核心任务 | 当前信息状态 |
| --- | --- | --- |
| 线上消费者 | 获取商品信息、查询本人订单状态 | 角色已确认，具体咨询量待确认 |
| 客服坐席 | 接管 AI 无法处理或高风险会话 | 人工接管原则已确认，响应时间待确认 |
| 运营人员 | 维护知识资料、查看高频问题 | 角色已确认，维护流程待确认 |

## 3. 首期需求范围

### 3.1 商品问答

- 基于已授权的商品资料回答规格、使用方式和适用范围。
- 无依据时明确说明资料不足，不编造库存、效果或承诺。
- 涉及价格、活动和履约承诺时引用当前可用资料或转人工。

### 3.2 订单状态查询

- 查询前确认用户身份与订单访问权限。
- 返回订单与物流系统实际提供的状态，不推测到达时间。
- 订单变更、退款等动作不在首期自动执行范围内。

## 4. 关键流程

1. 用户提出问题，系统识别商品问答或订单查询意图。
2. 商品问答读取已授权知识资料；订单查询先完成身份和权限确认。
3. 有可靠资料时展示答案和依据；无资料、接口失败或风险较高时转人工。
4. 记录未解决问题，供运营补充资料和优化流程。

## 5. 非功能与安全要求

- 未经授权不得展示订单、地址或联系方式。
- 不在日志和交付物中保存生产凭证。
- 对资料不足、接口失败和权限不足使用不同提示。
- 人工接管时保留必要上下文，减少用户重复描述。

## 6. 待确认事项

- 高峰期咨询量与响应目标。
- 商品知识资料的覆盖范围、更新频率和负责人。
- 人工客服可接管时间与排队规则。
- 订单系统可返回字段、接口稳定性和权限校验方式。

## 7. 建议的下一步

先补齐待确认事项，再进入 AI 方案设计，明确知识检索、意图识别、工具调用与人工接管的系统边界。`;

export const DEMO_EVIDENCE = {
  confirmedFacts: ['项目范围包括商品问答与订单状态查询。', '订单变更必须确认身份和权限，失败后转人工。'],
  sources: ['本演示仅引用预置的项目背景，没有使用真实企业资料。'],
  recommendations: ['先补齐高峰咨询量、知识覆盖和人工接管时间，再确定容量与服务目标。'],
  assumptions: ['用户可以通过现有账号或订单信息完成身份确认。', '商品和订单系统能够提供适合查询的数据接口。'],
  risks: ['不得将演示内容当作真实业务结论。', '订单与个人信息展示前需要人工确认权限规则。']
};

export function demoState(now = new Date().toISOString()) {
  const projectId = 'demo-retail-ai';
  const versionId = 'demo-requirement-v1';
  return {
    schemaVersion: 1,
    currentProjectId: projectId,
    selectedTaskType: 'requirement',
    projects: [{
      id: projectId, name: '零售 AI 客服 MVP', business: '零售电商售前、订单与售后服务', users: '线上消费者、客服坐席、运营人员', stage: '需求分析', scope: '商品问答与订单状态查询', constraints: '订单变更必须确认身份和权限，处理失败后转人工', questions: '高峰期咨询量、知识资料覆盖情况、人工接管时间', createdAt: now, updatedAt: now,
      drafts: { requirement: '' },
      tasks: [{ id: 'demo-task', type: 'requirement', title: '需求分析演示', input: '预置演示任务', status: '演示', createdAt: now, versionId }],
      versions: [{ id: versionId, type: 'requirement', title: '需求分析 v1', input: '预置演示任务', content: DEMO_CONTENT, evidence: DEMO_EVIDENCE, status: '演示内容', isDemo: true, createdAt: now, savedAt: now }]
    }]
  };
}

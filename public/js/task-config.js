export const TASKS = {
  auto: { label: '智能识别', short: '让工作流判断最合适的交付物', title: '描述你现在要解决的问题', placeholder: '例如：我们准备上线 AI 客服，但还不确定应该先梳理需求、设计方案还是写 PRD……' },
  requirement: { label: '需求分析', short: '澄清问题、用户与业务边界', title: '梳理业务需求', placeholder: '请描述业务现状、目标用户、主要问题、期望结果和已知约束……' },
  solution: { label: 'AI 方案设计', short: '设计可落地的 AI 能力与边界', title: '设计 AI 产品方案', placeholder: '请描述希望 AI 解决的问题、可用资料、人工协作方式和安全边界……' },
  prd: { label: 'PRD 草稿', short: '形成可评审的产品需求文档', title: '起草产品需求文档', placeholder: '请描述功能目标、核心流程、角色权限、异常场景与验收要求……' },
  competitor: { label: '竞品分析', short: '比较产品定位、能力与机会', title: '开展竞品分析', placeholder: '请列出关注的产品或市场范围，以及希望比较的业务问题……' }
};

export const EXAMPLES = [
  { type: 'requirement', title: '售后流程需求分析', text: '请分析零售电商售后服务流程。重点梳理消费者发起退款、退货、换货时的核心诉求，识别客服、仓储和订单系统之间的信息断点，区分已确认事实、待验证假设与需要人工确认的高风险操作。' },
  { type: 'solution', title: 'AI 客服 MVP 方案', text: '请设计一个零售 AI 客服 MVP 方案，首期覆盖商品问答与订单状态查询。说明用户流程、AI 与人工客服的分工、知识资料要求、身份和权限边界、失败转人工机制，以及上线前必须验证的风险。' },
  { type: 'prd', title: '订单查询 PRD', text: '请为 AI 客服中的订单查询能力起草 PRD。目标用户是线上消费者和客服坐席，需要覆盖身份确认、订单列表、物流状态、异常订单、无权限访问、接口失败与转人工，并给出清晰的验收条件。' },
  { type: 'competitor', title: 'AI 客服竞品分析', text: '请对面向零售电商的 AI 客服产品进行竞品分析。比较目标客户、主要场景、知识接入、订单系统集成、人工接管、证据呈现和风险控制。没有公开依据的信息请标为待验证，不要推测准确率或效率提升。' }
];

export const NEXT_TASK = { auto: 'requirement', requirement: 'solution', solution: 'prd', prd: 'competitor', competitor: 'requirement' };

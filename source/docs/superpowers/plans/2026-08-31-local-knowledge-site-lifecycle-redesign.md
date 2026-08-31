# 本地 AI 产品知识站生命周期改造 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将本地只读知识站从“按旧课程目录展示的文档集合”改造成以 AI 产品工作闭环为主轴、以项目证据为验证出口、以完整 Vault 为可追溯底座的个人学习与实践系统。

**Architecture:** Vault 仍是唯一内容源，生成器只读扫描 9 个稳定根目录，解析 frontmatter 后建立三个并列视图：生命周期主地图（仅 `type: knowledge` + `knowledge_role: core`）、项目与证据视图（仅真实 `type: project` 项目首页）和完整资料库视图（全部可扫描 Markdown，课程与归档只作为来源层）。静态页面从扩展后的 knowledge model 生成；本地搜索读取同一模型的静态索引。公开站内容、渲染器、发布流程和 GitHub Pages 均不在本计划内。

**Tech Stack:** Node.js 24+、ESM、node:test、gray-matter、markdown-it、sanitize-html、现有静态生成器、agent-browser（只读页面验证）。

---

## 0. 已确认边界与验收口径

- 只改造 `E:\20260713_OPC\AI个人主页` 中的**本地知识站**；本计划阶段不改代码、不重建 `dist-local`、不启动服务、不发布。
- 实施阶段不得修改 Vault 正文、目录、附件、`.obsidian` 运行态文件或课程内容；课程冻结由 Vault 外部的 198 文件哈希基线继续保障。
- 本地站可读取 private 内容，但必须保持只读：构建过程不得向 `E:\20260713_OPC\AI学习` 写入任何文件。
- 公开站 `src/public/`、`scripts/public/`、`content/`、`dist-public/`、公开发布脚本和 GitHub Pages 不在本计划的修改范围。不能以“顺便统一”为由修改它们。
- 当前网站目录不是 Git 仓库，因此实施记录以测试输出、构建报告与文件清单为准；不要编造或要求 Git commit。
- 验收使用动态数字。2026-08-31 的只读快照为 9 个稳定根、257 篇 Markdown（课程中 172 篇 Markdown）；这只是现场基线，不可写死为测试或页面文案。

### 目标信息架构

| 页面 / 入口 | 用户要回答的问题 | 数据来源 | 不应出现的内容 |
| --- | --- | --- | --- |
| 首页「工作闭环」 | 当前应在哪个产品阶段学习与行动？ | `10-AI产品经理知识` 的 `core` 页，按 `lifecycle_stage` 聚合 | 课程章节、空阶段、把阶段当线性流程的文案 |
| 首页「项目与证据」 | 哪些项目能证明什么，下一步缺什么？ | `20-项目实践与证据/**/项目首页.md`，读取 `maturity` 与项目正文中的证据表 | 非项目模板、候选公开案例替代私有事实源 |
| 首页「学习与维护」 | 本周如何把输入转成行动与复盘？ | `00-工作台与导航`、最近更新、`40`/`60` 中的有效内容 | 旧站“个人主页 / 产品集”跳转、历史双站状态面板 |
| 生命周期页 | 这个阶段有哪些关键判断、支持材料和项目应用？ | 同阶段 `core`、`supporting` 与相关项目链接 | `source` 课程原文直接成为权威结论 |
| 项目页 | 当前成熟度、已有证据、缺口、下一步是什么？ | 原项目首页全文及现有双链 | 未经验证内容被写成上线或有效果 |
| 资料库 / 搜索 | 某个概念、工具、课程来源或归档资料在哪里？ | 全部扫描 Markdown，含课程与系统归档 | 默认把资料库结果当作“已掌握”或“可交付” |

### 固定受控值

实施不得扩展、猜测或自动修复以下值；遇到未知值应在构建报告中列出并继续把该页保留在资料库，不挂入特殊聚合：

```js
export const lifecycleStages = [
  ['discover', '发现机会'],
  ['define', '定义产品'],
  ['ai-solution', '设计 AI 方案'],
  ['prototype', '原型与构建'],
  ['validate', '验证与交付'],
  ['iterate', '运营与迭代'],
];

export const knowledgeRoles = ['core', 'supporting', 'source'];
export const projectMaturities = ['concept', 'design', 'prototype', 'validated'];
export const publicationStates = ['candidate', 'approved'];
```

## 1. 现状与改造决策

### 已验证的现状

1. `config/site.config.mjs` 仍白名单旧根目录（例如 `10-AI产品经理学习`、`50-公开主页`），所以扫描新 Vault 时只找到名称未变的 `AI产品经理课程`。
2. `scripts/local/home.mjs`、`scripts/local/domain.mjs`、`scripts/verify-local.mjs` 和相关测试仍假定旧版 8 节点与 300 篇文档。
3. 旧首页的“当前学习路径”靠标题关键字匹配，旧导航包含公开个人主页与产品集链接，均不能反映新系统的“证据缺口 → 学习 → 项目应用 → 验收 → 复盘”闭环。
4. 新 Vault 已有可靠的结构信号：生命周期字段位于权威知识页，项目首页带 `type: project` 和 `maturity`，公开候选页均为 `visibility: public` + `publish_status: candidate`。

### 核心产品决策

1. **首页不再将根目录当作知识地图。** 根目录属于存储与维护结构；首页的主地图按 6 个产品生命周期阶段组织。
2. **课程继续纳入检索，但降为来源层。** `AI产品经理课程` 中的 Markdown 保留在完整资料库、搜索与文档页中；不计入生命周期 `core` 数量，也不占首页主地图节点。课程的价值是可追溯输入，精华只有经筛选并写入权威知识页后才进入主地图。
3. **项目页以证据缺口为中心，不展示虚假的“作品完成度”。** 只识别 `20-项目实践与证据` 内的项目首页；成熟度原样显示，并从既有“工作闭环证据”表显示每阶段已有证据、缺口与下一步。模板、归档和公开候选不作为项目卡片。
4. **资料库保留完整性，但不污染行动视图。** `99-系统与归档`、工具实践、职业表达、行业与商业、课程等仍可搜索和阅读；首页只把它们作为“资料库与维护”的入口与统计，不假装与生命周期核心知识同等重要。
5. **本地与公开严格分层。** 本地页可显示 `candidate`，但不得把它称为“可发布”；本计划不改变公开站筛选逻辑。以后做公开站时，必须独立实现 `visibility: public && publish_status: approved` 的闸门，而不是沿用旧的 `status !== draft` 条件。

## 2. 实施任务

### Task 1: 建立新 Vault 接口与只读回归基线

**Files:**

- Modify: `config/site.config.mjs`
- Modify: `scripts/knowledge/scan.mjs`
- Modify: `scripts/knowledge/validate.mjs`
- Modify: `scripts/lib/source-audit-policy.mjs`
- Modify: `tests/scan.test.mjs`
- Modify: `tests/knowledge-update.test.mjs`
- Modify: `tests/source-input-integrity.test.mjs`
- Create: `tests/fixtures/vault-v2/`（最小的新根目录 fixture）

- [ ] **Step 1: 写失败的扫描与动态基线测试。**

  在 `tests/scan.test.mjs` 使用 `vault-v2` fixture，断言扫描到下列 9 个根目录的 Markdown，且忽略 `.obsidian`、隐藏目录与符号链接：

  ```js
  const expectedRoots = [
    '00-工作台与导航', '10-AI产品经理知识', '20-项目实践与证据',
    '30-行业与商业', '40-职业与表达', '50-公开候选内容',
    '60-工具与技能实践', '99-系统与归档', 'AI产品经理课程',
  ];
  assert.deepEqual([...new Set(files.map(file => file.domain))], expectedRoots);
  ```

  在 `tests/knowledge-update.test.mjs` 删除所有 `300`、旧目录名和旧的 18 个排除源断言。替换为：根目录存在即可通过；在临时 fixture 中新增一篇笔记时，模型总数从基线动态加一；删除超过阈值仍阻断更新。不要以真实 Vault 的篇数作为断言。

- [ ] **Step 2: 运行测试，确认旧配置失败。**

  Run: `node --test tests/scan.test.mjs tests/knowledge-update.test.mjs tests/source-input-integrity.test.mjs`

  Expected: FAIL，失败原因包括旧根目录白名单、旧排除路径或 300 篇安全基线。

- [ ] **Step 3: 替换配置为稳定的 9 根接口。**

  在 `config/site.config.mjs` 定义以下顺序与标签；`visible` 仅表示资料库入口可见，不能决定生命周期主地图：

  ```js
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
  ```

  删除旧的 `baseline` 与旧 `excludedKnowledgeDirectories` 常量。`validateKnowledgeBaseline` 改为 `validateKnowledgeSource`：验证 9 根目录均存在且模型无根目录外文档；不要求固定篇数。保留“构建期间输入未变化”和“异常批量删除 > 5 阻断”的既有安全机制。

- [ ] **Step 4: 更新全树审计分类。**

  删除已不存在的 `20-产品项目与作品集/.../source` 特例；把 `Task11-待核验`、`.obsidian`、嵌套 `.git`、生成目录保留为审计噪声分类，不将其误计为知识输入。测试中使用新根 `20-项目实践与证据`。

- [ ] **Step 5: 运行本任务测试。**

  Run: `node --test tests/scan.test.mjs tests/knowledge-update.test.mjs tests/source-input-integrity.test.mjs`

  Expected: PASS；无测试依赖旧目录或 `300`。

- [ ] **Step 6: 在真实 Vault 做只读模型验证。**

  Run:

  ```powershell
  node --input-type=module -e "import { buildKnowledge } from './scripts/build-knowledge.mjs'; const m=await buildKnowledge('E:/20260713_OPC/AI学习'); console.log(JSON.stringify({documents:m.totalDocuments,issues:m.issues.length,domains:m.domains.map(({name,count})=>({name,count}))},null,2));"
  ```

  Expected: 9 个当前根目录均出现；总数和各根数量从实际扫描获得；命令不向 Vault 写入。

### Task 2: 解析并校验生命周期、知识角色与项目成熟度

**Files:**

- Modify: `scripts/knowledge/parse.mjs`
- Create: `scripts/knowledge/classify.mjs`
- Modify: `scripts/knowledge/model.mjs`
- Modify: `tests/model.test.mjs`
- Modify: `tests/build-knowledge.test.mjs`
- Create: `tests/classify.test.mjs`

- [ ] **Step 1: 添加失败的分类契约测试。**

  `tests/classify.test.mjs` 至少覆盖：

  ```js
  assert.deepEqual(classifyDocument({
    relativePath: '10-AI产品经理知识/01-发现机会/用户访谈.md',
    frontmatter: { type: 'knowledge', knowledge_role: 'core', lifecycle_stage: 'discover' },
  }), { kind: 'lifecycle-core', lifecycleStage: 'discover', knowledgeRole: 'core', maturity: '' });

  assert.equal(classifyDocument({
    relativePath: 'AI产品经理课程/01/课程笔记.md',
    frontmatter: { type: 'source' },
  }).kind, 'source-library');

  assert.equal(classifyDocument({
    relativePath: '20-项目实践与证据/项目 A/项目首页.md',
    frontmatter: { type: 'project', maturity: 'design' },
  }).kind, 'project-home');
  ```

  覆盖 unknown lifecycle、`type: knowledge` 缺 role/stage、项目缺 `maturity`、非项目页带 `maturity` 的情形。未知值不能崩溃或自动猜测，应返回 `classificationWarnings`。

- [ ] **Step 2: 运行测试，确认模块尚不存在。**

  Run: `node --test tests/classify.test.mjs tests/model.test.mjs`

  Expected: FAIL，提示 `classify.mjs` 或新模型字段缺失。

- [ ] **Step 3: 实现纯分类模块。**

  `scripts/knowledge/classify.mjs` 只读取 `{ relativePath, frontmatter }`，不读取文件系统、不改 frontmatter。导出 `lifecycleStages`、`classifyDocument`、`isProjectHome`。规则：

  ```js
  const inKnowledgeRoot = relativePath.startsWith('10-AI产品经理知识/');
  const isKnowledge = frontmatter.type === 'knowledge';
  const isCore = frontmatter.knowledge_role === 'core';
  const validStage = lifecycleStageNames.has(frontmatter.lifecycle_stage);
  // lifecycle-core 仅同时满足 inKnowledgeRoot && isKnowledge && isCore && validStage
  ```

  `project-home` 同时满足：路径位于 `20-项目实践与证据/`、`frontmatter.type === 'project'`、文件名为 `项目首页.md`、成熟度为允许值。其余文档保留在 `library` / `source-library` / `system-library` 等资料库类别中；类别只服务显示，不能隐藏原文。

- [ ] **Step 4: 扩展 knowledge model。**

  在 `createKnowledgeModel` 为每篇文档附加 `classification`，并新增：

  ```js
  lifecycle: lifecycleStages.map(({ key, label }) => ({
    key, label,
    core: documents.filter(doc => doc.classification.kind === 'lifecycle-core' && doc.classification.lifecycleStage === key),
    supporting: documents.filter(doc => doc.classification.knowledgeRole === 'supporting' && doc.classification.lifecycleStage === key),
  })),
  projects: documents.filter(doc => doc.classification.kind === 'project-home'),
  library: { countsByDomain, countsByKind, total: documents.length },
  classificationWarnings,
  ```

  `search` 记录增加 `type`、`knowledgeRole`、`lifecycleStage`、`maturity`、`libraryKind`，以支持无额外读取的前端筛选。不要从标题或目录名推断生命周期与成熟度。

- [ ] **Step 5: 在模型测试中断言产品含义。**

  确认课程 source 不在 `lifecycle[*].core`；supporting 不冒充 core；只有真实项目首页进入 `projects`；无效字段进入 warning 并仍在 `documents` 与 `search`。

- [ ] **Step 6: 运行测试。**

  Run: `node --test tests/classify.test.mjs tests/model.test.mjs tests/build-knowledge.test.mjs tests/links.test.mjs`

  Expected: PASS。

### Task 3: 设计可测试的项目证据摘要，不伪造结构化事实

**Files:**

- Create: `scripts/knowledge/project-evidence.mjs`
- Modify: `scripts/knowledge/model.mjs`
- Create: `tests/project-evidence.test.mjs`
- Modify: `tests/fixtures/vault-v2/20-项目实践与证据/示例项目/项目首页.md`

- [ ] **Step 1: 写失败的证据表解析测试。**

  Fixture 的项目首页包含现有 Vault 同款的 `## 工作闭环证据` 六列表格。测试断言 `extractProjectEvidence(markdown)`：

  - 只在标题为“工作闭环证据”区域解析 Markdown 表格；
  - 输出 6 个固定 lifecycle key 的行（缺失阶段仍可标识为 `missing`，不得制造“已验证”）；
  - 逐格保留已清理的文本与已解析的 Wiki 链接；
  - 返回 `warnings`，用于表头不匹配、列数不够或表格不存在的项目，而非抛错。

- [ ] **Step 2: 运行测试，确认失败。**

  Run: `node --test tests/project-evidence.test.mjs`

  Expected: FAIL，模块不存在。

- [ ] **Step 3: 实现最小解析器。**

  `project-evidence.mjs` 只支持现有可验证的表头：`环节 | 当前判断 | 已有证据 | 证据缺口 | 下一步`。拆分行时需跳过分隔行，并把环节名称映射到六个受控 lifecycle key。函数不改 Markdown，不把“无”改写成正面证据。

- [ ] **Step 4: 将摘要挂到项目模型。**

  给每个 `model.projects` 条目增加：

  ```js
  {
    title, slug, relativePath, maturity, updatedAt,
    evidence: { rows, completeStages, missingStages, warnings },
    decisionLinks: project.outgoing,
  }
  ```

  对没有可解析表格的项目，仍生成项目卡，但标记“尚未形成可识别的工作闭环证据表”，不得隐藏。

- [ ] **Step 5: 运行测试。**

  Run: `node --test tests/project-evidence.test.mjs tests/model.test.mjs`

  Expected: PASS。

### Task 4: 重建本地首页为“闭环 → 项目证据 → 学习维护”

**Files:**

- Modify: `scripts/local/home.mjs`
- Modify: `scripts/local/shell.mjs`
- Modify: `src/local/styles.css`
- Modify: `tests/local-render.test.mjs`
- Modify: `tests/information-architecture.test.mjs`

- [ ] **Step 1: 写失败的首页结构测试。**

  替换所有 V13 的“8 个目录节点 / 300 篇”断言。为 `renderKnowledgeHome(model)` 建立以下契约：

  ```js
  assert.match(html, /AI 产品工作闭环/);
  assert.equal((html.match(/data-lifecycle-stage=/g) || []).length, 6);
  assert.match(html, /项目与证据/);
  assert.match(html, /资料库与维护/);
  assert.doesNotMatch(html, /当前学习路径.*标题匹配/);
  assert.doesNotMatch(html, />个人主页<|>产品集</);
  assert.match(html, /课程来源/);
  ```

  对一个没有 `core` 页的阶段，断言显示“暂未形成核心判断”，且不生成伪链接。对一个有项目卡的模型，断言成熟度文本来自模型，例如 `design`，并展示“证据缺口”。

- [ ] **Step 2: 运行测试，确认旧页面失败。**

  Run: `node --test tests/local-render.test.mjs tests/information-architecture.test.mjs`

  Expected: FAIL，旧首页仍包含 8 节点、旧跨站链接和标题匹配学习路径。

- [ ] **Step 3: 替换页面内容结构。**

  首页按以下顺序生成，保持深色技术感但以信息理解优先：

  1. Hero：标题“从知识输入到可验证的 AI 产品判断”，副文案明确“本地只读；阶段可回退，不是瀑布流程”。主按钮进入 `/lifecycle/`，次按钮进入 `/projects/`。
  2. 六阶段闭环地图：使用 `model.lifecycle`，每个卡片显示阶段名、core 数、supporting 数、第一篇 core 文档或明确空态；`data-lifecycle-stage="discover"` 等属性供测试和筛选使用。
  3. 项目与证据：显示 `model.projects` 的卡片，包含成熟度、已形成证据阶段数、当前首个证据缺口和下一步；只链接项目详情页。
  4. 学习与维护：显示最近更新、资料库入口统计（知识、项目、工具、行业、职业、公开候选、系统、课程），并把课程明示为“来源层，不等于已掌握”。
  5. 构建健康：只显示上次成功构建时间、文档动态总数、链接问题数与分类警告数；删除跨系统服务探测与旧公开仓库链接。

  `renderLocalHeader` 改为只含本地站导航：`工作闭环`、`项目与证据`、`资料库`、`搜索`。不再向公开个人主页、产品集或旧“方法”标签硬编码跳转。

- [ ] **Step 4: 实现视觉与无障碍约束。**

  在 `src/local/styles.css` 保留已有整体设计语言，但新增 lifecycle cards、project evidence cards、maturity badges 和可读空态。响应式要求：

  - 1440px：六阶段为 3×2 或适应宽度的网格；项目卡至少两列；
  - 1024px：页面无横向溢出；卡片自动收缩；
  - 390px：单列，阶段顺序按 discover → iterate；
  - `prefers-reduced-motion: reduce` 关闭装饰性动画；
  - 所有颜色状态同时提供文本（例如“设计阶段 design”），不以颜色单独传达成熟度。

- [ ] **Step 5: 运行首页测试。**

  Run: `node --test tests/local-render.test.mjs tests/information-architecture.test.mjs`

  Expected: PASS；没有固定篇数、没有旧根标签、没有跨公开站跳转。

### Task 5: 新增生命周期聚合页与项目索引页

**Files:**

- Create: `scripts/local/lifecycle.mjs`
- Create: `scripts/local/projects.mjs`
- Modify: `scripts/local/render.mjs`
- Modify: `scripts/local/shell.mjs`
- Modify: `src/local/styles.css`
- Create: `tests/local-lifecycle-render.test.mjs`

- [ ] **Step 1: 写失败的聚合页测试。**

  `tests/local-lifecycle-render.test.mjs` 应断言：

  ```js
  assert.match(renderLifecycleIndex(model), /发现机会/);
  assert.match(renderLifecyclePage(stage, model), /核心判断/);
  assert.match(renderLifecyclePage(stage, model), /支持材料/);
  assert.match(renderLifecyclePage(stage, model), /项目应用/);
  assert.match(renderProjectsIndex(model), /当前成熟度/);
  assert.match(renderProjectsIndex(model), /证据缺口/);
  ```

  再断言两种防误导规则：`source` 不出现在“核心判断”，`concept` 项目不显示“已验证”。

- [ ] **Step 2: 运行测试，确认失败。**

  Run: `node --test tests/local-lifecycle-render.test.mjs`

  Expected: FAIL，页面渲染模块与路由尚不存在。

- [ ] **Step 3: 实现生命周期页。**

  生成路由：

  ```text
  /lifecycle/
  /lifecycle/discover/
  /lifecycle/define/
  /lifecycle/ai-solution/
  /lifecycle/prototype/
  /lifecycle/validate/
  /lifecycle/iterate/
  ```

  每个阶段页先列 `core`（标题、摘要、标签、链接），再列 supporting，最后列相关项目的该阶段证据行。项目证据行只显示原文中的当前判断、已有证据、证据缺口与下一步；不根据文档数量推导验证状态。

- [ ] **Step 4: 实现项目索引页。**

  生成 `/projects/`。按 `maturity` 固定顺序 `validated → prototype → design → concept` 排列，同成熟度再按 `updatedAt` 降序。每张卡片展示成熟度、六阶段进度（已有记录 / 总阶段）、第一个未完成或缺口最大的阶段、下一步，并链接到项目原文详情 `/docs/.../`。不新增项目详情模板，避免从正文复制第二个事实源。

- [ ] **Step 5: 接入静态输出与验证。**

  在 `renderLocalSite` 写入上述路由，并使 `assets/local-build-report.json` 增加：

  ```js
  lifecycle: model.lifecycle.map(({ key, core, supporting }) => ({ key, core: core.length, supporting: supporting.length })),
  projects: model.projects.length,
  classificationWarnings: model.classificationWarnings,
  ```

- [ ] **Step 6: 运行测试。**

  Run: `node --test tests/local-lifecycle-render.test.mjs tests/local-render.test.mjs`

  Expected: PASS。

### Task 6: 将目录页改造成“资料库视图”，保留来源与归档可追溯性

**Files:**

- Modify: `scripts/local/domain.mjs`
- Modify: `scripts/local/document.mjs`
- Modify: `scripts/local/render.mjs`
- Modify: `src/local/styles.css`
- Modify: `tests/local-render.test.mjs`

- [ ] **Step 1: 写失败的资料库页面测试。**

  断言域页展示当前根标签、动态数量、资料层说明和子目录；同时对课程域断言“课程来源”与“不会自动进入工作闭环”，对系统域断言“系统与归档”，对公开候选域断言“候选不等于已获准发布”。

- [ ] **Step 2: 运行测试，确认旧域页使用旧分类索引。**

  Run: `node --test tests/local-render.test.mjs`

  Expected: FAIL，旧的 `domainDefinitionsIndex` 或旧目录名断言仍存在。

- [ ] **Step 3: 实现域页与文档元信息。**

  `renderDomainPage` 从 `domain.layer` 显示适当说明，不用数组硬编码旧 8 域。文档页元信息在已有更新时间与标签之外增加：

  - `knowledge_role` 与 `lifecycle_stage`：只在有效知识页显示；
  - 项目 `maturity`：只在有效项目首页显示，并加上“当前表达边界由可检查证据决定”；
  - `visibility: public` + `publish_status: candidate`：显示“公开候选，尚未批准”；
  - source / course：显示“来源材料，不等于已掌握”。

  元信息取自模型分类，避免将模板中的 `<选择...>` 占位文本显示为事实。

- [ ] **Step 4: 改为动态根目录索引。**

  在输出中增加 `/library/` 页面，列出 `model.domains` 所有实际根目录与动态计数。导航中的“资料库”进入此页；域路径继续沿用 `/domains/<根目录>/`，不破坏已有文档详情链接结构。

- [ ] **Step 5: 运行测试。**

  Run: `node --test tests/local-render.test.mjs tests/model.test.mjs`

  Expected: PASS。

### Task 7: 扩展搜索为“先检索、再按闭环语义过滤”

**Files:**

- Modify: `src/local/search.js`
- Modify: `scripts/local/render.mjs`
- Modify: `tests/local-search.test.mjs`
- Create: `tests/local-search-filters.test.mjs`

- [ ] **Step 1: 写失败的搜索筛选测试。**

  新测试使用 4 条假数据，断言 `filterSearchRecords(records, filters)` 可精确按 `lifecycleStage`、`knowledgeRole`、`maturity`、`libraryKind`、`domain` 筛选，并且：

  ```js
  assert.equal(filterSearchRecords(records, { knowledgeRole: 'core' }).every(x => x.knowledgeRole === 'core'), true);
  assert.equal(filterSearchRecords(records, { lifecycleStage: 'discover' })[0].lifecycleStage, 'discover');
  assert.equal(filterSearchRecords(records, { maturity: 'concept' })[0].maturity, 'concept');
  ```

  无筛选时保留全文搜索现有行为；筛选不得更改结果排序中“标题 > 标签 > 路径 > 正文”的加权逻辑。

- [ ] **Step 2: 运行测试，确认 helper 与字段不存在。**

  Run: `node --test tests/local-search.test.mjs tests/local-search-filters.test.mjs`

  Expected: FAIL。

- [ ] **Step 3: 实现纯筛选函数与搜索界面。**

  在 `/search/` 的表单内增加可清空的原生 `<select>`：阶段、知识角色、项目成熟度、资料层。选择器值必须使用受控 key，标签显示中文。只有数据中有对应值的选项才显示；不把 `candidate` 误放为“已公开”。

  搜索结果显示域标签和相关元数据；课程/来源结果显式带“来源层”；项目结果带实际成熟度。输入框、筛选器和结果数量均使用 `aria-live="polite"` 或等价可访问提示。

- [ ] **Step 4: 运行测试。**

  Run: `node --test tests/local-search.test.mjs tests/local-search-filters.test.mjs`

  Expected: PASS。

### Task 8: 重写本地输出校验与构建报告，移除历史假设

**Files:**

- Modify: `scripts/verify-local.mjs`
- Modify: `tests/local-verify.test.mjs`
- Modify: `scripts/build-local.mjs`
- Modify: `scripts/build-knowledge.mjs`
- Modify: `scripts/build.mjs`（仅移除对旧本地基线的调用，不更改 public 构建、渲染或发布规则）
- Modify: `tests/knowledge-update.test.mjs`

- [ ] **Step 1: 写失败的本地输出校验测试。**

  将 `expectedNodes = 8`、`data-align-top` 和固定 `300` 相关断言删除。增加以下契约：

  ```js
  const result = await verifyLocalOutput(root, { expectedDocuments: model.totalDocuments });
  assert.deepEqual(result.failures, []);
  for (const route of ['lifecycle/index.html', 'projects/index.html', 'library/index.html', 'search/index.html']) {
    await access(path.join(root, route));
  }
  ```

  验证器还需确认六个 lifecycle 路由存在、每个搜索记录都有文档页、首页刚好有六个 `data-lifecycle-stage` 节点、项目数量与报告一致。注意：页面中可以没有项目，空项目集合不是错误。

- [ ] **Step 2: 运行测试，确认旧验证器失败。**

  Run: `node --test tests/local-verify.test.mjs`

  Expected: FAIL，旧验证器尚不知道新路由。

- [ ] **Step 3: 实现动态验证与报告。**

  `verifyLocalOutput` 从 `assets/search-index.json` 和 `assets/local-build-report.json` 获取动态数值，不对真实 Vault 篇数写死。失败信息应可直接定位缺失路由或计数不一致。

  `build-local.mjs` 使用新 `validateKnowledgeSource`。`build-knowledge.mjs` 输出每根动态计数、生命周期 core/supporting 计数、项目数和分类 warning 数。

  `scripts/build.mjs` 仅把旧的本地 baseline 调用替换为新源验证，以便共享生成管线不再因旧根目录失败；不得借此修改 `loadPublicContent`、`renderPublicSite`、`verifyPublicOutput` 或公开内容筛选规则。

- [ ] **Step 4: 运行单元与构建验证。**

  Run: `npm test`

  Expected: PASS。

  Run: `npm run build:local`

  Expected: `LOCAL_BUILD_OK documents=<动态值> ...`，只重建 `dist-local`，不触发公开构建。

  Run: `npm run verify:local`

  Expected: `LOCAL_VERIFY_OK documents=<动态值> lifecycle=6 ...`。

### Task 9: 在真实本地站进行视觉与行为验收

**Files:**

- Create: `artifacts/local-lifecycle-redesign-acceptance.md`
- Create: `artifacts/local-lifecycle-redesign-observations.json`

- [ ] **Step 1: 启动既有本地知识服务，不启动公开发布服务。**

  Run: `powershell -ExecutionPolicy Bypass -File .\scripts\local-system.ps1 -open`

  Expected: 仅验证 `http://127.0.0.1:4173/` 的本地知识服务身份为 `ai-pm-knowledge-portfolio`、模式为 `local`。如端口被占用，先按既有身份检查流程处理，不能杀死未知进程。

- [ ] **Step 2: 使用浏览器完成只读页面检查。**

  Run:

  ```powershell
  agent-browser open http://127.0.0.1:4173/
  agent-browser snapshot -c
  agent-browser open http://127.0.0.1:4173/lifecycle/
  agent-browser snapshot -c
  agent-browser open http://127.0.0.1:4173/projects/
  agent-browser snapshot -c
  ```

  Expected: 首页可见六阶段、项目与证据、资料库与维护；生命周期页可进入 6 个阶段；项目页展示真实成熟度与证据缺口；浏览器控制台无页面错误。

- [ ] **Step 3: 检查关键资料与搜索。**

  Run:

  ```powershell
  agent-browser open http://127.0.0.1:4173/search/
  agent-browser snapshot -i
  ```

  用界面输入 `用户访谈`，筛选“发现机会 / 核心知识”；再搜索一个课程标题，确认课程结果带来源标识，且不会出现在核心筛选中。

- [ ] **Step 4: 检查三种宽度和减少动态。**

  Run:

  ```powershell
  agent-browser set viewport 1440 900
  agent-browser screenshot artifacts/local-1440.png
  agent-browser set viewport 1024 900
  agent-browser screenshot artifacts/local-1024.png
  agent-browser set viewport 390 844
  agent-browser screenshot artifacts/local-390.png
  agent-browser set media reduced-motion
  agent-browser reload
  ```

  Expected: 三种宽度无水平滚动；小屏阶段卡按生命周期顺序阅读；reduced-motion 下装饰动画停止或退化。截图只存放网站仓库 `artifacts/`，不得写入 Vault。

- [ ] **Step 5: 记录验收结论。**

  `artifacts/local-lifecycle-redesign-acceptance.md` 至少包含：实际动态文档数、9 根计数、6 阶段 core/supporting 计数、项目数与 maturity 分布、链接问题/分类 warnings、各视口结果、未解决项和明确的“未改公开站 / 未发布”声明。

## 3. 实施完成标准

- [ ] 当前 Vault 的 9 个稳定根目录全部进入本地只读模型，扫描不再依赖历史目录或固定 300。
- [ ] 首页主导航是六阶段产品闭环，不再是根目录地图；阶段可回退的边界在页面中明示。
- [ ] `knowledge_role: core` 是进入主地图的唯一条件；supporting、source、课程和模板不冒充核心判断。
- [ ] 所有真实项目首页在项目视图中可见，成熟度与证据缺口均来自原项目页面，未验证项目不被包装成已落地成果。
- [ ] 完整资料库、课程来源、公开候选和归档仍可检索、可阅读、可追溯，且有正确边界提示。
- [ ] 搜索支持阶段、角色、成熟度、资料层、根目录筛选，筛选与全文排序可测试。
- [ ] `npm test`、`npm run build:local`、`npm run verify:local` 均通过；构建前后 Vault 内容输入哈希保持一致。
- [ ] 1440px、1024px、390px 视觉检查通过；无横向溢出、无浏览器错误、reduced-motion 有效。
- [ ] 未修改 `src/public/`、`scripts/public/`、`content/`、公开输出或发布配置；没有发布任何内容。

## 4. 计划自检

| 检查项 | 结果 |
| --- | --- |
| 解决旧目录 / 300 篇导致无法重建的问题 | 是；Task 1 以 9 根动态扫描与非固定验证替换 |
| 把课程“冻结但可检索、不可冒充核心”的原则落实到页面 | 是；Task 2、4、6、7 均有可测试规则 |
| 将理论与真实项目证据闭环关联 | 是；Task 3、4、5 使用项目首页证据表，不伪造结果 |
| 允许持续新增内容 | 是；模型、统计、搜索和验证均使用动态值 |
| 保护私有内容与公开发布边界 | 是；仅本地读取，公开站不在本次范围，并记录以后独立门禁要求 |
| 避免改动 Vault 与课程冻结内容 | 是；每个构建验证均为只读，附件与验收记录仅写网站 artifacts |
| 可由后续执行者逐任务验证 | 是；每项均列出文件、先失败测试、命令与预期结果 |

## 5. 实施后停点

完成本计划后，停在本地站验收记录，不启动公开站改造或发布。公开作品展示应另起一份计划：先人工把候选页从 `candidate` 审核为 `approved`，再实现独立的公开内容导出与隐私闸门，不能从本地 Vault 直接复制页面。

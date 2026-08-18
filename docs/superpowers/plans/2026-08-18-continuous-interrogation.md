# Continuous Interrogation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 修复从业者拷问只能完成一轮的问题，增加同题深挖/换题控制、换行显示、会话恢复和 GitHub Pages 发布。

**Architecture:** 保持单文件应用。把通用请求完成后的 footer 清理改为由调用方控制；拷问区由独立渲染函数反复重建。新增纯函数负责拷问提示、Markdown 多行渲染和会话快照，使其可由 Node 测试直接验证。

**Tech Stack:** HTML、CSS、原生 JavaScript、Node.js test runner、GitHub Actions Pages。

---

### Task 1: 回归测试

**Files:**
- Modify: `C:/Users/蒋嘉敏/.codex/.chatgpt-projects/g-p-6a7d8c063cb08191ad99cae439a3c560/tests/industry-workbench.test.cjs`
- Test: 同上

- [ ] 增加测试，断言 Markdown 多行输出包含真实 `<br>` 而非 `&lt;br&gt;`。
- [ ] 增加测试，断言核心公开 `interrogationPrompt(mode, answer, round)`，并区分 `deepen` 与 `next`。
- [ ] 增加静态回归断言：成功请求不再无条件清空 `.footer`，页面包含会话存储键和两个模式按钮。
- [ ] 运行 `node --test tests/industry-workbench.test.cjs`，预期新增断言失败且旧测试通过。

### Task 2: 最小实现

**Files:**
- Modify: `index.html`

- [ ] 修改 Markdown 引用和普通段落的多行拼接为 `lines.map(inline).join('<br>')`。
- [ ] 从通用 `turn()` 移除 footer 清空，由各流程在需要时自行渲染 footer。
- [ ] 新增 `interrogationPrompt()`，把回答、轮次和 `deepen`/`next` 意图写入当轮用户消息。
- [ ] 用持续存在的 textarea、模式按钮和轮次提示重写 `chat()`；第 15 轮完成后显示诊断完成状态。
- [ ] 新增不含 API Key 的会话快照保存/恢复；报告、消息、轮次和 token 可恢复。
- [ ] 运行测试，预期全部通过。

### Task 3: 发布配置

**Files:**
- Create: `.github/workflows/pages.yml`

- [ ] 使用 GitHub 官方 Pages actions 部署仓库根目录静态文件，权限限定为 `contents: read`、`pages: write`、`id-token: write`。
- [ ] 检查工作流 YAML 和 Git diff，确保不包含 API Key。

### Task 4: 浏览器与发布验证

**Files:**
- Verify: `index.html`

- [ ] 在本地 HTTP 服务打开页面，验证桌面和手机布局、两个模式按钮、换行和刷新恢复。
- [ ] 运行完整 Node 测试并确认 0 failures。
- [ ] 提交并推送 `main`，等待 Pages 工作流结束。
- [ ] 请求最终站点并核对页面标题与最新提交。

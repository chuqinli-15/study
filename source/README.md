# AI 产品知识库（本地双站系统）

本项目从两类严格分隔的来源生成两个静态站点：

- `dist-local/`：本地知识站，只读扫描 `E:\20260713_OPC\AI学习` 中九个获批内容分类，提供内容总览、目录、文档、标签、搜索、Wiki 链接、反链和附件浏览。
- `dist-public/`：公开个人站，只读取项目内 `content/` 的人工批准内容，不读取或复制 Obsidian 知识正文。

三个独立仓库保持分离，只统一导航与链接：

- 知识库：<https://github.com/chuqinli-15/ai-pm-knowledge-portfolio>
- 产品工作台：<https://github.com/chuqinli-15/ai-product-manager-workbench>
- 行业研究：<https://github.com/chuqinli-15/ai-industry-research-workbench>

当前只更新本地工作树与页面链接，不提交、不推送、不修改 GitHub Pages 设置。

## 双击打开、停止与更新

- 双击 `打开双站.cmd`：优先复用最近成功的 `dist-local`，启动知识库 4173 与产品工作台 4174；两站在 30 秒内通过身份健康检查后才打开浏览器。重复打开会复用健康实例，不会先做全量构建。
- 双击 `停止双站.cmd`：只停止 PID 与命令行身份都匹配的自有进程，不按端口结束其他程序。
- 双击 `更新知识库.cmd`：单独执行只读、安全、原子构建；失败时保留上一成功版本，已运行的 4173 不会被停止。

本地入口为 <http://127.0.0.1:4173/> 与 <http://127.0.0.1:4174/#main>。日志和 PID 记录位于 `runtime/`。不设置开机自启、计划任务或系统服务。

## 常用命令

需要 Node.js 24 或更高版本；浏览器验收使用本机 Microsoft Edge。

```powershell
Set-Location -LiteralPath 'E:\20260713_OPC\AI个人主页'
npm install
npm test
npm run build
npm run verify
```

- `npm test`：运行内容解析、链接、渲染、隐私、原子切换和入口测试。
- `npm run build`：在临时目录生成两个站，校验成功且源库摘要不变后再整体切换正式产物。
- `npm run verify`：执行测试、双站构建、产物校验、脚本语法、隐私红绿、双站三视口浏览器检查、发布边界检查、全库环境审计和实际知识输入强制哈希复核。
- `npm run build:local` / `npm run build:public`：仅重建指定站点，适合开发过程中快速检查。
- `node scripts/serve.mjs --target local --port 4173 --open`：打开本地知识站。
- `node scripts/serve.mjs --target public --port 4173 --open`：打开公开个人站。

构建摘要位于 `artifacts/build-report.txt`，完整最终记录位于 `artifacts/final-verification.txt`，浏览器报告和截图也保存在 `artifacts/`。

## 补充本地知识

继续在 Obsidian 源库中正常维护以下九个内容分类即可（内部字段仍沿用 `domain`）：

`00-主页与导航`、`10-AI产品经理学习`、`20-产品项目与作品集`、`30-AI行业研究`、`40-职业发展`、`50-公开主页`、`60-AI第二大脑`、`80-工具与通识`、`AI产品经理课程`。

构建器只读源库，不会修改、移动、重命名或格式化其中任何文件。新增 Markdown、Wiki 链接、标题锚点、标签和本地附件后双击 `更新知识库.cmd`。文档数允许从 300 正常增长，但九个内容分类均不得低于安全基线；一次异常批量删除、链接问题或实际知识输入变化会停止切换并保留上一版。强制层逐项比较构建读取的 Markdown 与实际附件路径、数量和 SHA256；`.obsidian`、嵌套 `.git` 及明确排除目录只进入 `artifacts/source-audit-report.json`。更新报告位于 `artifacts/build-report.txt`。

## 更新公开个人站

- 个人介绍：编辑 `content/profile.json`。
- 当前动态：编辑 `content/now.json`。
- 项目：在 `content/projects/` 新增一个 JSON 文件。
- 文章：在 `content/articles/` 新增一个 JSON 文件。
- 图片：将已授权、已脱敏图片放入 `assets/uploads/`，并把 `cover` 写为 `assets/uploads/文件名.webp`。

项目和文章只有同时满足 `visibility: "public"`、`status` 不是 `draft`、标题与摘要完整时才会进入公开站。当前产品集包含“AI 产品经理工作台”和“AI 行业研究工作台”两个获批条目；公开导航固定为“首页／产品集／方法／关于／联系”，公开页面不链接本机地址。字段定义见 `docs/CONTENT_SCHEMA.md`。

## 隐私与发布边界

`npm run prepublish` 会扫描未来允许发布的本地候选源文件，拒绝知识库产物、源库清单、构建日志和密钥格式。详细边界见 `docs/PRIVACY.md`。

公开站产物另有独立隐私校验：会阻断 private/draft 标记、密钥格式、本地知识域路径和系统目录痕迹，并通过“注入泄露必须失败、恢复后必须通过”的红绿测试验证规则真实生效。

`cms/` 仍只是未启用的未来示例。本轮不会创建后台、认证、远程仓库或部署连接。

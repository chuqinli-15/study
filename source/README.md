# AI 产品学习与实践双站

本项目从两类严格分隔的来源生成两个静态站点：

- `dist-local/`：本地知识站，只读扫描 `<Obsidian 学习库目录>` 中九个获批知识域，提供知识地图、目录、文档、标签、搜索、Wiki 链接、反链和附件浏览。
- `dist-public/`：公开个人站，只读取项目内 `content/` 的人工批准内容，不读取或复制 Obsidian 知识正文。

当前仅做本地构建与验收，没有执行 GitHub、部署、CMS 上线或任何外部发布。

## 一键打开

双击 `打开网页.cmd`：自动构建并完整验收两个站点，然后打开本地知识站。预览期间请保留命令窗口，关闭窗口即可停止服务。

要打开公开个人站，可在 PowerShell 中运行：

```powershell
Set-Location -LiteralPath '<网站项目目录>'
.\打开网页.cmd public
```

默认地址是 `http://127.0.0.1:4173/`。如果构建或验收失败，窗口会显示原因，上一版成功产物会保留。

## 常用命令

需要 Node.js 24 或更高版本；浏览器验收使用本机 Microsoft Edge。

```powershell
Set-Location -LiteralPath '<网站项目目录>'
npm install
npm test
npm run build
npm run verify
```

- `npm test`：运行内容解析、链接、渲染、隐私、原子切换和入口测试。
- `npm run build`：在临时目录生成两个站，校验成功且源库摘要不变后再整体切换正式产物。
- `npm run verify`：执行测试、双站构建、产物校验、脚本语法、隐私红绿、双站三视口浏览器检查、发布边界检查和源库全量哈希复核。
- `npm run build:local` / `npm run build:public`：仅重建指定站点，适合开发过程中快速检查。
- `node scripts/serve.mjs --target local --port 4173 --open`：打开本地知识站。
- `node scripts/serve.mjs --target public --port 4173 --open`：打开公开个人站。

构建摘要位于 `artifacts/build-report.txt`，完整最终记录位于 `artifacts/final-verification.txt`，浏览器报告和截图也保存在 `artifacts/`。

## 补充本地知识

继续在 Obsidian 源库中正常维护以下九个知识域即可：

`00-主页与导航`、`10-AI产品经理学习`、`20-产品项目与作品集`、`30-AI行业研究`、`40-职业发展`、`50-公开主页`、`60-AI第二大脑`、`80-工具与通识`、`AI产品经理课程`。

构建器只读源库，不会修改、移动、重命名或格式化其中任何文件。新增 Markdown、Wiki 链接、标题锚点、标签和本地附件后运行 `npm run build` 即可。若出现重名链接歧义、缺失附件或文档数量异常，构建会停止并保留上一版站点。

## 更新公开个人站

- 个人介绍：编辑 `content/profile.json`。
- 当前动态：编辑 `content/now.json`。
- 项目：在 `content/projects/` 新增一个 JSON 文件。
- 文章：在 `content/articles/` 新增一个 JSON 文件。
- 图片：将已授权、已脱敏图片放入 `assets/uploads/`，并把 `cover` 写为 `assets/uploads/文件名.webp`。

项目和文章只有同时满足 `visibility: "public"`、`status` 不是 `draft`、标题与摘要完整时才会进入公开站。当前没有获批项目或文章，因此导航自动隐藏这两个入口，列表页保留诚实的空状态。字段定义见 `docs/CONTENT_SCHEMA.md`。

## 隐私与发布边界

`npm run prepublish` 会扫描未来允许发布的本地候选源文件，拒绝知识库产物、源库清单、构建日志和密钥格式。详细边界见 `docs/PRIVACY.md`。

公开站产物另有独立隐私校验：会阻断 private/draft 标记、密钥格式、本地知识域路径和系统目录痕迹，并通过“注入泄露必须失败、恢复后必须通过”的红绿测试验证规则真实生效。

`cms/` 仍只是未启用的未来示例。本轮不会创建后台、认证、远程仓库或部署连接。

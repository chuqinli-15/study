# Decap CMS 接入路线图

首版只保留 `cms/config.example.yml`，没有 `/admin`、登录入口、远程仓库或发布能力。以下步骤必须由人工确认后在未来单独实施。

## 1. 建立 Git 内容仓库

1. 将本项目放入私有或经确认可公开的 Git 仓库。
2. 保护主分支，并要求内容变更经过人工审核。
3. 确认仓库中不含学习库、源文件哈希清单以外的内部资料、凭据或未脱敏附件。

## 2. 选择登录与写入方式

按部署平台选择 Git Gateway、GitHub OAuth 或其他 Decap 支持的认证方式。创建账号、OAuth 应用、密钥或权限都属于外部系统变更，必须单独审批；密钥只能放在部署平台的环境变量中，不能写入仓库。

## 3. 启用 `/admin`

1. 审核 `cms/config.example.yml`，填入真实 backend 与分支设置。
2. 将审核后的配置复制为部署输出中的 `admin/config.yml`。
3. 新建只加载 Decap CMS 的 `admin/index.html`。
4. 保持 `content/profile.json`、`content/now.json`、`content/projects/*.json` 和 `content/articles/*.json` 不变；后台只负责编辑这些文件。

## 4. 自动构建与验证

在持续集成中依次运行：

```powershell
node scripts/build.mjs
node scripts/verify.mjs
node --check src/main.js
```

任一命令失败必须阻止部署。内容后台提交 `private` 或 `draft` 条目时，构建器仍会过滤；人工发布评审仍需确认脱敏、事实、来源和终审状态。

## 5. 部署

选择能托管静态 `dist/` 的平台，把构建命令设为 `node scripts/build.mjs`，发布目录设为 `dist`。启用 HTTPS、缓存策略和部署预览；先在预览环境运行浏览器验收，再人工批准生产发布。

## 不需要重写的部分

页面模板只读取现有 JSON 字段，Decap 配置也映射同一字段。未来接入后台只增加认证、`/admin` 与构建部署，不更换内容模型，也不重写页面。

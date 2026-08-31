# 内容模型

## 个人资料与当前动态

- `content/profile.json`：公开状态、更新时间、站点标签、标题、介绍、姓名、电话、邮箱、关于段落、经历标签和产品方法。
- `content/now.json`：公开状态、更新时间、区块标题和当前动态列表。

这两个文件必须为 `visibility: public` 且 `status` 不是 `draft`，否则验证失败。

## 项目与文章条目

每个项目或文章各占一个 JSON 文件，分别放入 `content/projects/` 或 `content/articles/`。字段如下：

```json
{
  "title": "经人工终审的公开标题",
  "summary": "经脱敏的公开摘要",
  "status": "active",
  "visibility": "public",
  "featured": false,
  "order": 10,
  "updatedAt": "2026-08-24",
  "tags": ["AI产品"],
  "cover": "assets/uploads/example.webp",
  "link": "",
  "maturity": "design"
}
```

- `status`：`draft`、`active`、`evergreen`、`archived`。
- `visibility`：`public` 或 `private`。
- `maturity`：`concept`、`design`、`prototype`、`validated`；文章可用空字符串。
- `cover` 与 `link` 允许为空。缺图显示文字占位，缺链接则卡片不可点击。
- 构建器只输出 `visibility: public` 且 `status != draft` 的条目，并按 `featured`、`order`、`updatedAt` 排序。

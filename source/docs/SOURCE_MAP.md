# 公开内容来源映射

本项目采用白名单提取。首版只允许以下两份来源进入成品；路径均相对 `E:\20260713_OPC\AI学习`。

| 目标内容 | 公开来源 | 来源 SHA256 | 提取范围 |
| --- | --- | --- | --- |
| `content/profile.json` | `50-公开主页/关于我.md` | `1aa165d42a1b3a60369e9016150017b4f991dd8977d7ebd152c708f9a64043d1` | 背景、当前方向、关注问题、作品探索场景 |
| `content/now.json` | `50-公开主页/现在在做什么.md` | `f645447b431ae1beac0854890e351c1baff578446bfdb68cd4f6750accd6174f` | 四项当前学习与实践动态 |

## 转换说明

- `profile.headline`、`methodIntro` 和 `principles` 只是对 `关于我.md` 第二段的压缩重组，不新增经历或成果。
- `now.items` 保留来源事实，只做句末标点统一。
- `content/projects/` 与 `content/articles/` 首版没有获批条目，因此保持空目录。
- 学习库 `AGENTS.md`、`README.md`、`CLAUDE.md` 与内部首页只用于确认隐私和发布边界，不作为页面事实来源。
- 其他 private、draft、未脱敏或未人工终审文件均未提取，也不得通过链接、标题或附件间接进入成品。

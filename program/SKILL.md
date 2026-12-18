---
name: 小红书转Notion
description: 提取小红书笔记的标题、链接、作者、标签、简介和封面，并保存到 Notion 内容总库。当用户提供小红书链接或要求保存小红书笔记时调用。
homepage: https://www.xiaohongshu.com
metadata: {"clawdbot":{"emoji":"📱→📝","requires":{"env":["NOTION_API_KEY","NOTION_DATABASE_ID"]},"primaryEnv":"NOTION_API_KEY"}}
---

# 小红书转 Notion

这是本项目的主 skill，实际执行入口位于同目录下的 `xiaohongshu_to_notion_cli.py`。

## 适用场景

- 用户提供小红书链接，并要求保存到 Notion。
- 用户提供抖音链接（`v.douyin.com` 短链或 `douyin.com/note|video` 完整链接），并要求保存到 Notion。CLI 会按域名自动识别平台。
- 用户要求给最近保存的小红书笔记追加野生标签。
- 用户要求把最近保存的小红书笔记更新到指定专辑。
- 用户要求描述、补充、修改某个专辑的用途或收录范围，供后续 LLM 专辑推理参考。
- 用户要求新建 Notion 专辑（两步交互：先选领域，再确认创建）。
- 用户要求刷新 Notion 专辑映射。
- 用户要求打开或启动小红书收藏管理台，用于搜索、过滤、滚动加载、多选笔记、批量整理、维护 AI 专辑语义说明、摄影拆图素材沉淀，或将笔记移入 Notion 回收站。

## 工作流程

1. 从用户消息中提取小红书 URL。若消息是 QQ/OpenClaw 卡片，必须使用完整 `jump_url`，不要删掉 `xsec_token`、`share_id`、`share_channel` 等 query 参数。
2. 调用 Python CLI 自动抓取页面内容。
3. 当前 agent 读取 `album_map.json` 和 `album_descriptions.json`，根据用户语境、标题、简介和标签自行判断目标专辑。
4. 保存时通过 `--album "<专辑名>"` 显式传入目标专辑；不要依赖 CLI 在无参情况下再次调用外部 LLM 分类。
5. 保存前按笔记 ID 查询 Notion，避免重复创建。
6. 将标题、链接、简介、作者、标签、状态、封面和专辑关系写入 Notion。
7. 把保存或命中的页面 ID 写入 `last_page_id.txt`，供追加标签和更新专辑使用。

## 执行命令

保存笔记前，先从 `album_map.json` 的专辑名中选择最匹配的一项，并优先参考 `album_descriptions.json` 中的语义说明。保存时显式传入 `--album`：

```powershell
python xiaohongshu_to_notion_cli.py --url "https://www.xiaohongshu.com/explore/..." --album "积累拍照灵感"
```

保存并指定字段：

```powershell
python xiaohongshu_to_notion_cli.py `
  --url "https://www.xiaohongshu.com/explore/...?xsec_token=..." `
  --title "标题" `
  --summary "简介" `
  --author "作者" `
  --tags "标签1,标签2" `
  --album "积累拍照灵感"
```

如果无法判断目标专辑，优先传入用户配置中的收件箱专辑，例如 `--album "未分类收件箱"` 或 `--album "待分类收件箱"`；不要在普通 skill 调用中使用 CLI 自动分类。

`--auto-classify deepseek` 和 `--auto-classify keywords` 仅用于脱离 agent、直接运行 CLI 时的备用自动分类模式。使用 `--auto-classify deepseek` 时，CLI 才会额外调用 DeepSeek API 生成候选并默认保存到第 1 个候选。

## 抖音链接

同一个 CLI 也接受抖音链接，不需要额外参数，按域名自动分流：

```powershell
python xiaohongshu_to_notion_cli.py --url "https://v.douyin.com/xxxx/" --album "摄影构图"
```

实现方式与注意点：

- 抖音分享页不返回静态数据（`iteminfo` 接口已空、`aweme/detail` 需要签名并 403），因此用**本地 headless 浏览器**（Windows 上的 Edge/Chrome）渲染后再解析 DOM。
- 可用环境变量 `DOUYIN_BROWSER_PATH` 指定浏览器路径；找不到浏览器时会明确报错而不是静默失败。
- 抓到的链接会收敛成 `https://www.douyin.com/note/<id>`（或 `/video/<id>`），查重仍按 19 位笔记 ID。
- 来源平台写进 `来源平台` 字段（小红书 / 抖音）；字段不存在时自动跳过，不影响旧库。
- **图文投稿目前只能拿到渲染时已加载的图片**（通常封面 + 少量图），拆图素材可能不全；视频投稿只有封面。
- 若渲染后仍拿不到标题/正文（风控或需登录），按小红书同样的兜底处理：用 `--title`/`--summary`/`--cover` 手动补，缺封面则走暂存 + `--save-pending-cover`。

## QQ 卡片链接规则

- OpenClaw 收到小红书 QQ 卡片时，`jump_url` 才是要传给 CLI 的 URL。
- 不要把 `jump_url` 清洗成裸链接；保留全部 query 参数，尤其是 `xsec_token`、`xsec_source`、`share_id`、`share_channel`、`xhsshare`、`code`。
- 不要因为 URL 很长就截断；PowerShell 命令里用双引号包住完整 URL。
- `title`、`desc`、`tag` 是 QQ 卡片预览字段，可能被省略号截断。它们只能作为辅助兜底，不代表完整页面内容，也不能替代封面。
- 如果页面抓取失败但卡片字段可见，只有在能同时提供封面图片 URL 时，才可以再次用完整 `jump_url` 加可见字段保存；否则不要创建 Notion 笔记，直接告知用户需要完整可访问的 `jump_url` 或封面 URL：

```powershell
python xiaohongshu_to_notion_cli.py `
  --url "<完整 jump_url>" `
  --title "<QQ 卡片 title>" `
  --summary "<QQ 卡片 desc>" `
  --tags "<QQ 卡片可见标签>" `
  --cover "<QQ 卡片封面图片 URL>"
```

- 如果 CLI 输出 `[FAIL] 未获取到封面`，必须停止本次保存，不要改用标题、简介、标签创建无封面笔记。
- 如果 CLI 同时提示“已暂存这条笔记”，后续用户直接发送一张图片，且 QQBot 消息里有 `attachments`/`localPath` 指向本地图片文件，必须把该图片作为封面继续保存暂存笔记：

```powershell
python xiaohongshu_to_notion_cli.py --save-pending-cover --cover-file "<attachments[0].localPath>"
```

- 图片补封面流程只用于最近一次因缺封面暂存的小红书笔记；不要把图片当作新的小红书链接处理。

## 回复要求

- 如果 CLI 输出里出现 `OPENCLAW_REPLY_START` 和 `OPENCLAW_REPLY_END`，最终回复必须只复制这两个标记之间的内容；不要改写、不要省略、不要添加任何额外句子。
- 保存成功后，回复用户时必须包含保存到 Notion 的专辑名称。
- 如果显式使用了 `--auto-classify deepseek` 或 `--auto-classify keywords`，且 CLI 输出里出现 `专辑候选 TOP5:` 或 `候选专辑：`，回复用户时必须列出 1-5 的全部候选，并说明当前已自动保存到第 1 个候选。
- 回复候选时保留数字序号，告诉用户可以直接回复数字来改到对应专辑。
- 禁止在保存回复里添加主观评论、玩笑、夸赞、感想、延伸解读或颜文字；只返回保存结果和候选专辑。
- 如果没有写入专辑或找不到专辑映射，需要明确告诉用户“专辑未设置”，不要假装已经分类。

追加最近页面的野生标签：

```powershell
python xiaohongshu_to_notion_cli.py --append-tags "标签1,标签2"
```

更新最近页面的归属专辑：

```powershell
python xiaohongshu_to_notion_cli.py --update-album "学习AI编程"
```

按最近一次候选列表的数字改选专辑：

```powershell
python xiaohongshu_to_notion_cli.py --select-album-candidate 2
```

当用户在保存后回复 `1`、`2`、`3`、`4` 或 `5`，并且语境明显是在选择刚才列出的专辑候选时，调用 `--select-album-candidate <数字>`，不要重新保存小红书笔记。

为专辑写入或更新 LLM 参考描述：

```powershell
python xiaohongshu_to_notion_cli.py --describe-album "积累拍照灵感" --album-description "用于收集拍摄主题、画面构思、姿势、场景、风格参考和可复刻的出片灵感。"
```

当用户在聊天框里说"把某某专辑描述为……""某某专辑主要用于……""以后某某专辑收录……"时，调用 `--describe-album` 和 `--album-description`。不要把这类请求当作保存小红书笔记。

## 新建 Notion 专辑（两步交互）

当用户说"建一个名为 XX 的专辑""新建专辑 XX""创建专辑 XX"等意图时，使用两步交互流程：

**第一步**：询问领域。调用 CLI 列出六大主领域供用户选择：

```powershell
python xiaohongshu_to_notion_cli.py --create-album "AAB"
```

CLI 会输出带编号的领域列表，用户回复数字 1-6。

**第二步**：确认创建。用户回复数字后，带上领域编号调用：

```powershell
python xiaohongshu_to_notion_cli.py --create-album "AAB" --domain-number 3
```

六大主领域对应关系：

| 编号 | 主领域 |
|------|--------|
| 1 | 🛠️ 硬核技术与职业效能 |
| 2 | 📸 视觉叙事与影像实验室 |
| 3 | 🦾 生活百科与生存技能 |
| 4 | 🌿 身心重塑与自我管理 |
| 5 | 📍 地理图志与探店计划 |
| 6 | 🎭 奇趣碎片与小众文化 |

单独查看领域列表（可选）：

```powershell
python xiaohongshu_to_notion_cli.py --list-domains
```

创建成功后 CLI 会自动更新 `album_map.json`、`album_domains.json` 和 `album_order.json`，无需手动运行 `update_album_map.py`。

**交互示例**：
- 用户："帮我建个名为「AI绘画灵感」的专辑"
- 助手：调用 `--create-album "AI绘画灵感"` → 输出 6 个领域让用户选
- 用户："2"
- 助手：调用 `--create-album "AI绘画灵感" --domain-number 2` → 创建成功

刷新专辑映射：

```powershell
python update_album_map.py
```

启动本地收藏管理台：

```powershell
python manage_server.py
```

默认地址：

```text
http://127.0.0.1:8765
```

收藏管理台用于在浏览器或 Notion embed 中搜索内容总库，按标题、作者、野生标签、状态和专辑过滤；综合搜索、标题、作者、标签使用 Token Field，输入 `+` 或全角 `＋` 生成多个必须同时满足的关键词。下滑加载更多结果，多选笔记后执行批量整理，可在真实 Notion 专辑库中创建专辑并指定六大「主领域」，也可按专辑页面 ID 重命名，且必须迁移本地 `album_map.json`、`album_domains.json` 和 `album_descriptions.json` 中的名称键。左侧可收起工作区用于分别维护“收录什么”“排除什么”“与相近专辑的区别”；三部分组合写入 `album_descriptions.json`，专辑下拉列表和左侧列表的人工拖拽排序先写入浏览器本地缓存，再同步写入 `album_order.json` 并同步影响过滤器、批量目标专辑和 AI 专辑说明列表。卡片中的“拆图”用于查看笔记全部图片，手动选择图片并填写构图标签、动作标签、场景、景别、机位角度、主体类型、光线标签、色彩标签、情绪氛围、学习点、复刻提示、状态、评分和是否适合复刻，保存到 `NOTION_MATERIAL_DATABASE_ID` 指向的摄影素材库；该流程不做 AI 分析。通过右键卡片封面可将笔记移入 Notion 回收站。`update_album_map.py` 应同时刷新 `album_map.json` 与 `album_domains.json`。追加专辑必须保留原有 Relation，不要改成覆盖式移动。

如果用户希望从 Notion 快速打开管理台，运行 `install_console_protocol.ps1`：它会注册 `xhs-notion-console://` 本机协议、立即启动服务，并为当前 Windows 用户设置登录后后台自动启动。Notion 收藏中心的主按钮应优先直接链接 `http://127.0.0.1:8765`，避免沙箱拦截自定义协议；`web/notion_launcher.html`、本机协议、浏览器书签或桌面快捷方式只作为手动兜底。

## 配置

优先使用 `program/config.json`，也支持环境变量兜底。

```powershell
python program/configure.py --api-key "ntn_xxx" --db-url "https://www.notion.so/..."
```

必需配置：

- `NOTION_API_KEY`
- `NOTION_DATABASE_ID`

可选配置：

- `NOTION_MATERIAL_DATABASE_ID`：摄影拆图素材库 database id。仅使用管理台“拆图”保存素材时需要。
- `NOTION_MATERIAL_DATA_SOURCE_ID`：摄影素材库 data source id。留空时后端会自动从 database 解析。
- `XHS_FETCH_MIN_INTERVAL_SECONDS`：拆图回源请求小红书原文页面的最小间隔，默认 `3`。
- `XHS_IMAGE_DOWNLOAD_INTERVAL_SECONDS`：拆图下载小红书图片的最小间隔，默认 `1`。
- `DEEPSEEK_API_KEY`：仅在显式使用 `--auto-classify deepseek` 时用于 CLI 备用专辑推理；普通 skill/agent 调用不需要配置。
- `DEEPSEEK_BASE_URL`：默认 `https://api.deepseek.com`
- `DEEPSEEK_MODEL`：默认 `deepseek-chat`

`program/config.json` 是本地私密配置，不应提交。仓库只保留 `program/config_template.json`。

## Notion 字段约定

目标数据库应包含以下属性：

- `标题`：Title
- `小红书链接`：URL
- `简介`：Rich text
- `作者`：Rich text
- `状态`：Select，默认写入 `待阅读`
- `野生标签`：Rich text
- `彩色标签`：Multi-select，用于 Notion 画廊卡片展示；保存时从野生标签拆分写入
- `库B：专辑标签库`：Relation

## 维护提示

- 页面提取逻辑集中在 `local_extractor.py`。
- Notion 保存、查重、显式专辑写入、可选 CLI 自动分类、追加标签、更新专辑和专辑描述维护集中在 `xiaohongshu_to_notion_cli.py`。
- 封面缓存与 Notion File Upload 集中在 `cover_assets.py`；CLI 和管理台共用该模块，运行时数据默认在 `program/data/`，不要提交。
- 收藏管理台后端集中在 `notion_manager.py` 和 `manage_server.py`，前端集中在 `web/`，包含查询过滤、滚动加载、批量整理、专辑语义说明维护和移入回收站能力。
- 专辑映射来自 `album_map.json`，可用 `update_album_map.py` 重新生成。
- 专辑语义描述来自 `album_descriptions.json`，由 `--describe-album` / `--album-description` 更新，优先供当前 agent 判断专辑；直接运行 CLI 且显式使用 `--auto-classify deepseek` 时，也会供 DeepSeek 推理参考。

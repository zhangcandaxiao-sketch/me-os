# 云端能力中心

本文档记录 Clawdia 当前具备的所有能力。每新增 MCP、Skill、API 或插件，需同步更新此文件。

---

## MCP 服务

### MiniMax Vision（MCP 内置）

| 工具 | 功能 | 用途 |
|---|---|---|
| `web_search` | 搜索网页 | 实时信息检索 |
| `understand_image` | 图片理解 | 分析图片内容 |
| `text_to_image` | 文字生成图片 | AI 绘图 |
| `text_to_audio` | 文字转语音 | TTS 合成 |
| `image_to_video` | 图片转视频 | 静图动化 |
| `generate_video` | 文生视频 | AI 视频生成 |
| `music_generation` | AI 音乐生成 | 作曲 |
| `list_voices` | 列出可用音色 | 音色选择 |
| `voice_clone` | 语音克隆 | 克隆指定音色 |
| `voice_design` | 语音设计 | 描述生成音色 |
| `play_audio` | 播放音频 | 音频播放 |
| `query_video_generation` | 查询视频生成状态 | 任务进度查询 |

### claude-video-vision（MCP）

| 工具 | 功能 | 用途 |
|---|---|---|
| `video_watch` | 观看并理解视频 | 提取视频内容 |
| `video_analyze` | 视频结构分析 | 场景检测、静音检测、转录 |
| `video_info` | 视频元信息 | 获取时长、分辨率、编码 |
| `video_setup` | 依赖检测 | ffmpeg、whisper 等 |
| `video_configure` | 配置视频感知 | 分辨率、FPS、模型等 |
| `video_detail` | 帧提取 | 指定片段提取帧 |

### MiniMax（MCP）

| 工具 | 功能 | 用途 |
|---|---|---|
| （MCP Server） | coding-plan | 代码辅助 |

### MiniMax-Vision（MCP）

| 工具 | 功能 | 用途 |
|---|---|---|
| （MCP Server） | minimax-mcp-js | MiniMax Vision 能力扩展 |

---

## Skills

### 已安装（`~/.claude/skills/`）

| Skill | 功能 | 适用场景 |
|---|---|---|
| `autocli` | CLI 操作 55+ 社交/内容网站 | 读帖子、发内容、搜热门（HackerNews、Reddit、Twitter/X、微博等） |
| `defuddle` | 内容总结改写 | 文本压缩与改写 |
| `duanju-skill` | 短视频引流视频制作 | 微信视频号、抖音 60-90 秒爆款引流 |
| `duanju-ep-skill` | AI 漫剧/短剧/爽文视频 | 同上 |
| `huxi-skill` | 呼吸相关技能 | 待补充 |
| `json-canvas` | JSON 画布 | 可视化数据结构 |
| `mmx-cli` | MiniMax CLI 工具 | 调用 MiniMax 服务 |
| `obsidian-bases` | Obsidian 知识库 | 笔记管理 |
| `obsidian-cli` | Obsidian CLI | 命令行操作笔记 |
| `obsidian-markdown` | Obsidian Markdown 工具 | 笔记处理 |
| `official-document-drafting-main` | 中文公文起草润色导出 | 公文、汇报材料、Word docx 导出 |
| `prompt-optimizer` | Prompt 优化 | Prompt 工程 |
| `video-use-main` | 视频编辑 | 转录、剪辑、配字幕（ffmpeg 驱动） |
| `xianyu-paqu` | 闲鱼拍卖 | 二手拍卖 |
| `youdaonote` | 有道云笔记 CLI | 笔记管理、网页剪藏、搜索 |
| `metabot` | MetaBot Agent Bus | Bot 管理、消息发送、团队协作 |
| `metamemory` | 共享知识库 | 跨会话持久化记忆 |
| `metaschedule` | 持久化定时任务 | PM2 进程级定时任务 |
| `metaskill` | AI Agent 团队生成 | 快速创建多智能体团队 |
| `skill-hub` | 技能市场 | 浏览和安装社区技能 |
| `voice` | 语音合成 | TTS 转换 |

### 项目级 Skills

| Skill | 功能 | 适用场景 |
|---|---|---|
| `quark-baocun` | 夸克网盘批量转存（当日文件夹结构，形近字缺陷需人工核对） | 夸克网盘资源批量转存归档 |
| `xianyu-paqu` | 闲鱼商品抓取（含文案润色） | 闲鱼素材抓取，配合 quark-baocun 组成转存链路 |

### 飞书 Lark Skills（`~/.claude/skills/lark-*`）

共 26 个 AI Agent Skills，覆盖飞书全产品线：

| Skill | 功能 | 适用场景 |
|---|---|---|
| `lark-approval` | 飞书审批 | 审批实例、任务管理 |
| `lark-apps` | 飞书妙搭 | HTML 部署到妙搭 |
| `lark-attendance` | 飞书考勤 | 打卡记录查询 |
| `lark-base` | 飞书多维表格 | Base 建表、查询、记录管理 |
| `lark-calendar` | 飞书日历 | 日程、会议管理 |
| `lark-contact` | 飞书通讯录 | 员工解析、搜索 |
| `lark-doc` | 飞书云文档 | 文档增删改查、知识库 |
| `lark-drive` | 飞书云空间 | 文件夹、权限、上传下载 |
| `lark-event` | 飞书事件监听 | 实时事件订阅消费 |
| `lark-im` | 飞书即时通讯 | 消息收发、群聊管理 |
| `lark-mail` | 飞书邮箱 | 邮件草稿、发送、搜索 |
| `lark-markdown` | 飞书 Markdown | MD 文件操作 |
| `lark-minutes` | 飞书妙记 | 会议记录查询 |
| `lark-okr` | 飞书 OKR | 目标与关键结果管理 |
| `lark-openapi-explorer` | OpenAPI 探索 | 挖掘未封装的 API |
| `lark-shared` | 通用配置 | auth login、配置切换 |
| `lark-sheets` | 飞书电子表格 | 表格操作 |
| `lark-slides` | 飞书幻灯片 | 演示文稿编辑 |
| `lark-skill-maker` | 技能制作 | 自定义 Lark CLI Skill |
| `lark-task` | 飞书任务 | 任务清单管理 |
| `lark-vc` | 飞书视频会议 | 会议、纪要查询 |
| `lark-vc-agent` | 会议机器 | 机器人代开会 |
| `lark-whiteboard` | 飞书画板 | 画板编辑、导出 |
| `lark-wiki` | 飞书知识库 | 空间和节点管理 |
| `lark-workflow-meeting-summary` | 会议纪要整理 | 结构化报告生成 |
| `lark-workflow-standup-report` | 日程待办摘要 | 日报/周报汇总 |

---

## 插件（Plugins）

| 插件 | 状态 | 说明 |
|---|---|---|
| `superpowers`（官方 marketplace） | ✅ 已启用 | 超级能力合集 |
| `superpowers`（dev 版） | ✅ 已启用 | 开发版，功能同官方 |
| `claude-video-vision` | ✅ 已启用 | 视频感知（外部 git 源） |

---

## API 配置

| API / 服务 | 用途 | 状态 |
|---|---|---|
| `MINIMAX_API_KEY_49`（49套餐） | 主力 MiniMax API | ✅ 已配置 |
| `MINIMAX_API_KEY_29`（29套餐） | 备用 MiniMax API | ✅ 已配置 |
| `RELAY_API_KEY` + `RELAY_API_URL` | Opus-4.6 中转 | ✅ 已配置 |
| `CODEX_RELAY_API_KEY` + `CODEX_RELAY_API_URL` | GPT 模型中转 | ✅ 已配置 |
| `DIGITAL_OCEAN`（远程服务器） | SSH 隧道、远程主机 | ✅ 已配置 |
| `IMA_API_KEY` + `IMA_CLIENT_ID` | 图像分析 | ✅ 已配置 |
| `GEMINI_API_KEY` | Gemini 视觉 | ✅ 已配置 |
| `baidu-drive-pro` | 百度网盘 OAuth device code 登录（AppID 123623351） | ✅ 已配置 |

---

## 可启用但未激活的 MCP

| MCP | 状态 | 说明 |
|---|---|---|
| GitHub MCP | ❌ 未启用 | 可管理 issue/PR |
| Linear MCP | ❌ 未启用 | 项目跟踪 |
| Telegram MCP | ❌ 未启用 | 有 env 配置但未激活 |
| Discord MCP | ❌ 未启用 | 社群消息 |
| Playwright MCP | ❌ 未启用 | 浏览器自动化 |
| SiliconFlow-Image-Generator MCP | ❌ 连接失败 | ERNIE-Image-Turbo |
| mcpServers（minimax-image-mcp） | ❌ 连接失败 | MiniMax 图片生成 |

---

## 自动化工具

### 定时任务

| 任务 | 触发时间 | 功能 |
|---|---|---|
| `send-daily-log.js` | 每天 08:00 | 读取昨日记忆摘要，通过 cc-connect 推送到微信 |

### 脚本（`routines/`）

| 脚本 | 功能 |
|---|---|
| `save_session_summary.py` + `summarize-worker.js` | Stop hook 异步摘要：派发器写队列 + PM2 worker 调 LLM 写 `memory/daily/YYYY-MM-DD.md`（`routines/save session/`，PM2 托管） |
| `night-dreaming.js` | 每天 00:00 总结昨日记忆，prepend 到 `LONG-TERM.md`（`routines/night dreaming/`，PM2 托管） |
| `time-ping.js` | 每 5 分钟通过 lark-cli 发送当前时间（`routines/time-ping/`，PM2 托管） |
| `send-daily-log.js` | 读取指定日期的每日记忆，通过 cc-connect 发送微信 |
| `transfer-sh` | 网盘分享按日期文件夹自动转存 | 资源整理批量转存 |

---

## 消息推送

| 渠道 | 配置 | 状态 |
|---|---|---|
| 微信（Weixin） | `~/.cc-connect/config.toml` 配置了 token + base_url | ✅ 已配置 |
| 日报推送 | 每天 08:00 通过 cc-connect cron 自动执行 | ✅ 已启用 |

---

## CLI 工具

### lark-cli（飞书 CLI）

| 版本 | 1.0.39 |
|---|---|
| 业务域 | 16 个（覆盖 11 大业务线）|

**16 个业务域：**

| 域 | 功能 |
|---|---|
| `approval` | 审批实例、任务管理 |
| `base` | 多维表格（表/字段/记录/视图/仪表盘/工作流/表单/权限） |
| `calendar` | 日历、事件、参与者管理 |
| `contact` | 通讯录 |
| `docs` | 文档和内容操作 |
| `drive` | 云空间文件、评论、权限、上传管理 |
| `event` | 实时事件消费与管理 |
| `im` | 消息和群聊管理 |
| `mail` | 邮件、草稿、文件夹、联系人 |
| `minutes` | 妙记内容和元数据 |
| `okr` | OKR 目标、关键结果、对齐、指标、进度 |
| `sheets` | 电子表格操作 |
| `slides` | 演示文稿创建和管理 |
| `task` | 任务、任务列表、子任务管理 |
| `vc` | 视频会议和会议纪要 |
| `whiteboard` | 画板创建和编辑 |
| `wiki` | 知识库空间和节点管理 |

**AI Agent Skills：** 26 个（见下方飞书 Skills 列表）

### youdaonote

| 版本 | 1.3.4 |
|---|---|
| 功能 | 有道云笔记 CLI（list/read/create/update/delete/search/clip 等） |
| 位置 | `E:\Desktop\me-os\context\projects\youdao-note\youdaonote` |

### MetaBot CLI（mb）

| 命令 | 功能 |
|---|---|
| `mb bots` | 列出所有机器人（本地 + 节点） |
| `mb talk <bot> <chat> <prompt>` | 委托任务给其他机器人 |
| `mb peers` | 列出节点及状态 |
| `mb skills` | 共享技能（Skill Hub） |
| `mb health` | 健康检查 |

### MetaBot Skills（`~/metabot/src/skills/`）

| Skill | 功能 |
|---|---|
| `metabot` | Agent Bus、Bot 管理 |
| `metaschedule` | 持久化定时任务（PM2 进程级别） |
| `metaskill` | AI Agent 团队生成器 |
| `skill-hub` | 技能市场浏览和安装 |
| `voice` | TTS 语音合成 |

---

## 抓转存链路

| 链路 | 流程 | 状态 |
|---|---|---|
| `xianyu-quark-bridge` | opencli 抓闲鱼 → 夸克 Bridge 转存（含文案润色） | ✅ 可用 |
| `youtube-download` | aria2c + yt-dlp 工具链 | ✅ 可用 |
| `daily-morning-brief` | 支持按原样推送多日早报，不做改写或合并 | ✅ 可用 |

---

## 本地工具

| 工具 | 功能 | 配置 |
|---|---|---|
| `whisper-cpp` | 本地语音转录（whisper.cpp） | 路径 `~/whisper-cpp/bin/`；模型 large-v3-turbo (1.6GB) 存 `~/.claude-video-vision/models/`；`whisper-cli.exe` 链接到 `/d/py3.12/Scripts/` |
| `aria2c` | 命令行下载器 1.37.0 | 路径 `/c/Users/16008/bin/aria2c`（magnet 拉取） |

---

## 更新日志

| 日期 | 更新内容 |
|---|---|
| 2026-05-21 | 初始录入：MiniMax Vision、claude-video-vision、12 个 Skills、3 个 Plugins、API 配置 |
| 2026-05-21 | 新增 huxi-skill（从 GitHub skill 仓库安装） |
| 2026-05-22 | 新增 MiniMax MCP、MiniMax-Vision MCP；新增 cc-connect 微信推送 + 日报定时任务 |
| 2026-05-22 | 新增 youdaonote CLI（1.3.4）有道云笔记管理 |
| 2026-05-23 | 新增 lark-cli（1.0.39）+ 26 个飞书 Skills |
| 2026-05-23 | 新增 MetaBot Skills（metabot/metamemory/metaschedule/metaskill/skill-hub/voice）|
| 2026-06-06 | 改造 Stop hook 为异步架构：派发器 `save_session_summary.py` + PM2 worker `summarize-worker.js`（LLM 真摘要写入 daily，同日多 session 不互覆盖）|
| 2026-06-12 | 从 LONG-TERM.md 迁入 9 项能力细节：quark-baocun / xianyu-paqu / baidu-drive-pro / transfer-sh / xianyu-quark-bridge / youtube-download / daily-morning-brief / whisper-cpp / aria2c；新增"项目级 Skills / 抓转存链路 / 本地工具"三个章节 |

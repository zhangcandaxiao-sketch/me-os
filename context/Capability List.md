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
| `auto-save.js` | 将对话摘要保存到 `memory/daily/YYYY-MM-DD.md` |
| `nightly-compress.js` | 将每日记忆提炼压缩到 `LONG-TERM.md` |
| `send-daily-log.js` | 读取指定日期的每日记忆，通过 cc-connect 发送微信 |

---

## 消息推送

| 渠道 | 配置 | 状态 |
|---|---|---|
| 微信（Weixin） | `~/.cc-connect/config.toml` 配置了 token + base_url | ✅ 已配置 |
| 日报推送 | 每天 08:00 通过 cc-connect cron 自动执行 | ✅ 已启用 |

---

## 更新日志

| 日期 | 更新内容 |
|---|---|
| 2026-05-21 | 初始录入：MiniMax Vision、claude-video-vision、12 个 Skills、3 个 Plugins、API 配置 |
| 2026-05-21 | 新增 huxi-skill（从 GitHub skill 仓库安装） |
| 2026-05-22 | 新增 MiniMax MCP、MiniMax-Vision MCP；新增 cc-connect 微信推送 + 日报定时任务 |

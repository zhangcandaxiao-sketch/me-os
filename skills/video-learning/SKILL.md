---
name: video-learning
description: 本地视频学习标准流程（mp4/mkv/webm/音频）。默认走硅基流动云 API + MiniMax 视频理解，输出文字稿 + 摘要到 me-os context/video learning/。视频文件 + 中间产物放 E:\Desktop\video downloading\。用户说"总结这个视频/提取字幕/视频转文字/视频学习"时触发。
---

# video-learning

本地视频学习的标准流程，**默认走硅基流动云 API**，不再用本地模型。

## 触发条件
- 本地视频学习（B 站下载的 mp4、本地录屏、播客视频等）
- 用户说"总结这个视频 / 提取字幕 / 视频转文字 / 视频学习"
- 输入是视频文件（mp4/mkv/webm/mov/avi）或音频文件（mp3/wav/flac/m4a）

## 目录规则（⚠️ 两个文件夹分离）

| 用途 | 路径 | 内容 |
|---|---|---|
| **视频文件 + 中间产物** | `E:\Desktop\video downloading\<videoname>\` | 原始视频、分段 chunk、中间 JSON、过程日志 |
| **最终文字结果** | `E:\Desktop\me-os\context\video learning\<videoname>\` | `summary.md`、可选 `transcript_sensevoice.txt`（详细文字稿） |

**Why**：me-os 是核心 OS，**不**放原始视频文件（动辄百 MB ~ GB），保持轻量。所有大文件、过程产物都丢 `E:\Desktop\video downloading\`。

**How to apply**：
- 每次新建任务时，**先在 `E:\Desktop\video downloading\` 下建一个与视频名同名的子文件夹**（slugify 后的名字，避免特殊字符）
- 视频下载/分段/分析结果放这个子文件夹
- 最终的 `summary.md` 才放回 me-os 的 `context/video learning/<videoname>/`
- me-os 不出现 `video.mp4` / `chunks/` / `*.mp4` 等大文件

## 路径选择决策树（按情况选，灵活运用）

> 2026-06-24 更新：从"强制走 MiniMax"改为"按情况选"。MiniMax 质量高但有内容审核 + 超时风险，SenseVoiceSmall 免费快稳。

**决策表**（4 个因子）：

| 场景 | 走 MiniMax | 走 SenseVoiceSmall |
|---|---|---|
| 内容敏感预判命中 | ❌ | ✅ |
| 时长 ≥ 10 min | ❌ | ✅ |
| 时长 < 10 min | ✅ | 仅当 MiniMax 失败降级 |

**内容敏感预判清单**（出现这些直接走 SenseVoiceSmall，不要拿 MiniMax 试错）：

- 违禁 / 封禁 / 封号 相关教学（讲师必然要说出违禁词示例）
- 医疗 / 健康 / 药品 / 保健品 功效描述
- 政治 / 宗教 / 民族 / 外交
- 品牌侵权 / 仿冒 / 高仿 / A 货 / 山寨
- 成人 / 情趣 / 烟酒 / 赌博 / 博彩
- 任何"教你钻平台空子 / 灰色擦边 / 黑灰产"主题

**Why**：
- MiniMax 内容审核（error 1026 "video is sensitive"）触发后必须重传视频到硅基流动，纯浪费 30-60 秒
- ≥ 10 min 视频 MiniMax 必报 1033 timeout，节省试错时间直接走 SenseVoiceSmall
- 节约成本：MiniMax 按 token 计费，SenseVoiceSmall 免费

**How to apply**：
- 拿到视频先做敏感预判（看标题/课程主题），命中清单直接 SenseVoiceSmall
- 时长用 ffprobe 一查（`ffprobe -show_entries format=duration`）就出来，秒级判断
- 决策结果在 summary.md 顶部"处理说明"段注明（"走 MiniMax 视频分析" 或 "走 SenseVoiceSmall 音频转录"）

### 视频理解（⭐ MiniMax 路径 2026-06-24 升级：Files API + mm_file:// 引用）

**3 种输入方式对比**：

| 输入方式 | 单视频大小上限 | 适用场景 |
|---|---|---|
| 公网 URL（`video_url`） | 最大 50 MB | 短视频快速测试、已托管在云端的文件 |
| Base64 编码 | 最大 50 MB | 小体积视频直接嵌入请求体 |
| **Files API 上传 + `mm_file://{file_id}`** | **最大 512 MB** | **大体积长视频、正式业务场景（默认）** |

**Files API 流程**：

1. **上传**（POST `/v1/files/upload`，multipart/form-data）：
   ```bash
   curl -X POST https://api.minimaxi.com/v1/files/upload \
     -H "Authorization: Bearer $MINIMAX_API_KEY_29" \
     -F "purpose=video_understanding" \
     -F "file=@video.mp4"
   # 返回 {"file": {"file_id": 412543968907566, "bytes": ..., "purpose": "video_understanding"}}
   ```
   - **purpose 必填**，视频用 `video_understanding`（不是 `vision`/`video` 等）
   - Authorization 用 `Bearer` 头（不是 `x-api-key`）
   - 上传 158MB 视频实测 ~3 秒
   - 文件可重复使用（同一 file_id 可多次 messages API 调用）

2. **引用**（POST `/anthropic/v1/messages`）：
   ```json
   {
     "model": "MiniMax-M3",
     "max_tokens": 8000,
     "messages": [{
       "role": "user",
       "content": [
         {"type": "video", "source": {"type": "url", "url": "mm_file://412543968907566"}},
         {"type": "text", "text": "..."}
       ]
     }]
   }
   ```
   - `source.type` 必须是 `url`，`url` 是 `mm_file://{file_id}`（不是 file:// 或 http://）
   - 端点：`https://api.minimaxi.com/anthropic/v1/messages`
   - 认证：用 `x-api-key: $MINIMAX_API_KEY_29` + `anthropic-version: 2023-06-01`

3. **实测**：
   - 1 min 视频（base64 path）→ 5s 处理
   - 10 min 视频（Files API）→ **3:36 处理**，207k input + 727 output tokens
   - **≥ 10 min 视频：API 服务端有 ~10min 强制 timeout** → 返回 `system error (1033)`
   - 所以走 MiniMax 的视频**单段 ≤ 10 min**；超过 10 min 应改走 SenseVoiceSmall（见决策树）
   - Files API 单文件上限 512 MB，文件大小不是切段依据
   - 输出**自带时间戳章节分析**（[mm:ss] 格式分段总结，中文）

**限制与坑**：
- `purpose` 取值很严，**只能**用官方支持值：`video_understanding` / `voice_clone` / `retrieval` / `assistants` / `batch` / `fine-tune` 等；瞎填（如 `vision`、`video`、`image_understand`）一律报 `invalid file purpose (2013)`
- 上传后**必须**用 `source.type=url, url=mm_file://...`；用 `source.type=file, file_id=...` 或 `source.type=base64, data=...` 都会报 `video_url is empty (2013)` 或 `video source is empty (2013)`
- 端点 404 常见路径：`/v1/files/upload`（正确）；`/anthropic/v1/files` / `/v1/files` 都 404
- 中文输出在 Windows console 显示乱码 → Python 读取时强制 `PYTHONIOENCODING=utf-8`

**辅助脚本**：`skills/video-learning/upload_video.sh`（一行 curl 上传 + 打印 file_id）

### 音频转录（⭐ SenseVoiceSmall 路径，长视频 + 敏感内容默认走这条）

- **API**：硅基流动 SiliconFlow
- **模型**：`FunAudioLLM/SenseVoiceSmall`（≤9B 免费，识别中英混排，50 分钟音频 ~36 秒转完）
- **端点**：`https://api.siliconflow.cn/v1/audio/transcriptions`
- **API Key**：从 `E:/Desktop/me-os/.env` 读 `sk-pampkngfdddirmgtcivfzquubyrrsdrnrcgbzwkrtxoxvmvp`（裸 key，注释标了"硅基流动"）
- **使用场景**：
  - 纯音频文件（mp3/wav/flac）
  - **时长 ≥ 10 min 的视频**（避开 MiniMax 1033 超时）
  - **内容敏感预判命中的视频**（违禁词/医疗/政治/品牌侵权/成人等）
  - 视频分析需要更详细文字稿时作补充
- **限制**：SenseVoiceSmall 不返回时间戳

## 已废弃的路径（不要用）

| 路径 | 废弃原因 |
|---|---|
| whisper-cpp + large-v3-turbo | 二进制是 CPU-only 编译，50 分钟音频 29 分钟转完；GPU 路径需重编二进制（用户机器缺 CUDA Toolkit） |
| openai-whisper Python | 自动下载 base/small/medium 走国内网速慢；模型文件已被用户清掉 |
| faster-whisper | 缺 `cublas64_12.dll`，只能 CPU 跑，更慢 |
| claude-video-vision gemini-api | Google API 在用户地区/网络下不可用（`User location is not supported`）或 503/429；whisper-transcribe skill 已删 |
| 硅基流动 Gemini | **没有**，硅基流动只跑开源模型（DeepSeek/Qwen/GLM/Llama/Gemma/SenseVoice/FLUX/SDXL） |

## 执行步骤（视频学习标准流程）

> 关键点：MiniMax API 视频理解 = 内部自动多模态融合（画面帧 + 音频波形 + 字幕 + 时间戳联合语义对齐）。**不需要**先抽帧 / 抽音频 / 对齐时间戳，**直接上传整个视频即可**。

### Step 1 — 准备目录 + 下载视频
- 在 `E:\Desktop\video downloading\` 下建子文件夹 `<videoname>/`（slugify 视频名，例：`BV1FyiSBPECo-完整教程50分钟用Claude Code打造你的个人操作系统`）
- 如果是 URL → 用 yt-dlp 或 B 站 API + curl 下载到 `E:\Desktop\video downloading\<videoname>\video.mp4`
- 如果用户已给本地路径 → mv / cp 到上述子文件夹
- `mkdir -p` 前先确认父目录存在

### Step 2 — 路径选择 + 询问范围

**路径自动决策**（按决策表，见上方"路径选择决策树"）：
1. 看标题/主题 → 是否命中内容敏感预判清单
2. `ffprobe` 查时长 → ≥ 10 min / < 10 min
3. 决策结果在 summary.md 顶部"处理说明"段注明（"走 MiniMax 视频分析" 或 "走 SenseVoiceSmall 音频转录"）

**必问用户**（仅范围问题）：
- 跑全视频 / 跑前 N 分钟 / 跳过视频
- 是否需要补充另一条路径的结果（默认不需要，避免重复劳动）

### Step 3 — 视频切段（MiniMax 路径专用，> 10 min 视频已改走 SenseVoiceSmall）

按当前决策树，**≥ 10 min 视频不会走 MiniMax**，所以切段几乎用不到。仅在以下边缘情况执行：
- 用户明确指定走 MiniMax 但视频 > 10 min
- 用 ffmpeg 重编码压缩：`ffmpeg -i video.mp4 -c:v libx264 -crf 28 -preset fast -c:a aac -b:a 64k chunks/chunk_NNN.mp4`
- 按 10 分钟分段（10 min 段压缩后 ~26 MB）

### Step 4 — MiniMax API 上传分析（仅时长 < 10 min + 非敏感视频）

对每段直接 POST 视频 base64 到 API，Prompt 模板：

```
分析这个视频（[时长]分钟），按时间分段总结（每段标 [mm:ss]）。
每段包括：1) 主要内容（结合画面+讲解）；2) 关键事件；3) 演讲主题。
中文回答，最后给"本段主要话题"清单。
```

输出 `E:\Desktop\video downloading\<videoname>\chunks\chunk_NNN_desc.md`（带时间戳的结构化总结）

### Step 5 — SenseVoiceSmall 音频转录（≥ 10 min + 敏感视频默认走这条）

- 跑 `bash transcribe.sh <video.mp4>`（硅基流动 SenseVoiceSmall）
- 输出位置：
  - 中间：`E:\Desktop\video downloading\<videoname>\<原文件名>_sensevoice.txt`
  - **也复制一份到**：`E:\Desktop\me-os\context\video learning\<videoname>\transcript_sensevoice.txt`
- 用途：keyword 检索 / 翻译 / 字幕生成 / 长篇引用

### Step 6 — 合并章节总结（输出到 me-os）
- 合并所有 `E:\Desktop\video downloading\<videoname>\chunks\chunk_NNN_desc.md`
- 输出 **`E:\Desktop\me-os\context\video learning\<videoname>\summary.md`**
- 工具/命令/人名/数字保留原文
- 在 summary.md 顶部注明"原始视频和分段文件位于 `E:\Desktop\video downloading\<videoname>\`"，方便日后回查

### Step 7 — 清理（可选）
- 如果视频学习完成且不需要保留中间产物，可删 `E:\Desktop\video downloading\<videoname>\chunks\*.mp4`
- 保留 `chunk_*_desc.md`（小，几 KB）方便后续修订 summary
- **不删 `video.mp4`**（用户没明确要求删就别删，可能是要重看）

## 一键调用

```bash
# bash / git bash（音频转录，视频分析用主路径 Python 脚本）
bash "E:/Desktop/me-os/skills/video-learning/transcribe.sh" <input>

# Windows cmd
"E:\Desktop\me-os\skills\video-learning\transcribe.bat" <input>
```

## 注意事项
- **路径选择自动判断**（按决策树），但**范围仍需问用户**（全跑 / 前 N 分钟 / 跳过）
- 拿到视频后**先做敏感预判 + 查时长**，不要直接跑 MiniMax（避免 1026 拦截浪费 30-60 秒）
- MiniMax API 按 token 计费，节制使用（默认 10 分钟/段，不要更短）
- SenseVoiceSmall 输出**没有时间戳**，需要时间戳时：
  1. 改用 MiniMax 视频直传（自带时间戳，最优）
  2. ffmpeg 抽静音段（`silencedetect` filter）→ 用静音段切章节
  3. 让 LLM 根据转录文本的语义转折点推断章节边界
- SenseVoiceSmall 中英混排识别率好，纯中文也行
- 输出文件命名要和视频文件夹名一致（避免覆盖）
- summary.md 顶部"处理说明"段必须注明走的是哪条路径，方便日后回查

## 已知坑
- 硅基流动免费档有 RPM 限制（≈1000），别并发
- API Key 在 `.env` 里以裸字符串存放（不是 `SILICONFLOW_API_KEY=...` 格式），脚本里直接 `grep` 提取
- SenseVoiceSmall 单次最长支持 90 分钟音频 / 100MB 文件（实测 91MB / 50 分钟 36 秒转完）
- `E:\Desktop\video downloading\` 不在 me-os 仓库内，**不会被 git 跟踪**（避免 me-os repo 爆炸）

## 相关文件
- 配套脚本：`transcribe.sh` / `transcribe.bat`（同目录）
- API Key 源：`E:/Desktop/me-os/.env` 注释行 "硅基流动" 下面那行
- 旧废弃 skill：`E:/Desktop/me-os/skills/whisper-transcribe/`（已删）

# 完整教程：50 分钟用 Claude Code 打造你的个人操作系统

**作者**：Teresa Torres（产品教练 / 作家 / podcast host of Product Talk）
**原视频**：https://www.bilibili.com/video/BV1FyiSBPECo/
**UP 主**：GoldenSpiderAI（中配翻译版）
**时长**：49 分 42 秒
**转录**：whisper small 模型（GPU，词级时间戳）
**总结生成**：2026-06-23

> ⚠️ 转录质量说明：视频前 30 分钟是中文配音（TTS），small 模型对中文识别较差（乱码/同音错字），后 20 分钟切换到 Teresa 英文原声，转录质量很高。本总结综合了视频描述（精确的章节时间戳）+ 英文转录 + claude-video-vision 帧描述生成。

---

## TL;DR（核心要点 7 条）

1. **Teresa 用 2 个 Claude Code 终端 + 1 个 Obsidian 笔记库管理整个生活事业**（产品教练、写作、研究、行政），不靠花哨工具，靠"上下文沉淀"
2. **每天一条 `today` 指令**：Claude Code 自动扫 Trello 看新卡片 → 抓研究订阅 → 生成当天任务清单（用 Python script 串联）
3. **博文协作模式**：用 Claude Code 的 Plan Mode 一起做大纲 → 研究 → 撰写；Claude 负责研究、SEO、找类比，Teresa 亲自写每个字（拒绝"AI 代笔"），整体效率提升 10 倍
4. **避免 Claude "变笨"的关键**：每段对话结束问一句"你学到了什么该加进 context 文件？" —— 把隐式偏好显式化沉淀
5. **三层 context 系统**（重头戏）：
   - `CLAUDE.md` —— 工作偏好（每次都加载，怎么和 Claude 配合）
   - `LLM context/` 文件夹 —— 业务上下文（公司、受众、差异化、渠道...每个主题一个文件）
   - `index.md` —— 文件索引，告诉 Claude 何时去哪找
6. **不要一次建好所有文件**：Teresa 自己也是迭代搭的，每次发现需要重复解释某事才抽出一个新文件（"如果你发现自己又在解释这件事，停下来，先开个 context 文件"）
7. **$20/月 plan 就够起步**，$100/月是高频用户瓶颈；入门姿势：找重复任务练手，**像委托真人助理那样思考**（先看自己怎么做的 → 录视频 → 写 SOP → 让 Claude 按 SOP 跑）

---

## 工具 / 命令清单

| 工具 / 命令 | 用途 | 出现时间 |
|---|---|---|
| Claude Code（CLI） | 主入口，2 个终端窗口并行 | 全程 |
| Trello | 任务卡片管理（个人/团队） | 03:00 |
| Python script（`generate-daily-files.py`） | 串联 Trello 抓取 + MD 生成的脚本 | 03:00 |
| Obsidian Vault | markdown 笔记库（LLM context 文件夹的家） | 07:00 |
| `CLAUDE.md` | 全局 context（工作偏好，每次会话加载） | 36:00 |
| `LLM context/` 子目录 | 业务上下文文件（target audience / marketing profile / differentiators / company overview / business model 等） | 36:00 |
| `index.md` | context 文件索引（告诉 Claude 何时去哪找） | 36:00 |
| Claude Code Plan Mode | 协作模式（先列大纲 → 确认 → 执行） | 14:00 |
| `$20/月 / $100/月` plan | Claude 订阅档位 | 36:00, 44:00 |
| Lex Fridman podcast "interview me" prompt | 让 Claude 反向采访用户生成 context 文件 | 36:00 |
| Trello checklist SOP | "录视频 → 看视频 → 转 checklist" 的标准流程 | 44:00 |
| producttalk.org | Teresa 的网站（博文 + Claude Code 系列文章） | 44:00 |

---

## 章节大纲（9 章节）

### 01. Teresa 为何用 Claude Code 管理生活 [00:00 - 03:00]

**核心观点**：Teresa 是一名产品教练 + 作家 + podcast host，她仅靠 **2 个 Claude Code 终端 + 1 个 Obsidian 笔记库** 就能管理生活 + 事业。

**演示开场**：Teresa 一打开终端就输入 `today` 指令 —— Claude Code 自动跑 Python script 抓 Trello 新卡片、扫研究订阅、生成当天任务清单。

**她眼中 Claude 的角色**：把 Claude 当成 "$100 月薪员工"，不是工具。

**关键术语**：Trello、Obsidian Vault、Python script、context file、index。

---

### 02. 现场演示：生成每日待办清单的 `today` 指令 [03:00 - 07:00]

**核心观点**：`today` 指令是 Teresa 每天的第一个动作 —— 让 Claude Code 整理当天要做的事。

**演示流程**：
1. 抓 Trello 看是否有新卡片（"anyone on my team has updated Trello"）
2. 跑 Python script（`generate-daily-files.py`）抓取 + 渲染到 markdown
3. 读 MD 文件 → 更新当天任务清单（典型日期如 `Monday, November 10`）
4. 显示每周的任务视图（含 `Code Safety Article` 等实际任务名）

**关键要点**：所有任务自动归档到 Obsidian Vault 的子目录，**每天一份 MD 文件**作为个人操作系统的工作日志。

---

### 03. 与 Claude Code 协作进行任务和创意头脑风暴 [07:00 - 14:00]

**核心观点**：Teresa 把 Claude Code 当作**思考伙伴**，不只是任务执行者。

**典型场景**：
- 给 Claude 一个研究主题 → Claude 反向提澄清问题 → 生成研究简报
- 让 Claude 担任"反对者"角色挑战想法（"Play devil's advocate"）
- 让 Claude 提供多个角度的类比、案例

**与 02 章的区别**：02 是结构化任务自动化，03 是开放式思考协作。

---

### 04. 现场演示：使用计划模式共同撰写博客文章 [14:00 - 21:00]

**核心观点**：Teresa 用 **Claude Code Plan Mode** 写博文，**Claude 做大纲，Teresa 写每个字**。

**Plan Mode 工作流**：
1. 给 Claude 一个博文题目（如"如何用 Claude Code 做竞品分析"）
2. Claude 列出大纲 → Teresa 调整/删减/补充
3. 确认大纲后开始撰写
4. 撰写过程中随时切换 Plan Mode 调整方向

**关键问题**：Claude 会主动问"目标读者是谁？" —— 演示中双方对齐了 audience 定义。

---

### 05. Claude 如何为博客文章进行 SEO 关键词研究 [21:00 - 26:00]

**核心观点**：Claude Code 在 SEO 关键词研究上能替代 Ahrefs / SEMrush 这类付费工具。

**演示流程**：
1. 给 Claude 文章主题 + 目标受众
2. Claude 自动跑关键词扩展（基于训练数据 + 联网能力）
3. 输出关键词矩阵：搜索量、竞争度、长尾变体
4. 给出标题建议（含 SEO 友好的 H1 写法）

**效率对比**：传统 2-3 小时研究 → Claude 协助 15-20 分钟。

---

### 06. Teresa 为何仍坚持亲自撰写每个字（但效率提升 10 倍） [26:00 - 30:00]

**核心观点**：Teresa **拒绝让 Claude 代笔**（"I enjoy writing, I don't want to automate that"），但接受 Claude 做**研究、类比、SEO**等辅助工作。

**哲学**：
- 写作是 Teresa 享受的活动 → 不自动化
- 但写作中的"苦力活"（查资料、找数据、想类比）→ 让 Claude 干
- 整体**效率提升 10 倍**（从 2 天写 9000 词 → 1.5 天写完更长的博文）

**关键区分**：
- ❌ "Automate"（自动化替代） —— 对享受的活动不做
- ✅ "Augment"（增强加速） —— Claude 干苦力，自己干核心

---

### 07. 管理上下文的高级技巧：避免 Claude "变笨" [30:00 - 36:00]

**核心观点**：Claude "变笨"通常不是因为模型问题，而是**上下文被无用信息塞满**。

**两个关键技巧**：

1. **每段对话结束问 Claude 一句**："What did you learn about me? That we should add to a context file."
   - 然后跟 Claude 对话决定加到哪个文件（`CLAUDE.md` 还是某个 LLM context 文件）
   - 不要全塞到 `CLAUDE.md`（每次都加载，会污染全局上下文）

2. **分门别类存 context**：
   - `CLAUDE.md`（working preferences）：怎么和 Claude 配合的偏好
   - `LLM context/`（business info）：业务相关的事实和定位

**金句**："The simplest rule is whenever you find yourself explaining context to Claude, stop and think: am I ever going to have to explain this again? If yes, capture it in a context file."

---

### 08. 三层上下文系统：全局、项目和参考文件 [36:00 - 44:00] ★ 核心章节

**核心观点**：Teresa 的 context 系统分三层，对应不同 scope。

**完整三层结构**：

| 层级 | 路径 / 文件 | 内容 | 加载时机 |
|---|---|---|---|
| **L1 全局** | `~/.claude/CLAUDE.md` | 工作偏好（"Claude 你怎么配合我"） | 每次会话都加载 |
| **L2 业务** | `LLM context/` 子目录 | target audience / marketing profile / differentiators / company overview / business model / channels 等 | 按需检索 |
| **L3 索引** | `index.md` | LLM context 文件的目录（告诉 Claude 何时去哪找） | L2 检索入口 |

**L2 实际文件清单**（Teresa 的真实结构）：
- `target-audience.md`
- `marketing-profile.md`
- `differentiators.md`
- `company-overview.md`
- `business-model.md`
- 各产品/课程的独立文件（如 `story-based-customer-interview-course.md`）

**为什么不塞 `CLAUDE.md`**："Claude wants to jam everything into your CLAUDE.md. You don't want that. That's getting loaded in every conversation."

**index 的作用演示**：
> "If I ask Claude: 'let's work on the landing page for my story-based customer interview course' — it already knows where to find details about this course. It already knows details about my company, my target audience. I don't have to tell any of that stuff."

**Context 文件搭建姿势**（懒人方法）：
1. 不要一次建好所有文件（会很痛苦）
2. 任何时候发现需要重复描述某事 → 停下来
3. 对 Claude 说 "Claude, I need to explain some context to you. Let's capture it in a context file."
4. 让 Claude 反向采访你 → 自动生成 context 文件（"interview me about my business" prompt）

**维护机制**：每段对话结束问 Claude 学到了什么该加进 context 文件 —— 让 Claude 自己判断加到哪。

---

### 09. 轻松入门 Claude Code 的三个建议 [44:00 - 49:42] ★ 收尾金句

**Teresa 给非技术听众的 3 个 tips**：

#### Tip 1: 不要想着一夜搭好
- "You don't have to get here overnight"
- **最简单的规则**：每当你发现自己又在向 Claude 解释某事 → 停下来建个 context 文件
- **最小起步**：如果你工作和生活都用 Claude，建 2 个文件夹（`work/` 和 `personal/`），然后**迭代搭**
- 很多 Teresa 的文件至今还是 stub（占位），知道以后会补

#### Tip 2: 委托姿势 —— 把自己当管理者
- Teresa 有 10 年行政助理配合经验，所以**擅长识别"什么可以委托"**
- 委托成功的关键是**有标准流程**（SOP），不是"hey go do this thing"
- Teresa 的做法：录视频演示自己怎么做事 → 助理看视频 → 转 Trello checklist → 这成为 SOP
- **应用到 Claude**：把 Claude 当"团队里的人" → 先想"如果我委托给真人会怎么做" → 然后给 Claude 同样的指令 + 上下文
- **起步姿势**：每天强制自己想"how can Claude help with this task?"

#### Tip 3: 区分 automate 和 augment
- **Automate**（自动化）：对"我从不享受做的事"（如"send this stupid receipt to my finance system"）→ 完全自动化
- **Augment**（增强）：对"我享受做的事"（如写作）→ Claude 干研究、类比、SEO，自己干核心
- **起点**：不要从"花最多时间的事"开始；从"你今天做的新任务"开始，强制自己问"how can Claude help"

#### 订阅建议
- Teresa 用 $100/月 plan，但**$20/月 plan 也够用**
- 她只在"1 周内既大量 coding 又大量 writing"时才升级
- "you can get pretty far on the $20 plan"

#### 收尾金句
- "Just hire a $100 employee and then get it to help on different things"
- Teresa 接下来会开 **Claude Code Office Hours**（每月一次，帮非技术人入门）
- 详细博文：producttalk.org

---

## 完整时间戳索引

| 时间戳 | 章节 |
|---|---|
| 00:00 | Teresa 为何用 Claude Code 管理生活 |
| 03:00 | 现场演示：`today` 指令生成每日待办清单 |
| 07:00 | 与 Claude Code 协作进行任务和创意头脑风暴 |
| 14:00 | 现场演示：Plan Mode 共同撰写博客文章 |
| 21:00 | Claude 做 SEO 关键词研究 |
| 26:00 | 亲自写每个字，效率提升 10 倍（automate vs augment） |
| 30:00 | 上下文管理高级技巧（避免 Claude 变笨） |
| 36:00 | **三层上下文系统（核心章节）** |
| 44:00 | 入门 3 个 tips |

---

## 关键原声引用（来自英文转录，质量可靠）

> "The simplest rule is whenever you find yourself explaining context to Claude, stop and think about am I ever going to have to explain this context to Claude again? And honestly, the answer is probably yes. So instead of explaining it to Claude, change tasks just for a minute and just be like, Claude, I need to explain some context to you. Let's capture it in a context file."

> "Claude wants to jam everything into your CLAUDE.md. You don't want that. That's getting loaded in every conversation."

> "I don't want to automate writing. I enjoy writing. I don't want Claude to write for me. So I think about how can Claude augment this. What do I do while writing that Claude could accelerate? Well, research and web searches and coming up with alternative analogies."

> "I didn't even start with the things that take the most time. I literally just forced myself all day every day every time I do a new task to think about how can Claude help."

---

## 跟 me-os 项目的关联

| 视频方法论 | me-os 已有的 | me-os 缺什么 |
|---|---|---|
| `CLAUDE.md` 全局工作偏好 | ✅ `instructions/SOUL.md` + `agents/` | 还可以加更细的协作偏好 |
| LLM context/ 业务文件 | ✅ `context/Business.md` + `context/User.md` | **缺索引文件**（`index.md` 告诉 Claude 何时去哪找） |
| Trello + Python 串联 | ❌ | 可考虑加入 routines 调度 |
| 每天 `today` 指令 | ❌ | 可加入 routines/ |
| Plan Mode 协作 | ✅ 这次 plan 就是 Plan Mode | OK |
| 持续 context 沉淀 | 部分有 | 还需更系统的"对话结束问学到了什么"机制 |

**me-os 下一步可借鉴**：
1. 给 `context/` 加一个 `index.md` 索引
2. 在 `routines/` 里加 `daily-today.md` 自动生成每日任务清单
3. 在 `agents/` 里贯彻"automate vs augment"原则（享受的事不自动化，苦力活自动化）

---

## 源文件清单（可回查）

- `video.mp4` (157 MB, 720P) —— 原视频
- `audio.wav` (91 MB, 16kHz mono) —— 音频
- `transcript.srt` (125 KB) —— srt 字幕（词级时间戳，2277 段）
- `transcript.md` (82 KB) —— 可读转录
- `transcript.json` (2.5 MB) —— 完整 JSON（词级时间戳）
- `summary.md` (本文件) —— 章节总结
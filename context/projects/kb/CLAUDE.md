# CLAUDE.md

<<<<<<< HEAD
This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

=======
>>>>>>> 2964963536c405a5c1e680cb009389688d786657
> 每次会话开始时，Claude 应先阅读此文件，再阅读 `KB/index.md`，再开始工作。

---

## 仓库性质

这是一个**知识库管理系统**（Obsidian），不是软件开发项目。核心资产是 `KB/notes/` 下的 Markdown 笔记，不是代码。

---

## 实际目录结构

```
<<<<<<< HEAD
大灿的知识库/
├── CLAUDE.md              ← 本文件
├── raw/                   ← 原始资料层（只读）
│   ├── README.md
│   └── 素材/              ← 文章图片本地存储
├── KB/                    ← 知识库层（Claude 全权维护）
│   ├── index.md           ← 全局内容索引（查询入口）
│   ├── active.md         ← 当前活跃研究/待办
│   ├── recent.md         ← 最近更新（滚动 10 条）
│   ├── log.md            ← 操作日志（统一格式，grep 友好）
│   ├── notes/            ← 核心知识笔记（全放此处，不拆子目录）
│   ├── queue/            ← 候选缓冲（待补充/待审核）
│   ├── inputs/           ← 输入状态（inbox-links / processed-links）
│   ├── reviews/          ← 复盘/废弃记录
│   └── rules/            ← 规则文档（Agent 操作手册）
│       ├── Skill-A-Normalize.md   ← 内容结构化规则
│       ├── Skill-B-QA-Scorecard.md ← 质量打分规则
│       └── Skill-C-Router.md       ← 路由规则
└── karpathy wiki方法论.md ← 参考文档
=======
D:\zhuomian\KB\                    ← 知识库根目录
├── CLAUDE.md                      ← 本文件（项目级配置）
├── skills/                        ← Claude skills 插件
├── Clippings/                     ← 收藏夹
├── DocWen_v0.8.1.20260306.2_win/ ← DocWen 配置
└── KB/                            ← 知识库层（Claude 全权维护）
    ├── index.md                   ← 全局内容索引（查询入口）
    ├── active.md                  ← 当前活跃研究/待办
    ├── recent.md                  ← 最近更新（滚动 10 条）
    ├── recent/                    ← 归档的最近更新
    ├── log.md                     ← 操作日志（统一格式，grep 友好）
    ├── user.md                    ← 用户档案（张业灿）
    ├── notes/                     ← 核心知识笔记（全放此处，不拆子目录）
    ├── queue/                     ← 候选缓冲（待补充/待审核）
    ├── inputs/                    ← 输入状态（inbox-links / processed-links）
    ├── reviews/                   ← 复盘/废弃记录
    └── rules/                     ← 规则文档（Agent 操作手册）
        ├── Skill-A-Normalize.md
        ├── Skill-B-QA-Scorecard.md
        ├── Skill-C-Router.md
        ├── KB-知识库管理系统-v2.md
        └── agent-work-standards-v1.md
>>>>>>> 2964963536c405a5c1e680cb009389688d786657
```

---

## 笔记类型（YAML frontmatter）

所有笔记使用统一 frontmatter，`type` 字段区分：

| type | 说明 | 示例 |
|------|------|------|
| `concept` | 技术概念、方法论 | "低空经济"、"科技招商" |
| `entity` | 产品/工具/人/公司 | "黄石市"、"创新发展中心" |
| `article` | 原始资料摘要 | 来源摘要页 |
| `source` | 原始资料原文 | 政策原文 |
| `insight` | 洞察、经验 | 临时记录 |
| `project` | 项目研究 | 临时记录 |
<<<<<<< HEAD
=======

所有笔记放在 `KB/notes/`，用 frontmatter `type` + index.md 分类索引。
>>>>>>> 2964963536c405a5c1e680cb009389688d786657

---

## 核心工作流

### Ingest（入库）

**触发**：用户说"存一下"、"帮我记录这个链接"、"走内容消化流程"，或直接发送链接要求处理。

```
Step 1: 追加 URL 到 KB/inputs/inbox-links.md（对话式）
Step 2: web_fetch 抓取内容
Step 3: 按 Skill-A 结构化 → 标准 YAML frontmatter
Step 4: 按 Skill-B 评分 → verdict: keep(≥18) / queue(12-17) / discard(<12)
Step 5: 按 Skill-C 路由落盘
Step 6: 更新 processed-links.md
Step 7: 交叉链接（Crosslink）- 关键词完全匹配已有笔记则双向关联
Step 8: 更新 index.md + recent.md + log.md
```

### Query（查询）

```
Step 1: 读 KB/index.md 定位相关页面
Step 2: 深入阅读具体笔记
Step 3: 综合多篇笔记回答，标注来源
Step 4: 综合 ≥3 篇产生新洞察 → 列入反写候选（不自动写回）
```

### Lint（健康检查）

**触发**：每周执行一次，或用户说"检查健康"。

**6 项检查**：矛盾检测、孤立页面、缺失页面、过时内容、反写候选、规则健康度（>30天未更新）。

---

## 自主权边界

### Agent 可自主执行
- 读 KB 任何文件
- Ingest 入库（用户明确说"存"时）
- Lint 检查（用户说"检查"或每周定时）
- Crosslink 交叉链接（Ingest 时自动）

### Agent 必须先询问用户
- 删除任何 KB 文件
- 归档页面
- 批量修改笔记
- 创建汇总页
- 修改 rules/ 规则文件

---

## 文件命名约定

| 类型 | 格式 | 示例 |
|------|------|------|
| 笔记 | `YYYY-MM-DD-主题-note.md` | `2026-04-28-低空经济-note.md` |
| 候选 | `YYYY-MM-DD-主题-queue.md` | `2026-04-28-待补充-queue.md` |
| 规则 | `Skill-X-名称.md` | `Skill-A-Normalize.md` |

---

## 日志格式（log.md）

```markdown
## [YYYY-MM-DD] ingest | 标题
## [YYYY-MM-DD] lint | 第N次周检
## [YYYY-MM-DD] schema-update | 说明
```

---

<<<<<<< HEAD
*Schema 版本：v2.0 — 2026-04-29*
=======
## 重要约定

- **不重复交叉链接** — 已链接的不要重复添加
- **对话式 Ingest 必须更新 processed-links.md** — 避免重复处理
- **rules/ 文件修改需先询问用户** — 影响所有 Agent
- **user.md** — 用户档案，记录当前用户信息

---

## 用户信息

- **姓名**：张业灿
- **单位**：黄石市创新发展中心
- **科室**：科技招商科
- **职责**：科技招商、项目跟踪、未来产业大赛组织

---

*Schema 版本：v2.3 — 2026-05-20*
>>>>>>> 2964963536c405a5c1e680cb009389688d786657

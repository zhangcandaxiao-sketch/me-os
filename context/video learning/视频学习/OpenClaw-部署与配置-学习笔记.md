# OpenClaw 部署与配置完全指南

- **视频 ID**: 2045677492036673536
- **来源**: X (Twitter) 平台
- **内容概要**: OpenClaw 部署、飞书集成、Agent 配置、能力扩展与记忆治理
- **学习时间**: 2026-05-23

---

## 核心内容

### 1. OpenClaw 简介

OpenClaw 是一个可将 AI Agent 接入多种消息平台（飞书、Telegram、Discord 等）的框架，核心价值：

- **跨平台接入**：支持 20+ 消息渠道
- **多 Agent 管理**：每个 Agent 独立运行、自定义角色
- **Skills 扩展**：社区 10000+ 开源 Skills
- **浏览器自动化**：内置 Playwright + CDP 控制

### 2. 安装与快速配置

**安装命令**：
```bash
# MacOS/Linux
curl -fsSL https://openclaw.ai/install.sh | bash

# Windows
iwr -useb https://openclaw.ai/install.ps1 | iex
```

**引导配置流程**：
1. 选择 QuickStart（快速启动）
2. 配置自定义 API 厂商（支持 OpenAI / Anthropic 兼容接口）
3. 填写 API Base URL（如 `https://api.amux.ai/v1`，注意要带 `/v1`）
4. 粘贴 API Key
5. 选择端点兼容性（OpenAI / Anthropic）
6. 填写 Model ID（如 `gpt-5.4`）
7. 配置消息频道（飞书/Telegram/Discord 等）
8. 启用 Hooks（推荐勾选 boot-md、bootstrap-extra-files、session-memory）

**Webhook vs WebSocket**：飞书推荐使用 WebSocket 长连接模式。

### 3. 工作目录结构

```
~/.openclaw/
├── openclaw.json          # 主配置文件
├── workspace/             # Agent 工作区（AGENTS.md、SOUL.md、USER.md 等）
├── agents/                # 各 Agent 的状态配置和会话记录
├── logs/                  # 运行日志
├── browser/               # 浏览器自动化数据
├── extensions/           # 扩展插件
├── feishu/                # 飞书机器人配置
└── identity/              # 身份认证材料
```

**工作区核心文件**：
| 文件 | 作用 |
|------|------|
| `AGENTS.md` | Agent 岗位说明书（核心） |
| `SOUL.md` | Agent 气质和价值观 |
| `USER.md` | 用户画像和偏好 |
| `IDENTITY.md` | Agent 对外身份 |
| `TOOLS.md` | 工具清单和边界 |
| `HEARTBEAT.md` | 心跳机制/自检规则 |
| `BOOTSTRAP.md` | 冷启动初始化说明 |
| `memory/` | 日常记忆（YYYY-MM-DD.md） |
| `MEMORY.md` | 长期记忆 |

### 4. 飞书机器人接入

**Step 1**：飞书开放平台创建企业自建应用，获取 App ID 和 App Secret

**Step 2**：服务器配置
```bash
openclaw channels add
# 选择 Feishu/Lark → 本地插件 → 粘贴 App Secret → 粘贴 App ID
# 选择 WebSocket 模式 → 国内飞书域名 → 白名单策略
```

**Step 3**：飞书控制台配置
- 权限管理：批量导入所需 scope JSON
- 开启机器人能力
- 事件订阅：选择长连接接收事件，添加"接收消息"事件
- 创建版本并发布

### 5. 浏览器自动化配置

```bash
# 安装 Chrome
wget https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
sudo dpkg -i google-chrome-stable_current_amd64.deb
sudo apt-get install -f

# 配置 OpenClaw 使用浏览器
openclaw config set browser.enabled true --json
openclaw config set browser.executablePath "/usr/bin/google-chrome-stable"
openclaw config set browser.headless true --json
openclaw config set browser.noSandbox true --json
openclaw config set browser.defaultProfile "openclaw"

# 重启网关并启动浏览器
openclaw gateway restart
openclaw browser --browser-profile openclaw start
openclaw browser --browser-profile openclaw open <URL>
openclaw browser --browser-profile openclaw screenshot
```

### 6. Agent 联网搜索扩展

内置 Web_Search 依赖 Brave API（收费），推荐替代方案：

| Skill | 来源 | 特点 |
|-------|------|------|
| tavily-search | ClawHub | 每月 1000 次免费搜索 |
| multi-search-engine | ClawHub | 多搜索引擎免费聚合 |
| searxng (自部署) | GitHub | 完全免费，元搜索引擎 |

**安装流程**：通过提示词让 Agent 自动安装 Skills 并更新 TOOLS.md

### 7. Agent 自我提升技能

推荐安装 **self-improving-agent**：
- 记录错误和纠正到 `.learnings/` 目录
- 逐步将有效经验提升到 SOUL.md / AGENTS.md / TOOLS.md
- 构建"失败记录 + 经验积累 + 规则晋升"机制

### 8. 记忆治理方案

**四类记忆增强方案**：

| 方案 | 优点 | 缺点 |
|------|------|------|
| 单文件增强（MEMORY.md） | 简单零成本 | 文件膨胀后难查找 |
| 自动记忆管理 | 自动压缩归档 | 模型判断"重要性"不可控 |
| 日志流 + 检索 | 实现简单 | 非结构化，噪音多 |
| 外接完整记忆系统 | 能力更强 | 接入成本高 |

**检索层选择**：
- SQLite：轻量级本地索引
- LanceDB：向量语义召回
- QMD：BM25 + 向量 + Reranking 混合检索

**建议**：先用默认 Markdown 方案跑起来，遇到问题再针对性升级。

### 9. 工作区备份（GitHub）

```bash
# 生成 SSH Key
ssh-keygen -t ed25519 -C "邮箱"

# 配置 Git
git config --global user.name "GitHub用户名"
git config --global user.email "邮箱"

# 推送到 GitHub
git remote add origin git@github.com:用户名/仓库名.git
git branch -M main
git push -u origin main
```

**自动提交**：在 AGENTS.md 中添加每轮修改后自动提交推送的提示词。

---

## 关键洞察

1. **OpenClaw = Agent + 消息渠道**：不是替代 Claude Code，而是给它接上"耳朵和嘴巴"

2. **飞书接入的关键**：选择 WebSocket 长连接 + 白名单策略 + 正确配置权限 JSON

3. **Skills 是能力扩展的核心**：联网搜索、记忆治理、自我提升都依赖 Skills

4. **记忆治理要渐进**：先用简单方案，跑起来后再根据真实问题升级

5. **工作区备份是刚需**：防止 Agent"发疯"或需要迁移时丢失配置

---

## 可行动项

- [ ] 了解 OpenClaw 官方文档和 ClawHub Skills
- [ ] 如果需要多消息渠道接入，考虑使用 OpenClaw
- [ ] 参考记忆治理方案优化当前 KB 系统的结构

---

*学习笔记由 Claude Code 自动生成*
# night-dreaming (v2)

每天 00:00 把昨天的 `memory/daily/{yesterday}.md` 提炼为结构化长期记忆，维护 `memory/LONG-TERM.md` 主题知识库 + 生成每日总结报告。node-cron 调度，PM2 进程管理，开机自动补齐漏跑日期。

> 自 2026-06-11 起升级为 6 步流水线版（v2），解决"杂乱堆砌 / 记忆错误 / 记忆过时"三个核心问题。

## 6 步流水线

| Step | 名称 | 实现层 | 产出物 |
|---|---|---|---|
| 1 | clean | 规则（按 AUTO_SECTION 切段、去重、过滤<20 字段） | `out/{date}/01-cleaned.md` |
| 2 | topify | LLM #1（JSON 输出，分类到 5 类） | `out/{date}/02-topics.json` |
| 3 | conflict | LLM #2（新片段 + 候选主题段 → 冲突 JSON） | `out/{date}/03-conflicts.json` |
| 4 | merge | LLM #3（输出 create/update/supersede/pending/ignore 决策） | `out/{date}/04-merged.json` |
| 5 | store | 规则代码（原子重写 LONG-TERM.md 主题段） | `memory/LONG-TERM.md` 变更 |
| 6 | report | 规则代码（从中间产物拼装 5 段报告） | `memory/daily/{date}-summary.md` |

**耗时**：3 次 LLM × ~25s = ~75s。任一步失败 → `status: partial`，下次启动从断点续跑。

## LONG-TERM.md 新结构

保留单文件，内部分两段：

1. **每日变更流**（H1 之后，按时间倒序，每天一段结构化变更条目）
2. **主题知识库**（按类型分组：preferences / capabilities / projects / methodology / open-questions）

主题段格式：
```markdown
<a id="clippings-path"></a>
#### clippings-path (v2 · active · 2026-06-10)

**类型**: preference
**置信度**: high
**主题**: 飞书图片保存路径
**当前内容**: 路径必须是 `E:\Desktop\大灿的知识库\Clippings`，原文直存
**最近证据**: 2026-06-10

**变更日志**:
| 日期 | 版本 | 旧 | 新 | 原因 |
|---|---|---|---|---|
| 2026-06-08 | v1 | (新建) | 路径 kb/Clippings | 用户首次明确 |
| 2026-06-10 | v2 | 路径 kb/Clippings | 路径 E:\Desktop\大灿的知识库\Clippings | 用户纠正 |

**待确认**: 空

---
```

superseded 段保留作历史，状态标 `(vN · superseded · date)`。

## 冲突检测判定规则

| 严重度 | 建议动作 | 后续 |
|---|---|---|
| high + 事实错误 | `immediate-fix` | 主题段覆写，旧版本标 superseded |
| high + 观点/偏好变更 | `supersede` | 新主题段 version+1，旧主题段 status=superseded |
| medium + 含义模糊 | `mark-pending-verify` | 主题段 status=pending-verify，append "## 待确认" 段 |
| low + 时序不同步 | `ignore` | 不写 |
| none | `reinforce` | 更新 `最近证据` 日期 |

## 快速开始

```bash
# 语法检查
node --check night-dreaming.js

# 立即跑一次 catch-up（不动 PM2 进程，跑完退出）
node night-dreaming.js --test

# 强制重跑昨天
node night-dreaming.js --force-yesterday

# PM2 启动
pm2 start night-dreaming-ecosystem.config.cjs
pm2 list

# 开机自启（一次性）
pm2 save
pm2-startup install
```

## cron 转发

`.claude/scheduled_tasks.json` 调度的脚本名是 `nightly-compress.js`（历史遗留）。已建 `nightly-compress.js` 作为转发脚本，等价于 `night-dreaming.js`。

## 状态查看

```bash
cat .state.json
pm2 logs night-dreaming --lines 50
```

## 文件清单

| 文件 | 作用 |
|---|---|
| `night-dreaming.js` | 主脚本（orchestrator） |
| `night-dreaming-ecosystem.config.cjs` | PM2 配置 |
| `nightly-compress.js` | cron 转发脚本 |
| `.state.json` | 运行时生成：进度 + 错误 + pipeline-state |
| `night-dreaming-out.log` | 运行时生成：stdout |
| `night-dreaming-err.log` | 运行时生成：stderr |
| `out/{date}/` | 流水线中间产物 |
| `lib/call-llm.js` | LLM 调用 + .env 解析 |
| `lib/clean.js` | Step 1 清洗过滤 |
| `lib/topify.js` | Step 2 主题分类 |
| `lib/conflict.js` | Step 3 冲突检测 |
| `lib/merge.js` | Step 4 关联进化 |
| `lib/store.js` | Step 5 结构化存储 |
| `lib/report.js` | Step 6 每日总结报告 |
| `lib/state.js` | 状态管理 |
| `lib/prompts.js` | 集中管理所有 LLM prompt 模板 |

## 故障排查

| 现象 | 原因 | 修复 |
|---|---|---|
| LLM HTTP 401 | `MINIMAX_API_KEY_49` 失效 | 检查 .env，重启 PM2 |
| LLM HTTP 404 | 端点变了 | 检查 `ANTHROPIC_BASE_URL_2` |
| LLM 超时 | 网络/代理 | 检查代理，`LLM_TIMEOUT_MS=90000` |
| 主题被重复创建 | topify LLM 漂移（id 不复用） | 手动合并 + 在 store.js 强制降级 create→update |
| 主题版本倒退 | merge 决策给了更小 new_version | 已在 store.js 强制 max(决策, 旧+1) |
| 重复追加 | .state.json 损坏 | `pm2 stop` → 删 .state.json → `pm2 start` |
| PM2 进程消失 | pm2 启动项丢失 | `pm2 save` + `pm2-startup install` |

## 兜底机制

如果 step 2（topify）或 step 3（conflict）LLM 调用全部失败，自动 fallback 到原 4 段 prompt 走老路径，保证不丢数据。

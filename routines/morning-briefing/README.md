# morning-briefing

每天 08:00 自动把昨天的每日记忆 + 长期记忆分析，生成单段式早报（昨日总结：sessions/rounds 指标 + per-session 摘要），通过 MetaBot 推送到飞书"飞书机器人"。

## 启动

```bash
cd E:/Desktop/me-os/routines/morning-briefing
pm2 start morning-briefing-ecosystem.config.cjs
pm2 save
```

## 手动调试

```bash
# 干跑：生成早报到 out/last-dry-run.md，不发飞书
node morning-briefing.js --dry-run

# 真发：立即生成昨日早报并推送飞书
node morning-briefing.js --test-now

# 补发：清掉 state 里昨日记录，重新生成并标记"【补发】"
node morning-briefing.js --force-yesterday
```

## 状态

```bash
cat .state.json
# lastSentDate: 最后成功推送的日期
# history: 推送过的日期列表
# lastRunAt: 最后一次运行时间（ISO）
# lastError: 最后一次错误（如有）
```

## 故障排查

1. 查 `morning-briefing-err.log`
2. 查 `.state.json.lastError`
3. 飞书推送失败时，生成的早报会备份到 `failures/{date}.md`
4. 确认 `curl -s http://localhost:9100/health` 返回 200（MetaBot 在线）
5. 确认 `.env` 里 `MINIMAX_API_KEY_49` / `ANTHROPIC_BASE_URL_2` 已配置

## 依赖

- Node 18+（内置 fetch）
- `node-cron@3.0.3`（在 `routines/node_modules/`，无需新装）
- MetaBot 在 `localhost:9100` 运行（PM2 管理）
- 飞书机器人 `飞书机器人` 在线

## 文件结构

```
morning-briefing/
├── morning-briefing.js                      # 主脚本
├── morning-briefing-ecosystem.config.cjs    # PM2 配置
├── .state.json                              # 状态（gitignore）
├── README.md
├── out/                                     # dry-run 输出
└── failures/                                # 飞书推送失败的备份
```

## 行为说明

- **幂等**：同一日期不会重复推送（检查 `history`）
- **补发**：启动时检查 `lastSentDate`，自动补齐 [lastSentDate+1, 昨天] 区间
- **失败不崩**：LLM 或飞书推送失败会记 `lastError`，下次启动 catch-up 重试
- **本地备份**：飞书推送失败的早报会写到 `failures/{date}.md`，不会丢
- **周末也推**：用户说"每天早上8:00"，周末也照常（daily 可能为空，但 LONG-TERM 模式分析依然有效）

## 关联文件

- 输入：`memory/daily/{yesterday}.md` + `memory/LONG-TERM.md`（只读）
- 模板：仿照 `routines/night dreaming/night-dreaming.js` 风格
- MetaBot API 参考：`context/projects/ai-news-digest/src/notifier.ts`

## 模板示例

```
**☀️ 早报 · 2026-06-15**

**📋 昨日总结**
4 sessions · 69 轮对话 · 时段 08:01–23:54

- Session dd93 (08:01, 36 轮)：图片归档 + 早报补发
- Session e6ad (21:39, 6 轮)：trendrader 调研 + 节气改名
- Session 16ab (13:28, 24 轮)：路径切换 + 闲鱼抓取
- Session e0be (23:54, 3 轮)：werss 400 排查 + 推送
```

要点：
- 顶部 `4 sessions · N 轮对话 · 时段 HH:MM–HH:MM` 由 JS 用正则从 `memory/daily/{date}.md` 解析 `Session <id> @ <HH:MM> — ... · 共 <N> 轮` 行**确定性算出**，不交给 LLM，避免数错
- 每行 per-session 摘要由 LLM 从 daily 文件的 AUTO_SECTION 叙述里提取，控制在 8-15 字
- 无 daily 时指标条渲染为 `0 sessions · 0 轮 · 无活动`

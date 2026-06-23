# 理论创新学习 Agent

工作区间：`agent/理论创新学习/`

定位：黄石市创新发展中心科技招商科科员的助手。每天自动跟踪上级单位（国家、湖北省、武汉市）的微信公众号，过滤无关内容，提炼出对写材料有用的最新表述、黄石权威数据、最新提法。

---

# 目录

```
agent/理论创新学习/
├── soul.md                    Agent 人设
├── theo-rss-fetcher.py        Python 抓取脚本（拉 WeRSS → Output/raw/）
├── theo-digest.js             Node.js 整理脚本（送 LLM 提炼 → Output/digest/）
├── theo-feedback.js           反馈解析脚本（用户 👍/👎 → state.feedback）
├── ecosystem.config.cjs       PM2 配置
├── package.json               Node 依赖（占位，复用 routines/morning-briefing 的 node_modules）
├── .state.json                运行时状态（mpNames 缓存 + processedFiles + feedback）
├── Output/
│   ├── raw/<YYYY-MM-DD>/      抓取的原始 md
│   ├── digest/<YYYY-MM-DD>.md 每日提炼日报
│   ├── processed/<YYYY-MM-DD>/ 已处理（推送成功）的原始 md
│   └── failures/              推送失败的备份（阶段 3 才用）
└── logs/                      运行日志
```

---

# 快速开始

## 阶段 1：跑通抓取 + 提炼（手动）

```bash
cd "E:/Desktop/me-os/agent/理论创新学习"

# 1. 首次跑：清 state，从 now-3d 窗口抓取
rm -f .state.json
PYTHONIOENCODING=utf-8 python theo-rss-fetcher.py

# 2. 提炼（送 LLM 过滤 + 一文一纪要）
node theo-digest.js

# 3. 看日报
cat Output/digest/$(date +%Y-%m-%d).md
```

## 调试选项

```bash
# 干跑 fetcher：不写文件、不更新 state
PYTHONIOENCODING=utf-8 python theo-rss-fetcher.py --dry-run

# 干跑 digest：不移动 raw 文件、不更新 state、preview digest
node theo-digest.js --dry-run

# 只跑 fetcher 不整理
node theo-digest.js --fetch-only

# 自定义首次窗口（默认 3 天）
PYTHONIOENCODING=utf-8 python theo-rss-fetcher.py --window-days 7
```

## 阶段 2：反馈机制

```bash
# 在对话里跟 agent 说：
#   👍 "这篇有用" / "X 记下来"
#   👎 "这篇不要" / "类似 X 的别再提"
# agent 会调 theo-feedback.js 更新 state.feedback
# 下次跑 theo-digest.js 时 LLM 会参考 state.feedback 做判断
```

手动触发反馈（一般 agent 会自动调用，调试时手动跑）：

```bash
node theo-feedback.js "那篇 LV 鸵鸟皮包的不要了，都是消费八卦"
node theo-feedback.js "一周播报第119期很有用，把'先投后股'记下来"
```

## 阶段 3：飞书 WebHook 推送（待实施）

```bash
# .env 加：
# FEISHU_THEO_WEBHOOK_URL=https://open.feishu.cn/hook/xxxxx

# theo-digest.js 末尾加 WebHook POST 段（参考 routines/morning-briefing 的 sendToFeishu）
```

---

# 自动化调度（PM2）

阶段 1 不开 PM2，先手动跑通流程。

确认抓取 + 提炼 + 反馈机制都跑通后启动 PM2：

```bash
cd "E:/Desktop/me-os/agent/理论创新学习"
pm2 start ecosystem.config.cjs
pm2 save
pm2 logs theo-digest
```

每天 07:30（本地时区）自动跑。

---

# 状态文件（.state.json）

```json
{
  "lastProcessedAt": "2026-06-15T23:45:00+08:00",  // 增量抓取窗口起点
  "lastSentDate": null,                            // 阶段 3 才用
  "lastError": null,
  "lastRunAt": "2026-06-16T00:48:03+08:00",
  "mpNames": {                                     // 公众号名缓存
    "MP_WXS_3089340324": "湖北日报",
    "MP_WXS_3539508936": "武汉科技创新"
  },
  "processedFiles": ["2026-06-15/xxx.md", "..."],   // 已处理的 raw .md
  "history": [],                                   // 已推送的日报日期
  "feedback": {
    "liked": {"mp_ids": [], "keywords": [], "patterns": [], "examples": []},
    "disliked": {"mp_ids": [], "keywords": [], "patterns": [], "examples": []},
    "lastUpdated": null
  }
}
```

清空 state.json = 重新从零开始（首次跑会拉最近 3 天）。

---

# 复用代码

- `E:/Desktop/me-os/routines/rss_to_md.py` 的 `TextExtractor` / `html_to_text` — fetcher 直接 import
- `E:/Desktop/me-os/routines/morning-briefing/morning-briefing.js` 的 `loadDotEnv` / `callLLM` 模式 — digest 整段复制

---

# 已知限制

- WeRSS `/rss/all` 当前只合并了用户已配置公众号的最近文章，调研时只看到 2 个公众号（湖北日报、武汉科技创新）。如果 WeRSS 配置了更多公众号尚未抓取到，启动后会逐步覆盖。
- 公众号名从 `/rss/<mp_id>` 单独 feed 拿，首次发现时调用一次（缓存到 state.mpNames）。
- LLM 提炼的 useful 判断基于 prompt 规则 + state.feedback——用户给的反馈越多，过滤越准。

---

# 故障排查

1. **fetcher 报 "fetch /rss/all failed"**：WeRSS 不在线，访问 http://localhost:8001 看页面
2. **digest 全是 useful=false**：prompt 太严，state.feedback.disliked 太多，或 LLM 返回格式异常
3. **JSON 解析失败**：已在 parseLLMJson 里加了正则兜底；如果仍失败，看 logs/theo-digest-err.log
4. **中文乱码**：Windows cmd 默认 GBK，跑 Python 时加 `PYTHONIOENCODING=utf-8`

---

# 关联

- 工作区间根：`agent/claude.md`
- 用户偏好：`context/User.md` / `CLAUDE.md`
- 记忆规则：`memory/agent-workspace-organization.md` / `memory/MEMORY.md`

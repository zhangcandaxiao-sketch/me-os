# save session / summarize-worker

Stop hook → 后台摘要异步架构。

## 架构

```
Stop hook (用户级, ~/.claude/settings.json)
    │
    └─→ Python 派发器 save_session_summary.py（< 200ms）
          ├─ 读 stdin JSON 拿 transcript_path / session_id / cwd
          ├─ 写任务到 queue/{session_id}.json
          └─ 立即返回 systemMessage 退出

PM2 守护 summarize-worker.js
    │
    └─→ fs.watch queue/ 监听任务
          ├─ 读 transcript 提取 Q&A（去重 + 跳系统消息）
          ├─ 调 LLM（ANTHROPIC_BASE_URL_2 + MINIMAX_API_KEY_49）生成真摘要
          ├─ 写入 memory/daily/{date}.md 按 session 追加段
          └─ LLM 失败 → 兜底写入 Q&A 原文，绝不丢数据
```

## 关键设计

- **Stop hook 不阻塞**：派发器只写 queue 文件，立即返回。LLM 跑 90s 也不影响 Claude。
- **transcript 精确定位**：用 stdin 传入的 `transcript_path`，不用 mtime 找最新。
- **多项目/同日多次不互覆盖**：用 `session_id` 作为 queue 文件名；daily.md 按 session 追加独立段（marker `<!-- AUTO_SECTION_BEGIN_{session_id} -->` / `<!-- AUTO_SECTION_END_{session_id} -->`）。
- **零新 npm 依赖**：用 Node 18 内置 `fetch` + `fs.watch`。
- **LLM 失败兜底**：写 Q&A 原文 + 警告行，绝不丢数据。
- **SOCKS 代理避坑**：fetch 不读 `ALL_PROXY=socks5://...`，只走 `ANTHROPIC_BASE_URL_2` 出网，跟 `night-dreaming.js` 同样的成功模式。

## 文件清单

| 文件 | 作用 |
|---|---|
| `save_session_summary.py` | Stop hook 派发器（极简） |
| `summarize-worker.js` | 后台 worker，PM2 守护 |
| `ecosystem.config.cjs` | PM2 配置 |
| `queue/` | 任务队列目录（运行时） |
| `.state.json` | 处理历史（运行时） |
| `summarize-worker-{out,err}.log` | PM2 日志（运行时） |

## 启动

```bash
cd "E:/Desktop/me-os/routines/save session"
pm2 start ecosystem.config.cjs
pm2 save           # 持久化进程列表
pm2 startup        # 开机自启（按提示执行生成的命令）
```

## 运维命令

```bash
# 看状态
pm2 status

# 看日志
pm2 logs summarize-worker
pm2 logs summarize-worker --err   # 只看错误

# 重启
pm2 restart summarize-worker

# 停止 / 删除
pm2 stop summarize-worker
pm2 delete summarize-worker

# 单次测试（不走队列，直接处理指定 transcript）
node summarize-worker.js --test "C:/path/to/transcript.jsonl" [session_id] [cwd]
```

## 故障排查

| 现象 | 检查 |
|---|---|
| Stop 触发但 daily 没新内容 | `pm2 status` 是否 online；`pm2 logs summarize-worker --err` |
| queue 任务堆积 | 看 err log；常见是 LLM 调用超时（90s）或网络问题 |
| daily 出现 "⚠️ LLM 摘要失败" | LLM 真的挂了，看 err log 抓根因；**Q&A 原文已写入，不会丢数据** |
| 重复段（同一 session 多次写） | session_id 相同会替换原段（marker 定位）；不同 session 追加不同段 |
| hook 没触发 | `cat ~/.claude/settings.json` 看 `Stop` 段是否在；路径用 `/` 不用 `\` |

## 验证清单

实施完成后：

1. `python -m py_compile "E:/Desktop/me-os/routines/save session/save_session_summary.py"`
2. `node --check "E:/Desktop/me-os/routines/save session/summarize-worker.js"`
3. 派发器单测：
   ```bash
   echo '{"session_id":"test-001","transcript_path":"C:/Users/16008/.claude/projects/E--Desktop-me-os/<某 transcript>.jsonl","cwd":"E:/Desktop/me-os"}' \
     | python "E:/Desktop/me-os/routines/save session/save_session_summary.py"
   ```
4. Worker 单测：
   ```bash
   node "E:/Desktop/me-os/routines/save session/summarize-worker.js" --test "<transcript.jsonl>" test-001 "E:/Desktop/me-os"
   ```
5. PM2 拉起：
   ```bash
   cd "E:/Desktop/me-os/routines/save session" && pm2 start ecosystem.config.cjs
   ```
6. 端到端：重启 Claude Code，做几次问答，退出，等 5s，看 `memory/daily/{today}.md` 是否有新段。

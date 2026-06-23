# 分享子流程

本 skill 的 Phase 2（串行分享）调用 `opencli quark share` adapter（个人 override，位于 `~/.opencli/clis/quark/share.js`）。

## 调用模板

```bash
cd "C:/Users/16008/AppData/Roaming/npm/node_modules/@jackwener/opencli" && \
  node dist/src/main.js quark share "$TODAY/<saved-folder-name>" -f json
```

**关键**：路径不带前导 `/`（Windows + git bash 陷阱）。`$TODAY/<name>` 形式即可，例如 `2026-06-23/【政治常识】2027国省事考小黑政治理论常识全家桶【国省考】⭐⭐⭐`。

文件夹名可能含 `【】` 中文括号、`⭐` emoji、空格——bash 必须单引号包裹整个路径。

## 预期输出

```json
{
  "pwd_id": "dd4ecc80499b",
  "share_url": "https://pan.quark.cn/s/dd4ecc80499b",
  "expired_at": "2099-12-31 16:00:00"
}
```

字段说明：
- `pwd_id`：公开分享 ID，12 个十六进制字符（如 `dd4ecc80499b`）
- `share_url`：完整分享 URL，格式固定 `https://pan.quark.cn/s/<pwd_id>`
- `expired_at`：过期时间戳，永久时显示 `2099-12-31 16:00:00` 左右（夸克把"永久"映射到 `~4102416000000ms = 2100 年附近`，`utils.formatDate` 转 UTC 后显示为 2099-12-31）

## 串行的原因（必须理解）

opencli 走全局 daemon + 单一 Browser Bridge profile。share 命令需要驱动浏览器完成登录态请求：

- **浏览器焦点切换抖动**：5 个并发 share 频繁切换 tab，每个 share 写到一半被打断
- **cookie 上下文**：理论上 `page.evaluate(fetch(...))` 隔离，但实测 race condition ~30%
- **save_count 等 polling 状态机**：多个 share 同时 poll /task 端点时会相互干扰

实测结论：5 个并发 share 出现 ~30% 失败率；串行 0 故障。

share 单条 ~3-5s，10 条串行 30-50s，可以接受。

**所以不要为 share 起 subagent。** subagent 仅用于 save 阶段。

## 与 save.js 的衔接

```
Phase 1 (save)   → 内部 task_id, success
Phase 1.5 (ls)   → 子文件夹 name（含形近字混淆）
Phase 2 (share)  ← name → 公开 pwd_id + share_url
```

注意：share 不能直接吃 fid，必须吃 name（路径形式）。这就是 Phase 1.5 必须 ls 的原因——拿到所有新增子文件夹的实际显示名。

## 失败模式

| 症状 | 原因 | 处理 |
|---|---|---|
| `Folder "D:" not found in "D:/Git/..."` | 路径带了前导 `/` | 去掉前导 `/`，改用 `2026-06-23/<name>` 形式 |
| `AuthRequiredError` | Browser Bridge cookie 失效 | 暂停，建议 `opencli doctor` 后人工登录 |
| `share task did not return share_id` | 夸克服务端偶发问题 | 重试一次；连续 2 次失败跳过该条 |
| `CommandExecutionError` | 通用服务端错误 | 看 stderr 详细原因 |
| 返回 share_url 但浏览器打不开 | share.js 适配漂了（夸克 API 改版） | 回来排查，需重新抓包 |
| `EmptyResultError` (folder not found) | ls 拿到的 name 与 share 输入不一致 | 检查 ls 输出，核对形近字 |

## 复用参考

- adapter 源码：`~/.opencli/clis/quark/share.js`
- 端点文档：`~/.opencli/sites/quark/notes.md`
- endpoint 库存：`~/.opencli/sites/quark/endpoints.json`
- fixture 种子：`~/.opencli/sites/quark/verify/share.json`
- adapter 文档（我们写的 opencli-adapter-author skill）参考运行时约束
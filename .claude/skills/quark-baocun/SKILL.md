---
name: quark-baocun
description: 从用户粘贴的混合云盘文本中识别并批量转存夸克网盘分享链接到当日日期文件夹。触发场景：用户粘贴含 pan.quark.cn 链接的文本，并要求"保存到夸克网盘 / 转存到我的网盘 / 保存到当天文件夹 / 帮我存一下这些资源"。
---

## Quark Baocun — 夸克网盘批量转存

把用户粘贴的混合云盘文本（夸克 + 百度 + 迅雷 + ...）里的夸克直链，**全部转存**到夸克网盘中**以当天日期命名的文件夹**里。

依赖工具：`@jackwener/opencli`（全局 npm 包，提供 `opencli quark ...`）。

## When to Use

- 用户粘贴的文本中包含至少一个 `https://pan.quark.cn/s/...` 链接
- 用户表达"转存 / 保存到网盘 / 存到夸克 / 帮我保存这些资源"
- 用户没明确指定工具，但意图是把这些云盘资源归档到自己的夸克网盘

**不触发**：
- 文本里完全没有夸克链接（询问用户是否要处理其他网盘）
- 用户只想"看"或"分析"链接内容
- 用户明确指定百度/迅雷等其他网盘

## Workflow

### 1. 解析输入

从用户粘贴的文本里用正则提取所有夸克链接：

```bash
grep -oE 'https://pan\.quark\.cn/s/[a-zA-Z0-9]+' <<< "$INPUT"
# 或
grep -oE 'https://pan\.quark\.cn/s/[a-zA-Z0-9]+' input.txt
```

同时尽量保留**同行的标题**（链接前最近的非链接文字），便于事后核对。

### 2. 过滤 + 决策

- 仅保留 `pan.quark.cn` 链接
- 如果一条都没匹配到 → 询问用户："文本中没有夸克链接，是否要转存其他网盘？"
- 如果含提取码但用户没提供 → 询问用户

### 3. 创建当日日期文件夹

```bash
TODAY=$(date +%Y-%m-%d)
opencli quark mkdir "$TODAY"
```

期望返回：
```json
{ "status": "ok", "fid": "...", "name": "2026-06-03" }
```

### 4. 拿 fid 备用

```bash
opencli quark ls --format json
```

从结果里匹配 `"name": "2026-06-03"` 取出 `fid`，避免 mkdir 在并发场景下返回的 fid 不准确。

### 5. 串行批量转存

```bash
FID="..."  # 上一步拿到的
for url in "${QUARK_URLS[@]}"; do
  opencli quark save "$url" --to-fid "$FID"
done
```

每条 save 平均耗时 20-40 秒（浏览器冷启动 + 分享页打开 + 转存）。**串行**执行，并发会冲突 opencli 的浏览器实例。

可选参数（默认全部省略）：
- `--passcode <pwd>` — 分享有提取码时使用
- `--fids <id1,id2>` + `--stoken <token>` — 仅转存目录中部分文件（先 `share-tree` 拿 token）

### 6. 验证

```bash
opencli quark ls "$TODAY" --format json
```

期望：返回 N 个子目录（N = 转存成功数），每个目录对应一个原资源。

### 7. 报告

向用户汇报：
- 检测到几个夸克链接
- 成功转存几项 + 落盘文件总数（每个 save 的 `save_count` 求和）
- 失败项（如有）
- 提示：部分文件夹名是夸克分享源做的形近字混淆（"奔跑吧"→"锛@爮&岜"等），不影响内容

## Examples

### Example 1：单条链接
```bash
# 输入："🔥主角 更23 链接：https://pan.quark.cn/s/0c63fe8223df"
# 直接串行流程即可
```

### Example 2：17 条混合链接
```bash
# 输入含 17 夸克 + 2 百度 + 提取码 "7mrp"（百度条目）
# → grep 提取 17 条夸克 → 创建 2026-06-03 → 逐条 save
# → ls 验证 → 报告 17/17 成功 + 634 个文件
```

### Example 3：含提取码
```bash
opencli quark save "https://pan.quark.cn/s/xxx" --passcode "abcd" --to-fid "$FID"
```

## Guidelines

- **串行执行**，不要并发 save（opencli 浏览器实例是单例）
- **用 `--to-fid` 而非 `--to`**：路径解析在某些版本下不稳，fid 是绝对可靠的
- **无夸克直链时不要硬转** —— 询问用户再决定
- **部分标题被分享源做形近字混淆**（"奔跑吧"→"锛@爮&岜"等）—— 不要当作异常处理，原样保留即可
- **每条转存前先看 save 的返回值**：`success: true` 才算成功；个别 `success: false` 标记后跳过
- **文件夹名格式**：`YYYY-MM-DD`（用户已确认；如要变更请在执行前再确认）
- **不要自动写入 routines/**：本 skill 是一次性操作，定时化是 routine 的事
- **完成后无需单独写日志**（不像昨天的高考押题卷）—— 任务本身已通过 ls 验证，日志成本不值得

## Failure Recovery

| 现象 | 处理 |
|------|------|
| 浏览器未登录夸克账号 | opencli 首次执行会弹窗；提示用户登录后重试，cookie 持久化 |
| mkdir 返回的 fid 在 ls 里找不到 | 重新 `ls --format json` 拿最新 fid |
| `--to-fid` 报"目标不存在" | 重新 mkdir（同日重名是允许的，opencli 会去重） |
| 单条 save 失败 | 标记该项失败，跳过继续其余；最后单独列出 |
| opencli 进程卡住 | 杀掉 opencli 守护进程后重试：`opencli daemon restart` |
| 1.8.1 行为异常 | 升级 `npm install -g @jackwener/opencli`（1.8.2 已发布） |

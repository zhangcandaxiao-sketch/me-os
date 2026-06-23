---
name: baidu-drive
description: 把用户粘贴的百度网盘分享链接批量转存到当天日期文件夹。触发场景:用户粘贴含 pan.baidu.com/s/ 链接的文本,并要求"转存到百度网盘 / 保存到网盘 / 存到当天文件夹 / 帮我存一下这些资源"。
---

## Baidu Drive — 百度网盘批量转存

把用户粘贴的文本里的百度网盘分享链接,**全部转存**到百度网盘中**以当天日期命名的文件夹**(`/apps/bdpan/YYYY-MM-DD/`)里。

依赖工具:`bdpan.exe`(v3.7.4 百度网盘 CLI,见 `C:\Users\16008\AppData\Local\bdpan\bdpan.exe`)。

## When to Use

- 用户粘贴的文本中包含至少一个 `https://pan.baidu.com/s/...` 链接
- 用户表达"转存 / 保存到网盘 / 存到百度 / 帮我保存这些资源"
- 用户没明确指定其他网盘,意图是把这些资源归档到自己的百度网盘

**不触发**:
- 文本里完全没有百度网盘链接(询问用户是否要处理其他网盘)
- 用户只想"看"或"分析"链接内容
- 用户明确指定夸克/迅雷等其他网盘

## 前置检查(每次第一条转存命令前必跑)

1. **登录状态**:`bdpan whoami`,未登录则跑 `echo yes | bdpan login --qrcode`
2. **Token 过期**:whoami 提示"即将过期"自动调一次 login 续期
3. **不要用 pan.cjs** (`baidu-drive-pro` plugin):虽然能登录,基础文件操作可用,但**没有 share transfer 接口权限**,transfer 直接报 errno=2

## Workflow

### 1. 解析输入

从用户粘贴的文本里用正则提取所有百度网盘链接和提取码:

```bash
# 链接:https://pan.baidu.com/s/<id> (可能带 ?pwd=<code>)
# 提取码:链接里的 ?pwd=xxx,或文本里单独的 4 字符"提取码:xxxx"
```

提取规则:
- `https://pan.baidu.com/s/1mM4PVgOlNwtE6uQVa_6jdA` → URL,无提取码
- `https://pan.baidu.com/s/1xxx?pwd=92ff` → URL,提取码 92ff
- 文本里 `提取码:92ff` → 提取码 92ff(就近匹配最近的链接)

### 2. 过滤 + 决策

- 仅保留 `pan.baidu.com/s/` 链接
- 如果一条都没匹配到 → 询问用户:"文本中没有百度网盘链接,是否要转存其他网盘?"
- 如果链接需要提取码但用户没提供 → 询问用户

### 3. 批量转存(串行)

直接调 `scripts/transfer.sh` 脚本,内部已经处理:
- bdpan 登录态检查
- 目标路径:`/apps/bdpan/<YYYY-MM-DD>/`(bdpan 默认根目录是 `/apps/bdpan/`,**不是** `/`)
- 串行调 `bdpan transfer`(重试 3 次,间隔 3s)
- 限流间隔 1s
- 失败汇总 + 手动转存指引

```bash
./scripts/transfer.sh "https://pan.baidu.com/s/1xxx?pwd=abcd"
./scripts/transfer.sh "https://pan.baidu.com/s/1xxx" "abcd"
./scripts/transfer.sh "url1|pwd1" "url2|pwd2"        # 批量
cat links.txt | ./scripts/transfer.sh                  # 从 stdin
```

- **串行执行**:百度网盘 OpenAPI 同一账号并发会被限流(`errno=42214`/`31034`)
- 同名文件:百度网盘自动重命名(加 `(1)`、`(2)` 等),无需额外处理
- 单条失败:标记该项失败,跳过继续其余;最后单独列出

### 4. 验证

```bash
"bdpan.exe" ls "$DEST"
```

### 5. 报告

向用户汇报:
- 检测到几个百度链接
- 成功转存几项 + 落盘文件总数
- 失败项(如有)+ 失败原因
- 转存后的完整路径

## 关键设计

**为什么不直接用 OpenAPI pan.cjs**:`baidu-drive-pro` plugin 的 `pan.cjs` 走的是用户自己的 clientId(网盘应用),但该应用**没在百度开发者后台勾选 share 类接口权限**。直接调 `xpan/share?method=transfer` 永远返回 `errno=2`(服务端统一拦截,不会告诉你具体原因)。

`bdpan.exe` 用的是百度自家应用,share transfer 权限齐全,所以走它。

**为什么不把日期文件夹放在网盘根目录 `/`**:bdpan 默认根是 `/apps/bdpan/`,所以日期文件夹就用相对路径(实际落到 `/apps/bdpan/2026-06-07/`)。用户没明确要求必须放根,放应用沙盒内更安全(不会被其他应用清掉)。

## Examples

### Example 1:单条链接 + 提取码

```bash
# 输入:"链接:https://pan.baidu.com/s/1mM4PVgOlNwtE6uQVa_6jdA 提取码:92ff"
# → 串行流程即可
```

### Example 2:混合链接(夸克 + 百度)

```bash
# 输入含 17 夸克 + 2 百度
# → 只过滤百度 → 串行 transfer
# → ls 验证 → 报告 N/N 成功
```

### Example 3:链接已带 pwd 参数

```bash
# https://pan.baidu.com/s/1xxx?pwd=abcd
# → 直接从 URL 提取 pwd,无需用户单独告知
```

## 实现位置

主脚本:`scripts/transfer.sh`(封装 bdpan 调用 + 转存循环,agent 调脚本即可)。

## Guidelines

- **串行执行**,不要并发 transfer(百度 OpenAPI 限流)
- **必须用 bdpan**,不要用 pan.cjs(没 share 接口权限)
- **每次必跑前置检查**:bdpan whoami,确保登录态
- **失败项不要静默**:必须显式列出失败原因,让用户决定是否重试
- **不要自动写入 routines/**:本 skill 是一次性操作,定时化是 routine 的事

## Failure Recovery

| 现象 | 处理 |
|------|------|
| `bdpan whoami` 显示未登录 | 跑 `echo yes \| bdpan login --qrcode` 重新登录 |
| `bdpan whoami` 提示 token 即将过期 | 脚本会自动调 login --qrcode 续期 |
| 链接无效 / 提取码错 | 标记该项失败,跳过继续其余 |
| `errno=31034` / `42214` 限流 | 等 5 秒后重试该条;连续 3 次失败就跳过 |
| bdpan 不存在 | 让用户重装:`C:\Users\16008\bdpan-installer-windows-amd64.exe` |

---
name: quark-yitiaolong
description: |
  触发场景（覆盖以下任一即用本 skill）：
  - 用户说"夸克一条龙" / "yitiaolong" / "一条龙跑一下" / "一条龙跑跑"
  - 用户说"转存并分享" / "存了再发我新链接" / "保存并创建分享" / "存到自己网盘再分享一份" / "批量转存再分享"
  - 用户粘贴 1+ 条 https://pan.quark.cn/s/<id> 链接 + 含"一条龙 / 转存并分享 / 再发新链接"语义

  范围：批量接收夸克分享链接 → 转存到当天日期文件夹 → 创建新分享 → 把新 share_url 列表发回用户。

  不触发：
  - 只有"转存"无"分享"意图 → 用 quark-baocun skill
  - 已有自己网盘里的文件、只要分享链接 → 直接调 opencli quark share <path>
  - 用户没说夸克、也没贴 pan.quark.cn 链接 → 不触发
---

# quark-yitiaolong — 夸克链接一条龙

端到端流程：拿别人分享 → 转存到自己网盘 → 创建新分享 → 把新链接发回给用户。

依赖：
- `opencli` v1.8.3 全局包（npm 安装）
- `~/.opencli/clis/quark/share.js` 个人 override（已存在，本 skill 假设环境已就绪）
- Browser Bridge 必须连通（`opencli doctor` 通过）

## 触发判断

满足以下任一即触发：
- 文字含"一条龙" / "yitiaolong" / "转存并分享" / "存了再发链接" / "保存并分享" 等关键词
- 粘贴 1+ 条 `pan.quark.cn/s/...` 链接 + 含"保存"或"分享"意图
- 显式说"夸克一条龙跑一下"

不触发的场景：
- 纯"转存到网盘"无分享意图 → 用 `quark-baocun`
- 已有网盘路径只要分享 → 直接 `opencli quark share <path>`
- 没贴链接也没关键词 → 不触发，反问"请贴 pan.quark.cn 链接或说清楚意图"

## 工作流（4 阶段）

### Phase 0：准备（主进程串行）

提取链接：

```bash
echo "$USER_INPUT" | grep -oE 'https://pan\.quark\.cn/s/[a-zA-Z0-9]+' | sort -u
```

得到 N 条去重后的 URL 列表。

确认目标目录：

```bash
TODAY=$(date +%Y-%m-%d)
opencli quark mkdir "$TODAY" -f json   # 无前导 /
opencli quark ls -f json --dirs-only   # 拿 $TODAY 的 fid
```

`$TODAY` 的 fid 存为 `DEST_FID`。

分支决策：
- N=1：跳过 subagent，直接 Phase 1 单条路径（节省调度开销）
- N≥2：进入 Phase 1 subagent 并行

### Phase 1：并行转存（仅 N≥2）

使用 `dispatching-parallel-agents` skill 起 batch subagent，最多 5 个并发；N > 5 时分批（前批全完成后启下一批）。

每个 subagent 任务模板见 `references/save-flow.md`。输出 `{success, save_count, error}`。

失败不阻塞：单个 subagent 失败仅记录，主流程继续。

### Phase 1.5：发现新子文件夹名（主进程串行）

主进程：

```bash
opencli quark ls "$TODAY" -f json --dirs-only
```

识别本次新增的子文件夹名（与 Phase 0 之前的 ls 输出对比，或按 mtime 过滤）。

**重要**：以 ls 实际输出为准。分享源常做形近字混淆（"奔跑吧"→"锛@爮&岜"），不要用原标题猜。

### Phase 2：串行分享（主进程）

对每个成功保存的子文件夹：

```bash
opencli quark share "$TODAY/<saved-folder-name>" -f json
```

详见 `references/share-flow.md`。

为什么串行：opencli 走全局 daemon + 单一 Browser Bridge profile，并发 share 抢浏览器实例，~30% race；share 每条 ~3-5s，串行 10 条 30-50s 可接受。

### Phase 3：报告

见下文"报告格式"。

## 关键陷阱（踩过必读）

1. **路径不带前导 `/`** — Windows + git bash 下，findFolder 把 `/foo` 当 cwd-relative，拼出 `D:/Git/foo` 然后报"Folder D: not found"。share、ls、mv、rm 等都受影响
2. **用 `--to-fid` 不用 `--to`** — 路径解析不稳，fid 绝对可靠
3. **share 必须串行** — 不能并行
4. **ls 实际文件夹名为准** — 形近字混淆常见（如 `0/O`、`l/1` 替换）
5. **失败项独立处理** — 单条失败不阻塞整批

## 报告格式

每条成功项一行表格：

```
#  原 URL                                            新 share_url                                  pwd_id          文件数  状态
1  https://pan.quark.cn/s/abc123                      https://pan.quark.cn/s/xyz789                xyz789abcdef   77      ✅
2  https://pan.quark.cn/s/def456                      https://pan.quark.cn/s/uvw456                uvw456ghijkl   12      ✅
```

失败项单独段落：

```
❌ 失败项
#3 https://pan.quark.cn/s/ghi789 — 原因：timeout (120s)
#4 https://pan.quark.cn/s/jkl012 — 原因：文件违规被拦截（creation_snapshot.failed_count=3）
```

末尾固定提醒：

```
复制新 share_url 到浏览器验证；如出现"文件已删除"，share.js 适配可能漂了，回来排查。
```

## 失败处理

| 失败类型 | 处理 |
|---|---|
| 单条 save timeout | 标记该条失败，继续其余 |
| 单条 save 部分文件违规 | 记录 `creation_snapshot.failed_count`，标"部分成功" |
| 单条 share 创建失败 | 该条标失败，其他继续 |
| 全部 save 失败（cookie/认证） | 暂停，建议 `opencli doctor` 检查 Browser Bridge |
| 用户没粘贴链接就触发 | 礼貌反问"请贴 pan.quark.cn 链接" |

## 不做的事

- 不写 eval loop 跑测试（流程涉及真实网盘操作，eval 难自动化）
- 不打包成 .skill 文件（除非用户要求）
- 不优化 description（除非用户要求）
- 不写 scripts/（流程是编排型的，不适合脚本化）

## 复用资源

- `~/.opencli/clis/quark/share.js` — 创建分享 adapter（个人 override）
- `~/.opencli/sites/quark/{endpoints.json, notes.md}` — 夸克端点与陷阱文档
- `E:\Desktop\me-os\.claude\skills\quark-baocun\SKILL.md` — 纯转存 skill（本 skill 复用其转存阶段）
# 转存子流程

本 skill 的 Phase 1（并行转存）使用 `quark-baocun` skill 的转存命令模板，加上 subagent 并行编排。

## 单条 save 的 subagent 任务模板

```
你是 quark-yitiaolong skill 的一个 save subagent。任务：

输入：
- URL: <用户提供的 pan.quark.cn 分享 URL>
- DEST_FID: <当天日期文件夹的 fid，例如 df5faf19d03c4499b45b2d220e6dd80e>

执行（Windows + git bash 环境）：
cd "C:/Users/16008/AppData/Roaming/npm/node_modules/@jackwener/opencli" && \
  node dist/src/main.js quark save "$URL" --to-fid "$DEST_FID" -f json

返回（严格 JSON 格式）：
{
  "success": true | false,
  "save_count": <数字 或 null>,
  "error": <错误消息字符串 或 null>,
  "raw_output": <save 命令的原始 stdout 字符串>
}

注意事项：
- 单次执行 timeout 默认 120s；如果预判是大目录（>100 文件），加 --timeout 240
- 失败不抛异常：捕获 stderr 后返回 success: false + error: <stderr 内容>
- 实际保存后的子文件夹名由主进程 Phase 1.5 通过 ls 获取，不要在这里猜
- 输出必须可解析为 JSON，不要带 markdown ``` 标记
```

## 并行编排

用 `dispatching-parallel-agents` skill 起 batch：

- batch size = min(N, 5)，N 是链接总数
- N > 5 时分批：第一批 5 个 subagent 全完成后启第二批，依此类推
- subagent 之间不共享状态，各自独立完成 save 后回报

主进程收集结果：

```json
[
  {"url": "https://pan.quark.cn/s/abc123", "success": true, "save_count": 77},
  {"url": "https://pan.quark.cn/s/def456", "success": true, "save_count": 12},
  {"url": "https://pan.quark.cn/s/ghi789", "success": false, "error": "timeout"}
]
```

## 复用 quark-baocun 的细节

更详细的转存命令、失败恢复、文件名混淆等见：

`E:\Desktop\me-os\.claude\skills\quark-baocun\SKILL.md`

本 skill 与 quark-baocun 的关键差异：
- quark-baocun 默认串行（save 串行做整个批次）；本 skill 默认并行（最多 5 并发）
- quark-baocun 不做再分享；本 skill 完成后继续 Phase 2 串行 share
- quark-baocun 单条/批量都支持；本 skill 在 N=1 时也支持（跳过 subagent）

## 关键陷阱

- 用 `--to-fid` 而非 `--to`（quark-baocun 明确建议，路径解析不稳）
- mkdir / ls 不带前导 `/`（git bash + Windows 陷阱）
- 单条 save 大约 20-40s，5 并发对网络和 daemon 负载友好，不会冲突
- 失败项独立处理，不要因为 1 条失败而中断整批
- share_url 阶段才需要子文件夹名；save 阶段不需要拿到
# 微信视频号发布（weixin-channels-publish）

通过 opencli 浏览器自动化发布视频到微信视频号助手。已支持：上传、填标题/描述、定时发表、**关联剧集**、批量。

## 触发条件

- 需要把本地视频发布到 https://channels.weixin.qq.com/platform
- 需要关联一个视频号剧集（用户给剧名）
- 批量场景（多视频 × 多剧集串行发布）

## 执行步骤

### 单视频发布

```
opencli wechat-channels publish "<video.mp4>" \
  --title "短标题" \
  --caption "描述内容 #话题" \
  --series "剧名" \
  --site-session persistent \
  --window foreground \
  --timeout 600
```

参数说明：
- `--series` 是核心：脚本会自动点"链接"下拉 → 选"视频号剧集" → 搜剧名 → 选中 → 关弹窗 → 点发表
- `--site-session persistent` 必备，否则表单 30s 后被重置
- `--window foreground` 让用户能看到过程（不是 manual 确认）

### 批量发布

准备 `input.txt`，每行格式 `<video>|<series>|<title>|<caption>`：

```
E:\video\01.mp4|她的底线|第一集|精彩片段 #测试
E:\video\02.mp4|带孩子逆袭|第二集|剧情高能 #测试
```

跑：
```
./batch.sh input.txt
```

行为：
- 串行执行（一个 publish 完才下一个）
- 失败重试 1 次
- 每组完成打印一行 JSON
- 全跑完打印汇总
- 任一组失败退出码 1

### 探活

```
./check-login.sh
```

检查 doctor + whoami，退出码：0=可用，1=doctor 失败，2=未登录。

## 注意事项

### 必须遵守

- **必须 `--site-session persistent`**——否则表单页 30s 后被重置为空白
- **必须 `--window foreground`**——发布是不可逆动作，要用户能看到
- **批量串行不并发**——opencli browser 一个 session 共享，并发会冲突
- **每次发布都要关联剧集**——视频号后台未关联剧集的视频是异常状态

### local override 机制

`publish.js` 在 `~/.opencli/clis/wechat-channels/publish.js` 是 local override，优先于 npm 全局包的版本。`auth.js` **不能**放 local（import 路径错），由 opencli 自动用全局版的。

升级 opencli 后：
- 如果新版 publish.js 加了新功能，可以重置 local：`opencli adapter reset wechat-channels`（但会丢 --series 改动）
- 或者手动合并新代码到 local override

### 失败处理

- 关联剧集失败 → 截图存 `/tmp/wechat-channels_link_series_debug.png`
- 上传失败 → 截图存 `/tmp/wechat-channels_publish_upload_debug.png`
- 表单字段找不到 → 截图存 `/tmp/wechat-channels_publish_<field>_debug.png`
- 发表按钮找不到 → 截图存 `/tmp/wechat-channels_publish_submit_debug.png`
- 命令支持 `--trace retain-on-failure` 留 trace 到 ~/.opencli/traces/

### 剧集搜索策略

- 走"搜索"路径，不翻 7 页找剧
- 搜索框 placeholder 通常是"搜索内容"
- 找不到结果时 `linkSeries` 会抛 `no-match-row` 错，附截图

## 关键文件

- `publish.js`（local override）—— `~/.opencli/clis/wechat-channels/publish.js`
- `check-login.sh` —— 探活
- `batch.sh` —— 批量
- `traces/<date>/` —— 每次发布的 trace 归档

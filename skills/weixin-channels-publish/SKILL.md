---
name: weixin-channels-publish
description: 通过 opencli 浏览器自动化发布视频到微信视频号助手（channels.weixin.qq.com）。当前最稳的姿势是"半自动"——用户在浏览器里手动上传视频，脚本接管填标题/描述、关联剧集、点击发表。批量场景同样支持半自动串行。用户说"发视频号/上传视频到视频号/关联剧集发"或要求批量发布多视频到剧集时触发。
---

# 微信视频号发布（weixin-channels-publish）

通过 opencli 浏览器自动化发布视频到微信视频号助手。**当前最稳的姿势是半自动**——先把待发布的视频在浏览器里手动传上去（绕开自动化上传的已知障碍），脚本再接管剩下的步骤。

## 触发条件

- 需要把本地视频发布到 https://channels.weixin.qq.com/platform
- 需要关联一个视频号剧集（用户给剧名）
- 批量场景（多视频 × 多剧集串行发布）

## 当前关键事实

- **自动化上传目前不可行**：opencli 的 `setFileInput` 用 CDP `DOM.querySelector` 不带 `pierce:true`，找不到 wujie shadow DOM 里的 `<input type=file>`。改用 `page.cdp` 直调同样被 shadow 屏蔽。DataTransfer 注入能改 React state 但触发不了真上传 XHR（Ant Design Upload 不响应合成 change 事件），"上传中"会卡住 180s 超时。
- **替代方案（推荐）**：用户在浏览器里手动上传视频 + 转码完成，然后跑 publish 命令带 `--wait-existing-upload`，脚本接管填表+关联剧集+点发表。
- **填表 / 关联 / 发表 全部跑通**：标题字符校验、Ant Design contenteditable 描述填入、7 页剧集列表自动翻页找剧名（用包含匹配修掉"剧名\\nN集"严格相等坑）、"发表"按钮 polling 等 enabled 都已稳定。

## 执行步骤

### 单视频发布（半自动，推荐）

1. 打开 `https://channels.weixin.qq.com/platform/post/create`
2. 在浏览器里手动上传你的视频，等到"上传成功 / 转码完成 / 视频预览出现"
3. 跑命令：

```
opencli wechat-channels publish manual \
  --title "短标题" \
  --caption "描述内容 #话题" \
  --series "剧名" \
  --wait-existing-upload \
  --window foreground \
  --site-session persistent \
  --timeout 600
```

说明：
- `manual` 是占位文件名（必须给一个字符串占位），不会真传文件
- `--wait-existing-upload` 跳过自动上传，直接等"上传+转码完成"信号
- `--series` 是核心：脚本自动点"链接"下拉 → 选"视频号剧集" → 翻 7 页找剧名（包含匹配）→ 选中 → 关弹窗
- `--site-session persistent` 必备，否则表单 30s 后被重置
- `--window foreground` 让用户看到过程

### 批量发布（半自动）

准备 `input.txt`，每行格式 `<video_path>|<series_name>|<title>|<caption>`：

```
E:\video\01.mp4|她的底线|第一集|精彩片段 #测试
E:\video\02.mp4|带孩子逆袭|第二集|剧情高能 #测试
```

跑：
```
WAIT_USER_UPLOAD=1 ./batch.sh input.txt
```

行为：
- 串行执行（opencli browser 共享一个 session，不能并发）
- 每组前用户需在浏览器里手动上传对应视频 + 等转码完成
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
- **半自动模式下**：用户上传完成后必须等"上传成功/转码完成"再跑命令，否则脚本会卡在 upload 阶段超时
- **批量串行不并发**——opencli browser 一个 session 共享，并发会冲突
- **每次发布都要关联剧集**——视频号后台未关联剧集的视频是异常状态
- **视频号短标题字符限制**：仅中文 / 英文字母 / 数字 / 空格 + 《 》""'' ： + ？ % ℃（连字符 -、感叹号 !、半角逗号 , 都会被拒），脚本已加 `validateTitleChars` 兜底

### local override 机制

`publish.js` 在 `~/.opencli/clis/wechat-channels/publish.js` 是 local override，优先于 npm 全局包的版本。`auth.js` **不能**放 local（import 路径错），由 opencli 自动用全局版的。

升级 opencli 后：
- 如果新版 publish.js 加了新功能，可以重置 local：`opencli adapter reset wechat-channels`（但会丢 --series / --wait-existing-upload 改动）
- 或者手动合并新代码到 local override

### 失败处理

- 关联剧集失败（`no-match-row` 等）→ 截图存 `/tmp/wechat-channels_link_series_debug.png`
- 上传失败 / 上传超时 → 截图存 `/tmp/wechat-channels_publish_upload_debug.png`
- 表单字段找不到 → 截图存 `/tmp/wechat-channels_publish_<field>_debug.png`
- 发表按钮找不到 → 截图存 `/tmp/wechat-channels_publish_submit_debug.png`
- 命令支持 `--trace retain-on-failure` 留 trace 到 `~/.opencli/profiles/default/traces/`

### 剧集搜索策略（页面遍历，不用搜索框）

- 走"翻 7 页逐页匹配剧名"路径，不用搜索框（搜索框是 React 受控，合成键盘事件不响应）
- 剧名匹配用 `t.includes(seriesName)` + 必须含"集"字，避免误中其他位置
- 翻页优先找 `>` 按钮，没有就用页码按钮（currentPage+1）

### 已知未解决

- **全自动化上传**：CDP pierce + DataTransfer 注入都破不了 wujie shadow DOM 内 Ant Design Upload 的真 XHR 触发
- 短期方案就是本文的半自动模式
- 长期如果要全自动，需要：要么换浏览器引擎（playwright 自带 pierce 选 fileInput），要么走 wujie 内部 hook（逆向成本高）

## 关键文件

- `publish.js`（local override）—— `~/.opencli/clis/wechat-channels/publish.js`
- `check-login.sh` —— 探活
- `batch.sh` —— 批量（默认全自动化上传，**不建议**；设置 `WAIT_USER_UPLOAD=1` 切到半自动）
- `traces/<date>/` —— 每次发布的 trace 归档

## Changelog

- 2026-06-30：首次端到端跑通。`--wait-existing-upload` 标志上线，作为推荐路径
- 更早：升级 opencli 1.8.5、剧名页遍历匹配取代搜索、`validateTitleChars` 兜底

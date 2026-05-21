---
title: "最新最全的 codex 指南，是时候切换你的主力 Agent 了。"
source: "https://mp.weixin.qq.com/s/zucetF7Qfap9cjrkkcAUvA"
author:
  - "[[空格丶]]"
published:
created: 2026-05-18
description: "把主力 Agent 从 Claude Code 切到了 Codex 桌面端后的使用体验"
tags:
  - "clippings"
---
空格丶 *2026年5月7日 13:28*

奥特曼之前发文说"Codex 正在经历它的 ChatGPT 时刻"，最近有不少人都感受到这个时刻了。

![飞书文档 - 图片](https://mmbiz.qpic.cn/sz_mmbiz_png/CFe2b8yvCoy7tLpAmdIwVibnBGC5fdbesIhpHe0QRiaKyhRQPYic4vfVB25UjBdShOaa27qvcOBgK5HA8Q1icrM3xIzyet5ibvACXd44AhrpoCiao/640?wx_fmt=png&from=appmsg&tp=webp&wxfrom=5&wx_lazy=1#imgIndex=0)

我把主力 Agent 从 Claude Code 切到了 Codex 桌面端有一周时间了。

发现 OpenAI 最近发展得像开了挂。5.5模型推出后， Codex 一天能推好几个版本，App 端功能一个接一个上：computer use、内置浏览器、桌面宠物、image2 图片生成。Anthropic 这边呢，限速、封号一套连招把用户按在地上摩擦。

这篇是我切完之后的真实使用体验，分享 13 个你用得到的功能。

顺便聊聊我对这两家公司、对 Coding Agent 这条赛道的一些看法。

总的来说，桌面端 Codex 比 Claude Code 操作更简单，体验更输出，GPT 5.5 也确实靠谱，token 还多不少。

1、 Codex 全终端

Codex 产品家族，共有 5 个客户端：

- Codex CLI：终端里跑，Rust 写的，启动快，开发者最爱。
- Codex APP：macOS / Windows 桌面端，所见即所得，本文详解它的使用。
- Codex Web / Cloud：chatgpt.com/codex，云端跑长任务，挂个 PR review 可以跑一晚上。
- IDE 插件：VS Code / Cursor / Windsurf，写代码现场调用，不用切窗口。
- Codex SDK：TypeScript 包，自己写代码编排 Agent。

Codex App 是把所有能力收在一个图形界面里，没有学习成本，上手就能用。

进入主界面首页，在对话框里打/斜杠，就能调用所有插件、skill，或开启其他功能开关

![飞书文档 - 图片](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

其他几个端，CLI 需要命令行操作有点门槛，Web 适合临时救火，IDE 插件适合开发，SDK 是给搞二次开发的人。

Anthropic 一直在 CLI 这一个点上死磕，桌面端的 cowork 设计体验真不如 codex， 处处都有限制，而且 cowork 太费 token 了，倒是网页端的 claude design 整体设计不错，但是 plus 给的 token 额度根本不够用。

2、安装与登录

Windows /macOS 在官网下载并安装：chatgpt.com/codex

安装后登录选 Sign in with ChatGPT，浏览器授权完就登录成功了。

最近 codex 加大了风控力度，如果触发了风控规则，需要手机号码验证，可以找个接码方式解决，在咸鱼上有。

![飞书文档 - 图片](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

关于配额，ChatGPT Plus / Pro / Business / Enterprise 自带 Codex 配额，不用额外付费。

Plus 5 小时一轮，总体感觉比 claude 的额度要多一些。。重度使用上 Pro，或者走国内中转配置 API 也行。

CLI 已经登过的话，App 直接复用同一套登录态，免登录。

这点比 Claude Code 多端各自登录顺手太多

产品设计上 openai 像是产品经理在主导，而 claude 像是工程师在主导，带来了不一样的用户体验。

3、从 Claude Code 一键迁移

![飞书文档 - 图片](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

这个功能，OpenAI 就是来抢 Claude Code 的用户的，迁移工具内嵌在 APP 里。

操作路径：设置 → General → Import other agent setup → Import

![飞书文档 - 图片](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

迁移覆盖范围：

- 指令文件 CLAUDE.md 自动转成 AGENTS.md
- 配置文件 settings.json 自动转成 config.toml
- Skills 、MCP 服务器配置
- 过去 30 天的会话历史
- Hooks
- 子 Agent 设定

迁完重点查 4 项：

- Skill 和 Agent 里的工具权限设置。
- 自定义认证 / 环境变量的 MCP 配置（密钥不会自动迁，得重填）。
- 行为可能变的 Hooks。
- 依赖参数 / 文件路径的 Prompt 模板。

主要是密钥和路径需要手填，业务逻辑都帮转好了，半个小时就能完成全套切换。

4、模型选择

主界面右下角是模型选择器，下拉切换。我的日常配比：

![飞书文档 - 图片](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)
- GPT-5.5：日常默认。重构、调试、写测试、知识检索，token 消耗比 Opus 4.6 还省。
- GPT-5.4：要 1M 上下文 / 跑 computer use 时可以切它。比如让它读完整个代码架构总结，5.5 的 400K 装不下，5.4 才行。
- GPT-5.4-mini：额度紧张时 Codex 会主动问要不要降，子任务、扫代码库、做长上下文压缩用它，便宜快。
- GPT-5.3-Codex：要"几乎实时反馈"的小改动场景。比如改 Tailwind 类名、调 prop 类型这种活，秒回。

有一点比较好，APP 在额度快炸的时候会主动弹"要不要降一档"，跟手机省电模式一样。

Claude Code 是直接弹"5 小时后再来"，体验差了一截。

使用CC switch 也可以自定义模型 API 在 codex 使用。

5、Git 管理

APP 把 git 工作流做进了侧边栏，不用再开终端敲命令行推送代码了。

![飞书文档 - 图片](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

常用流程：

- 项目 → 选择本地文件夹，自动识别 git 仓库
- 改完代码 APP 顶部"提交"按钮亮起，写 commit message 直接提
- 配好 GitHub 远程仓库后"推送"按钮可点，一键 push
- 拉 PR 到侧边栏，review 评论、diff、行内回复都能看
- 让 Codex 针对 review 评论改代码、再自我检查、再推

具体能用上的场景：

- 写完一个 feature，让 Codex 把 commit 拆成几个小的，每个写好 message。
- review 别人的 PR，让 Codex 先用人话总结改了啥、有没有风险点。
- 合并冲突的时候让它自己解，比手动 vimdiff 快十倍。

整个过程不离开 APP 一次。Claude Code 这边永远要切回终端，繁琐了不止一星半点。

6、MCP：把外部软件接进来

MCP 在 Codex APP 里走图形化配置，不用手写 JSON。

设置 → Plugins / MCP → 添加服务器 → 填命令、参数、env。

![飞书文档 - 图片](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

常见的 MCP ：GitHub、Linear、Postgres、飞书、Notion、Slack、Sentry。

装完在对话里直接 `@github` 拉 issue、 `@linear` 查 ticket、 `@postgres` 查 SQL 结果，Codex 自动调用对应工具。

MCP 这个协议是 Anthropic 提的，但把它做成普通用户也能用的形态，反倒是 OpenAI 先这么做了。

7、Skills：工作流

Codex 里 Skills 有自己的设置面板，比 Claude Code 的.md 文件清爽。

![飞书文档 - 图片](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

安装方式：插件 → 技能/Skills → 管理/创建。

或者在对话里 `/skill 名` 直接调。

也可以直接在项目根目录复制粘贴你的 skill 到`.codex/skills/your-skill/` ，结构和 Claude Code 几乎一致。

8、插件市场：APP 走向超级应用的关键

![飞书文档 - 图片](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

插件市场是 APP 端最近改动最大的模块。Plugins → Marketplace，分类里有：

- 编程类：GitHub、CircleCI、CodeRabbit、Atlassian Rovo、GitLab Issues。
- 设计类：Figma 集成，把设计稿直接搬进对话。
- 生活方式类：任务、日程、笔记。
- 自定义远程插件：自家公司的内部 Agent 也能挂上去。

实际场景举两个：

- 装 CodeRabbit 插件后，PR 自动出第一轮 AI review，我只看它标红的几条，省一半时间。
- 装 Figma 插件后，对话框扔一个 Figma 链接，Codex 自己读节点结构、出 React 组件代码，比拷截图准多了。

装插件的体验跟手机 App Store 一样，搜、装、开权限。

这是 Codex 走向"超级 APP"最关键的一步，奥特曼一直心心念念的第二个超级 App，应该就是 Codex 无疑了。不再需要为不同任务切不同工具，这件事本身就是巨大的护城河。

9、Computer Use：让 Codex 接管电脑

GPT-5.4 起的原生能力，目前 Codex 独占。

设置 → Features → Computer Use 打开。

在对话框里选择插件——电脑，输入你想做的事情，比如帮我在备忘录记下我今天用 codex 做了什么

![飞书文档 - 图片](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

第一次用会请求屏幕录制和辅助功能权限，授权后让 Codex 就能按你的要求操作电脑了。

10、内置浏览器：边写代码边看效果

APP 里直接开浏览器标签页。

具体用法：

- 让 Codex 直接预览本地启动的 dev server（localhost:3000），改完代码热更新，它自己看截图判断。
- 复现视觉 bug 时截图丢回对话让它改 CSS，整个回路在 APP 里闭环。
- 让 Codex 打开真实网站做数据抓取，比如"打开这个小红书页，把所有笔记内容抓下来存 csv"。

改前端代码最爽的就是：一边对话框让 Codex 改组件，一边内置浏览器开 dev server，肉眼对比，效率翻倍。

11、自动化：定时唤醒线程

设置 → Automations，输入自动化要求，选择项目、执行频率，就能让某个对话线程按计划自动跑。

![飞书文档 - 图片](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

举例：

- 每天早上 9 点让某个线程"检查我的 GitHub 通知，把 review 请求列出来发到飞书"。
- 每周五自动跑一次"扫描这周的 commit，写个研发周报"。
- 每天 8 点跑一次"看看昨天的播客更新，挑三条总结到 obsidian"。

配合 `/goal` 持久化目标，相当于把"半自动任务编排器"内置进了 Codex。

12、image2 图片生成

Codex APP 集成了 OpenAI 的 image2 模型，对话里直接出图，不用切 ChatGPT 网页版。

直接说"画个 XXX"或者"按这个截图风格生成一张 banner"，几秒出图。

我用得最多的场景：

- 写技术文档时顺手出配图
- 批量出小红书封面 / 公众号头图。

就像这篇文章的配图都是 codex 用的批量出图 skill 制作的。

![飞书文档 - 图片](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

13、桌面宠物：花里胡哨但真上头

5 月 2 日上的功能。Anthropic 之前的 Buddy 就是宠物的 功能，OpenAI 改进这个宠物功能。

桌面悬浮一只像素风小宠物，实时反映 Codex 工作状态。

![飞书文档 - 图片](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

挠头表示忙、挥手表示干完了、待机表示在等输入。

相当于一个跨应用的"灵动岛"，瞥一眼就知道任务跑到哪。

开启方式：设置 → 外观 → 宠物→ 选择宠物 → 显示头像。

选择后，在对话框打斜杠，点击宠物，桌面就显示宠物了。

官方内置 8 只（Codex 吉祥物、整理鸭 Dewey、火焰精灵 Fireball 等）。

社区宠物去 petdex.crafter.run，几百只玩家自制按喜欢数排序。一行命令安装：

```
npx petdex install ikun
```

需要自己造一只宠物，可以装 hatch-pet skill，输入 `/hatch-pet` ，文字描述或者上传照片让 AI 出 9 帧动画精灵图。

宠物功能用了一周真离不开。盯着代码两小时已经够累了，这个时候看到桌面角落有只小宠物冲你挥手，还是挺欣慰的。

最后

Claude 模型本体的代码能力到今天仍然是最顶尖水准。

但模型领先 ≠ 产品领先，过去半年它把太多精力花在了"克制"和"安全"上，

而 OpenAI 在不停地堆桌面端、堆插件、堆生态、堆细节。

如果模型能力发展到顶的时候，产品体验的优势就凸显出来了。

在这方面，openai 的是比 authoripic 做的要好的多。

下一阶段，模型没有极大的提升的话，我还是会把主力放 codex 。

如果大家想要更系统的掌握 coding Agent、Obsidian、Skill、Vibecoding 的技能，欢迎订阅我的 AI 生产力专栏+社群。接下来就要更新 Obsidian 更详细系统的使用、还有 vibecoding 基础和 Coding Agent 的使用待更新。

![Image](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

**微信扫一扫赞赏作者**

继续滑动看下一个

空格的键盘

向上滑动看下一个
---
title: "这个 skill 把任意内容转成创意视频，干了一个外包团队的活"
source: "https://mp.weixin.qq.com/s/M5zJ_y_UykpN6S-UNro16g"
author:
  - "[[空格丶]]"
published:
created: 2026-05-08
description: "视频外包团队的活，被一个 skill 干完了"
tags:
  - "clippings"
---
空格丶 *2026年5月8日 11:59*

![飞书文档 - 图片](https://mmbiz.qpic.cn/sz_mmbiz_png/CFe2b8yvCozP2KhVkXNnWgWUSRVb8erNKJRGtALt0KCiaO8iae7icVH00DBIQ4a6noWp0pflTvVm7lg9aiaCZYBk7ttcoFXhh0uwNexDZeRD6FI/640?wx_fmt=png&from=appmsg&tp=webp&wxfrom=5&wx_lazy=1#imgIndex=0)

01 HyperFrames skill，快速成片

这两天试了一下 HyperFrames 这个 skill，只要丢一篇文章、网站等任意内容过去，它就能自己把里面的结构提炼出来、生成分镜、写动画页面、跑检查、配音乐，最后渲染出 MP4。

我分别在 Claude Code 和 Codex 里都跑了一遍，效果好到炸裂，完全开源免费。

下面这个案例是我在claude code 里跑的。

我把 HeyGen 自己的官网 `heygen.com` 做成了一个宣传视频。有配音、有动效、品牌色对得上、还支持自己剪辑。

<video src="https://mpvideo.qpic.cn/0bc3i4axsaabxuacadx4uvuvcr6dpfdqc6ia.f10002.mp4?dis_k=d6e539cebae6333fefb8e1aa410faa54&amp;dis_t=1778221152&amp;play_scene=10120&amp;auth_info=AJa9/Kd1OlZI2+7fzHF4QRM9TAhxbxwESWhyYBVnS0ImXSsnUztFLDlHbjEqSnRi&amp;auth_key=d6160db8b2773f6338b104fa3452b0b5&amp;vid=wxv_4506679855240806407&amp;format_id=10002&amp;support_redirect=0&amp;mmversion=false" controls="">您的浏览器不支持 video 标签</video>

整个实现过程就三步：

**装 skill**

**描述需求**

![飞书文档 - 图片](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

**拿成片，成片可以直接在浏览器剪辑**

![飞书文档 - 图片](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

整个 skill 的实现流程是

- 它先把官网抓了一遍(20 张滚动截图、99 个素材、3 套字体、17 个色值)
- 写了 `DESIGN.md` 、 `SCRIPT.md` 、 `STORYBOARD.md`
- 跑 Kokoro TTS 出旁白，跑 Whisper 出 word-level 时间戳
- 做六个分镜的 HTML
- 调浏览器逐帧抓出 MP4
- 最后，它还在本地搭了一个剪辑页面。 直接起一个 Studio，浏览器里就能拖时间轴、调单镜头、改 prompt 重跑。

每个环节对于"AI 出片但人要把控细节"的工作流特别关键。

HyperFrames 本质上是把视频当代码写。 **每个场景是一段 HTML，文字是** **`<h1>`** **、卡片是** **`<div>`** **、动画是 GSAP 时间线、音轨是** **`<audio>`** **，最后用浏览器逐帧抓帧、ffmpeg 编码成 MP4。**

Agent 最擅长写 HTML/CSS/JS，这比让它学一个剪辑软件简单太多。

再加上 `lint / inspect / render` 全都是 CLI、返回结构化结果(报浮点冲突自己改、报对比度低自己调色)，整个迭代回路对 Coding Agent 来说就是日常的"写代码—跑检查—改 bug"。

接着看下我在 codex 里跑的几个案例。

02 在 Codex 制作视频，更易用

skill 安装方法，发送Agent： npx skills add heygen-com/hyperframes 。或者在 Codex-插件搜：HyperFrames 。因为 codex 有插件可用 跑 HyperFrames，体验更顺

![飞书文档 - 图片](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

**不用单独装 skill，Codex App 装一下插件就直接能** **`@hyperframes`** **调起来**

我连着做了两个案例。

第一个是根据《Codex APP 使用教程》做的 24 秒能力介绍片，深色 OpenAI 工作台风格，讲 CC 迁移、模型档位、Git、MCP、Computer Use、内置浏览器。

<video src="https://mpvideo.qpic.cn/0b2ewydyoaah5yan2ox265uvpnwdq63apbya.f10002.mp4?dis_k=1a9e0be8c0771d1ad7b5aa25e1dd07a2&amp;dis_t=1778221152&amp;play_scene=10120&amp;auth_info=Vf2F1s0qPAtJirzeziZ6RhJsTAV1P09QGGgmYkQxH0RzCnd3UGBDcTgWPDAoHXZl&amp;auth_key=d173fb808933a4f82f3883c4c7c758a1&amp;vid=wxv_4506681422568718346&amp;format_id=10002&amp;support_redirect=0&amp;mmversion=false" controls="">您的浏览器不支持 video 标签</video>

第二个是根据《Claude Code 使用教程》做的 32 秒知识视频，暖米色赤陶色纸张感，讲上下文预算、 `CLAUDE.md` 、Worktrees、Sub-agent、Agent Teams。

<video src="https://mpvideo.qpic.cn/0bc3iacieaaemaanr3xzbzuviqgdqjaajaqa.f10002.mp4?dis_k=f38496916d846583953ab03aad6c123b&amp;dis_t=1778221152&amp;play_scene=10120&amp;auth_info=AuOptc57YAIc3rPdyXdzFE9uHVF2bk4EHD10ZUU0TRQkWHYmWTQfeG1CMzMvTH83&amp;auth_key=5dc7fe2cb89c43f68b912014ec877a69&amp;vid=wxv_4506680487473414149&amp;format_id=10002&amp;support_redirect=0&amp;mmversion=false" controls="">您的浏览器不支持 video 标签</video>

做完之后的感觉很明确： **HyperFrames 不只是给 AI 加了一个"出图能力"，它已经能让 Coding Agent 生产一类新的内容形态——PPT 式解释视频。**

视频可以用来产品做宣传、塞进文章开头当 hero，或者单独投到即刻、小红书、视频号、X。

把"写完一篇文章顺手做一条视频"的成本，从"找外包/自己学剪辑/录屏"压到"花几千个 token、等几分钟"。这是一次真正意义上的产线压缩。

03 有了这个能力，实现视频创作自由

我在 HeyGen 官方和自己跑下来的实践里挑了几个最稳的场景，给大家举个例：

![飞书文档 - 图片](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

**1 网站 / PPT 转产品宣传片**

以前需要顾一个外包团队、给 brief、等三周、改十轮的活，现在一句"把这个官网做成 30 秒宣传片"就完事。

提示词框架："30 秒、16：9、保留品牌色、结尾 CTA、目标平台 LinkedIn"

**2 文章配视频**

写完一篇公众号或博客，顺手让 Claude Code 做一条 30 秒动态摘要，塞进文章开头当 hero，或者单独发即刻、小红书、视频号。

**3 产品发布片**

开源项目刚发版、SaaS 上新功能、Skill 仓库新增组件，需要一条短发布片。给 Claude Code 一个 README 或 CHANGELOG，加上品牌风格，十几秒到一分钟的 promo 直接出。

**4 知识科普切片**

一篇技术长文不是所有人愿意读，提炼成 3-5 个知识点，做成 20 秒一条的卡片视频，适合连续投放小红书、视频号、X。

**5 brief 转方案展示**

商单 / 甲方 brief 来了之后，Claude Code 先把 brief 拆成结构，再生成一条提案风格的视频(品牌色、产品镜头、CTA)，给客户看比 keynote 更有制作感。提案命中率会肉眼可见地提升。

**6 教程演示视频**

新工具、新 skill、新工作流，用 macOS Notification 组件加终端截图组件，做一条"输入命令 → 看到结果"的演示片，比录屏稳定也比录屏好排版，出错可以一键重渲。

这些场景的共同点是： **内容已经在文档里、流程已经跑通，缺的只是一层视觉包装。** HyperFrames 来补上这一层，Coding Agent 来把内容翻译成时间轴，人只负责给方向和判断。

04 顺着说一下 HeyGen 这家公司

HyperFrames 只是 HeyGen 开源的小项目，背后的公司大有来头。

![飞书文档 - 图片](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

HeyGen 是 2020 年成立的 AI 视频公司，创始人徐卓(Joshua Xu)早年在 SnapChat，联合创始人是字节出来的 Wayne Liang。

早期主打 AI Avatar 和数字人，你给一段文字，它配一个真人感的虚拟形象，口型、眼神、手势全自动对齐。

一段英文演讲扔进去，几分钟之后人脸还是同一个人，嘴型却已经在精准说中文/西语/日语，声线还是本人的声线。

<video src="https://mpvideo.qpic.cn/0bc3kacliaae3qao5lpzybuviugdwriajnaa.f10002.mp4?dis_k=ebd81135e0b2c4992212fd86c57a63ae&amp;dis_t=1778221152&amp;play_scene=10120&amp;auth_info=Abj404N/agZPiunbnHZyHkRpHwJyOkVTHmx1Z0I1HxMnCSoqUTMVfD4WaTV6TX49&amp;auth_key=1cbbe9a6905e61c6acea78a6be4161e0&amp;vid=wxv_4506682297500450817&amp;format_id=10002&amp;support_redirect=0&amp;mmversion=false" controls="">您的浏览器不支持 video 标签</video>

目前这家公司发展非常快：

- 2023 年完成 Benchmark 领投的 A 轮，估值 4.4 亿美元
- 2024 年 ARR 据传破 1 亿美元，坐稳"AI 视频生成"赛道头部
- 客户名单是企业市场标准答卷：Coursera、Intel、JPMorgan、HP、DHL、Workday、HubSpot、Miro、麦肯锡、SAP……
- 主要场景是企业培训、销售视频、营销素材、本地化内容，所以单价、留存、续费都是 SaaS 里头部水准

视频+AI 可以落地的场景太多， Heygen 对"未来视频怎么被生产"的判断已经走在大多数人前面了。

05 写在最后

HeyGen 把这件事做成开源 + skill 生态，而不是把它锁在自家产品里。

这家公司对未来视频的判断已经很清楚了， **未来不全是 prompt 直接生成画面，也会有大量"代码结构化的视频"** 。

有了这个 skill， 独立创作者也拥有了和小团队同等的视觉生产能力。

一家创业公司发布会需要的所有视频物料，可以在 Codex 里跑一晚上全出。

Coding Agent 负责组织内容，HyperFrames 负责稳定渲染。

内容的"分发形态"和"生产成本"被同时改写。

产品介绍、知识解释、数据报告、课程卡片、社交短片，这些不需要电影级生成，需要的是稳定排版、准确文字、可复用模板、可自动化渲染。

装好 Agent+ HyperFrames 之后，就实现了任意内容转视频的自由。

如果大家想要更系统的掌握 coding Agent、Obsidian、Skill、Vibecoding 的技能，欢迎订阅我的 AI 生产力专栏+社群。接下来就要更新 Obsidian 更详细系统的使用、还有 vibecoding 基础和 Coding Agent 的使用待更新。

![Image](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

继续滑动看下一个

空格的键盘

向上滑动看下一个

拖拽到此處完成下載

圖片將完成下載

AIX智能下載器
---
title: "终于找到了做漫剧的本命工具：LibTV"
source: "https://mp.weixin.qq.com/s/Ngv9TwJ0huSMkwyoADghMg"
author:
  - "[[空格丶]]"
published:
created: 2026-05-18
description: "最近我经常在抖音、小红书刷到 AI 制作的视频，点赞非常高，一个视频就给博主涨几万粉。"
tags:
  - "clippings"
---
空格丶 *2026年3月18日 10:42*

最近我经常在抖音、小红书刷到 AI 制作的视频，点赞非常高，一个视频就给博主涨几万粉。

这激发了我的好奇心，开始琢磨 AI 漫剧制作，找了很多工具，就想弄明白下这里面的工作流是怎样的。

![Feishu Docs - Image](https://mmbiz.qpic.cn/mmbiz_png/CFe2b8yvCoyYkwQldbZn12daxD59HXhh3RFSdYfxibAUxPT4pttEzxXic7O5792oenDLuuFAvG9KhMuKp1faOIAib30IbYzPXl0iadUQqvoUnAI/640?wx_fmt=png&from=appmsg&tp=webp&wxfrom=5&wx_lazy=1#imgIndex=0)

一开始我觉得门槛很高。

因为写剧本要懂叙事结构，分镜要懂镜头语言，调光影要有审美，角色一致性是 AI 生图的老大难问题，配音还要另找方案。

直到我用到了 LibTV。

这是 LiblibAI 做的一个 AI 视频创作平台。用了两天之后，我改变了对漫剧制作的看法。

这件事比我想的要简单得多，而且简单到了人人都能做的程度。

01 LibTV 是什么

简单说：它是一个把图片、视频、文本三种 AI 模型融合在一起的创作平台。

在这里体验：liblib.tv

![Feishu Docs - Image](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

文本模型负责写剧本和分镜描述，图片模型负责把文字变成分镜画面，视频模型负责把图片、文字、本地素材转成真正的视频片段，最后拼成一部完整的作品。

你可以在上面随意摆放节点

- 文本节点写大纲、人物设定、分镜描述；
- 图片节点生成分镜画面和场景设计；
- 视频节点把图片和脚本转成片段；

所有节点都可以自由拖拽、连线，搭成一条可以反复跑的工作流。

![Feishu Docs - Image](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

不用在十几个软件之间来回切换，整个项目的每个环节都在同一张画布上，一眼就能看到全貌。

这只是libTV 给"人用"的界面。

产品的另一扇门， **是专门给 Agent 开的** 。

如果你在用小龙虾或者 Claude Code，可以直接安装 LibTV Skill，然后在聊天里用一句话让 Agent 自动完成剧本生成、分镜设计、视频生成、剪辑，直接交付成片。

下面是两个案例，详细演示下一个“漫剧”的制作流程。

02 用 LibTV 画布做了一个「叶公好龙」

我用官方的无限画布，拖拽节点，做了一个叶公好龙的故事短片。整个流程比我想象中清晰很多，基本上就五步：

**第一步，输入一句话描述。** "制作一个叶公好龙的故事"

![Feishu Docs - Image](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

**第二步，** 这句话调用语言模型，生成每个场景的镜头描述。

![Feishu Docs - Image](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

**第三步，根据脚本生成分镜图。** 这里我用到了一个 LibTV 的 **9 宫格分镜生成** 。

一次性把 9 个关键镜头的画面都排出来，有远景、中景、特写，有叶公特写的表情，也有真龙出现时他瑟缩的反应。所有画面角色造型一致，这个在普通图片工具里要反复踩坑才能做到，LibTV 把它包进了工作流里直接处理。

![Feishu Docs - Image](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

**第四步，根据分镜图生成视频片段。** 每张分镜图接一个视频节点，指定时长和运镜方式，生成对应的视频片段。

单个视频支持修改提示词、首尾帧图片做参考，还能剪辑变高清，功能是很全面了。

![Feishu Docs - Image](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

**第五步，拼接成片。** 用视频剪辑工具把所有片段拼在一起，加上字幕和配音。

就这样。从零到成片，整个过程我没有离开 LibTV 的画布一次。

成片效果：

03 一句话让 Agent 帮你做视频

上面说的是人工操作。下面说说更省事的玩法。

首先确保你装了 Claude Code 或 OpenClaw，然后安装 LibTV Skill：

```
发送 Skill 安装链接 → https://github.com/libtv-labs/libtv-skills
```

装好之后，需要配置你的 apiKey，只要在聊天框发就可以。

然后一句话描述你想制作的视频故事：

**"帮我做一个上班族摸鱼被老板抓到的故事，要有反转，轻喜剧风格。"**

Agent 会自动完成所有事情：

- 理解你的创意意图
- 调用脚本 Skill，生成完整剧本和分镜描述
- 把脚本发给 LibTV Skill，自动触发分镜生图
- 根据分镜图生成视频片段
- 剪辑合并，交付成品

全程你不需要动手。你去倒杯水，回来视频已经在了。

成片效果：

这就是 LibTV 同时为人类和 Agent 设计的意义：你可以自己掌控每个细节，也可以完全放手让 Agent 去跑。这两种选择都是正门，没有优先级之分。

这个过程里我还用了另外两个独家功能：

一个是 **角色三视图生成** 。做动画风格内容，角色一致性是大难题。LibTV 可以先生成角色的正面、侧面、背面三视图，锁定角色设定之后，后续所有分镜都以这个设定为参考来生成，人物不会乱跑样。

还可以把人物加到素材里，不管啥时候都能再调用。

![图片](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

还有一个是 **画面时间推演** 。就是对某个静态分镜，自动生成"这个画面的前 3 秒是什么"和"后 5 秒发生了什么"。这个功能用来做叶公看到龙时那段反应特别顺，镜头自然地接上来，不用手动想每个动作的衔接。

04 价格

做 AI 视频最大的成本来自"抽卡"，大量生成然后挑出可用的那几张。

这件事在大多数平台上花钱花得让人心疼。

LibTV 在定价上做了很激进的优化：年卡最低可以打到 67 折，部分模型积分定价比竞品低 92%，会员 SKU 价格比竞品低 76%。

![Feishu Docs - Image](data:image/svg+xml,%3C%3Fxml version='1.0' encoding='UTF-8'%3F%3E%3Csvg width='1px' height='1px' viewBox='0 0 1 1' version='1.1' xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'%3E%3Ctitle%3E%3C/title%3E%3Cg stroke='none' stroke-width='1' fill='none' fill-rule='evenodd' fill-opacity='0'%3E%3Cg transform='translate(-249.000000, -126.000000)' fill='%23FFFFFF'%3E%3Crect x='249' y='126' width='1' height='1'%3E%3C/rect%3E%3C/g%3E%3C/g%3E%3C/svg%3E)

因为目前 libtv 没有seedance2， 官方会给订阅用户赠送最多 150 条可灵 O3+150 条可灵 3.0，共300 条免费最高等级的视频可以使用

坦白说，它就是目前我见过的视频生成平台里定价最低的。对于做创作的人来说，能放心大胆抽卡这件事本身就很重要，因为你不知道哪一张会出奇迹，但你得有本钱多试几次。

05 我的感受

市面上，我见过很多 AI 视频工具，大部分用完一次就没再用了。

LibTV 会让我持续使用，说不定哪一天登模型能力提升了，还能圆了我的导演梦。

它还代表了一个前沿的判断：为 Agent 而设计产品。

**人类创作者和 Agent 应该用同一套工具。**

LibTV 第一天从产品结构上就把这两类用户当成了一级用户。你可以亲手完成创作，也可以让你的 Agent 帮你完成创作。两种方式都被认真对待了。

这是现在每一个产品都要思考的世界观问题：如何设计成给 Agent 使用的形式？。

在创作领域，视频是最综合的一项艺术形式，它需要文字，图片，摄影等多工种参与， libTv 让我看到电影的工业化之路现在可以交给 Agent 了， 电影这种动辄上千万的创作形式，现在人类只需要指挥自己的 Agent 就能创作，人人都可以做导演的时代到了。

而我们只需要发挥自己的想象。

**体验入口：**

- 官网直达：https://www.liblib.tv/
- Skill 安装（Claude Code / OpenClaw）：https://github.com/libtv-labs/libtv-skills

继续滑动看下一个

空格的键盘

向上滑动看下一个
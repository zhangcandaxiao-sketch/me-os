---
title: "AI终于在飞书里有手了"
source: "https://zhuanlan.zhihu.com/p/2028083906369402192"
author:
  - "[[小蔡字节AI工程师，探索AI提效者]]"
published:
created: 2026-04-30
description: "今天聊一个让我有点震撼的东西——LarkCLI。 不是那种\"哦，又一个AI工具\"的震撼。是那种\"靠，AI现在能走到这种地步了？\"的震撼。 先说一个场景开完会，你随口说了一句\"我回头把那个文档发给你…"
tags:
  - "clippings"
---
2 人赞同了该文章

今天聊一个让我有点震撼的东西—— [LarkCLI](https://zhida.zhihu.com/search?content_id=273208081&content_type=Article&match_order=1&q=LarkCLI&zhida_source=entity) 。

不是那种"哦，又一个AI工具"的震撼。是那种"靠，AI现在能走到这种地步了？"的震撼。

---

## 先说一个场景

开完会，你随口说了一句"我回头把那个文档发给你"。

以前：你得自己记，自己找，自己发。忘了就忘了，对方催你才想起来。

现在：AI直接从会议纪要里识别出这个待办，找到文档，发给对方，还顺手把后续跟进的日程排好了。

你只需要确认一下。

这不是PPT里的演示。这是LarkCLI现在能做到的事。

---

## LarkCLI是什么

说人话就是：给AI装了一双手，让它能直接在 [飞书](https://zhida.zhihu.com/search?content_id=273208081&content_type=Article&match_order=1&q=%E9%A3%9E%E4%B9%A6&zhida_source=entity) 里操作。

以前的AI，只能给你建议。"你应该发这个文档"、"你应该安排一个会议"。

但它做不到。它没有手。

**LarkCLI就是那双手。 AI顾问（以前）**

只能给建议，说"你应该发这个文档"，但做不到任何操作。

**AI执行者（现在）**

装上LarkCLI后，AI直接帮你发消息、建文档、排日程，真正动手干活。

装上之后，你的AI（Claude Code、Cursor、Codex，随便哪个）就能直接：

- 发消息、回消息
- 建文档、改文档、加批注
- 查日历、排会议
- 读邮件、写回复
- 建多维表格、分析数据

不是"帮你写好，你去粘贴"。是它 **直接操作** 。

![](https://pic4.zhimg.com/v2-11b4470d8a04a8c31dc0c12c9ff88a3d_1440w.jpg)

---

## 为什么会出这个东西

飞书的 [API体系](https://zhida.zhihu.com/search?content_id=273208081&content_type=Article&match_order=1&q=API%E4%BD%93%E7%B3%BB&zhida_source=entity) 其实一直很完整。

但有个问题：API再完整，普通用户也用不上。你得会写代码，得懂 [OAuth](https://zhida.zhihu.com/search?content_id=273208081&content_type=Article&match_order=1&q=OAuth&zhida_source=entity) ，得自己搭服务。大多数人看一眼文档就放弃了。

[MCP](https://zhida.zhihu.com/search?content_id=273208081&content_type=Article&match_order=1&q=MCP&zhida_source=entity) 出来之后，这个门槛直接没了。

**LarkCLI的本质** ：一套MCP工具集，把飞书的API包装成AI能直接调用的工具。你不需要写一行代码，AI自己知道怎么用。

而且它是开源的。 [GitHub](https://zhida.zhihu.com/search?content_id=273208081&content_type=Article&match_order=1&q=GitHub&zhida_source=entity) 上直接能找到： [github.com/larksuite/cl](https://link.zhihu.com/?target=http%3A//github.com/larksuite/cli)

飞书官方出品，不是第三方套壳。

---

## 怎么装

三步，5分钟搞定。

![](https://pic1.zhimg.com/v2-8bb63aef0c301134e651ed0a956fc3c6_1440w.jpg)

**第一步：安装**

```
npm install -g @larksuite/cli
```

**第二步：加载技能**

```
npx skills add https://github.com/larksuite/cli -y -g
```

**第三步：初始化配置**

```
lark-cli config init --new
```

装完重启你的AI工具，让技能加载完整。

**可选：授权个人身份**

如果你想让AI以你的身份操作（读你的消息、查你的日历），还需要跑一下：

```
lark-cli auth login
```

不授权也能用，只是访问不了你的个人数据。

---

## 最让我震撼的几个场景

### 场景一：会议纪要→自动处理待办

开完会，把会议纪要链接丢给AI，说一句"帮我处理里面的待办"。

AI读完纪要，识别出所有待办，逐条执行：发文档、发消息、排日程。

执行前会给你看计划，你确认了它再动。

以前这些事要花多少时间？会后整理纪要、逐条跟进、发消息确认……光这一套下来，半小时没了。

### 场景二：跨时区排会

"帮我跟这个群里的人，下周找个一小时的时间开会。"

AI自动拉群成员列表，查所有人的日历，考虑时区差，给你推荐几个"大家都在合理工作时间"的时间段。

你选一个，会议直接发出去。

以前这件事要来回发消息20分钟。现在30秒。

### 场景三：文档协作

你写了初稿，让AI读完，用批注的方式指出问题。

AI在文档里直接加批注，你在飞书里看到，改完再让AI读一遍。

全程不用离开飞书，不用复制粘贴，不用来回切窗口。

### 场景四：时间分析

"帮我分析一下过去两周的日历，看看我的时间都花在哪了。"

AI拉出日历数据，自动分类打标签，写进多维表格，生成图表。

饼图看占比，柱状图看趋势。一眼就知道哪些会可以砍掉。

这个场景特别适合那种"感觉每天很忙但不知道忙了什么"的人。

### 场景五：邮件分类处理

每天几十封邮件，通知、审批、客户邮件混在一起。

让AI扫一遍未读邮件，重要的推送摘要到群里，低优先级的自动归档，每封邮件还顺手写好了回复草稿。

你只需要过一遍草稿，改改发出去。

---

## 能力地图（简版）

基本上飞书里能做的事，AI现在都能帮你做。

---

## 最后说一句

LarkCLI不是什么颠覆性的新技术。

它做的事情很简单：把飞书的能力，交给AI来用。

但这件事的意义，比看起来大得多。

以前AI是你的 **顾问** ，给建议，你来执行。

现在AI是你的 **执行者** ，你给方向，它来干活。

这个转变，在飞书这个场景里，已经发生了。

你还在用飞书手动发消息、手动排会议吗？

---

你们公司在用飞书吗？装上试试，评论区告诉我你用了哪个场景，哪个最让你觉得"靠，原来还能这样"。

我是小蔡，一个爱钻研AI工具的硬核玩家，咱们下期见！

发布于 2026-04-16 12:14・北京
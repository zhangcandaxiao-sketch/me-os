---
title: "GitHub史上最快破10万星项目来了"
source: "https://mp.weixin.qq.com/s/hy31xZK6FH3H51qh1zeSKA"
author:
  - "[[IT学源]]"
published:
created: 2026-05-08
description: "GitHub史上最快破10万星项目来了"
tags:
  - "clippings"
---
IT学源 *2026年5月6日 07:56*

一个月前，一个开源项目悄悄上线。不到一个月，拿下19万颗星，forks超过10.9万。GitHub史上最快破10万星的纪录，被它刷新了。

项目名叫claw-code，来自一个叫ultraworkers的团队，用Rust编写。它自称「The fastest repo in history to surpass 100K stars」——不是谦虚，是事实。

但如果你只盯着stars看，可能错过了真正有意思的东西。

## 不只是又一个AI编程工具

Copilot、Claude Code、Cursor……这些工具本质都是围绕编辑器工作的：插件装进IDE，本地运行，配置一堆东西才能跑起来。

claw-code的路子完全不同。它把AI编程的入口搬到了Discord。就是平时打游戏、灌水聊天的那个Discord。

用户在Discord频道里用自然语言下达指令，后台多个AI Agent并行运转：拆解任务、搜索代码、生成方案、写文件，全部自动完成。不需要装插件，不需要配置环境，能打字就能用。

这是它和所有竞品最大的区别——门槛低到几乎没有。

## 它是怎么做到的

根据项目文档，claw-code背后是一套三层架构：

第一层是oh-my-codex，负责把人类的自然语言指令转换成结构化的工作流，把一个模糊的需求拆成可执行的步骤。

第二层是clawhip，这是事件和通知的路由层。它监控git提交、tmux会话、GitHub的Issue和PR，把状态更新推送出去，但不让这些信息挤占Agent的上下文窗口——上下文窗口是留给真正写代码的。

第三层是oh-my-openagent，处理多Agent之间的协作。当规划Agent、执行Agent、审查Agent之间出现分歧的时候，这层负责让它们收敛而不是崩溃。

三层加起来，实现了一种工作模式： **人类给方向，Claw干实事。**

## Rust不是噱头

团队选择Rust不是赶时髦。Discord频道里用户量上来之后，后台Agent集群承受的并发压力不小。Rust的内存安全和高性能，让这套架构在扩展性上有了底气。

项目仓库本身就是在公开场合用这套流程构建出来的——292次提交、9个crate、48599行Rust代码、全部公开。这本身就是一次对「AI协作构建软件」可行性的验证。

## 适用场景

Claw-code最适合处理相对独立的中小型任务：生成一段工具函数、写一个简单的脚本、帮你读一个陌生的代码库。想用它做一个大型商业项目，目前还是老实搭开发环境。

## 数字

最后还是报一下数字：上线时间2026年3月31日，19万颗星，10万forks。

GitHub史上最快，不只是说说。

仓库链接：

https://github.com/ultraworkers/claw-code

继续滑动看下一个

IT学源

向上滑动看下一个

拖拽到此處完成下載

圖片將完成下載

AIX智能下載器
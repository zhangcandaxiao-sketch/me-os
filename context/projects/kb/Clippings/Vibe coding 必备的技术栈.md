---
title: "Vibe coding 必备的技术栈"
source: "https://mp.weixin.qq.com/s/o1CmDQTd5fgdCy-NBsea2A"
author:
published:
created: 2026-05-18
description:
tags:
  - "clippings"
---
最近传的比较广的一个段子，有人把 http://localhost:3000 发给别人，说这是我做的产品，帮忙试试。  
  
这个事情幽默的点在于，一些小白用户用对话就轻松做出了产品，但是技术经验不足，不知道一个产品是需要部署在公网上，才能让别人访问，否则就只能跑在自己的电脑上运行。  
  
这一问题卡主好多人 vibecoding 产品的一个关键点。  
  
vibecoding 一个出一个成熟的产品会包含账号登录、支付、数据库、运维部署等能力。  
  
上面这些能力不需要我们去学习计算机或者代码知识。  
  
通过接入云服务就能解决，也就是把你的代码推送到云端，部署到第三方平台的服务器，用你购买的域名，别人就能访问到它。  
  
如果是小程序或者 App 就需要自己把代码打包上传到各大平台应用商店审核。  
  
而想要做一款产品绕不开的要学会使用的云服务：  
  
github：代码管理  
vercel：网站部署  
supabase：数据库管理  
cloudflare：域名解析、部署运维  
大模型平台：模型 API 的调用方法  
支付：海外用 stripe、国内用蓝兔  
腾讯云、阿里云：网站备案、邮件/短信服务等等  
  
上面的学习，需要你至少跑通 2-3 个项目，跟着网上的教程，在云服务界面一步步操作，达到目的。  
  
这类 B端云服务有很多技术名词，用起来很麻烦， 如果想要绕过这个繁琐的界面操作，现在也是可以的。  
  
目前github、cloudflare、supabase、腾讯云都推出 CLI （命令行)  
  
也就是说你可以让 Agent 来操作这些模块，你只要说帮我把这些本地代码推送我的 github  
，使用 vercel 网站部署，它就能帮你执行。  
  
不需要支付什么费用，操作步骤是  
  
第一步，装。基本都是一行命令：  
  
\`\`\`bash  
brew install gh supabase/tap/supabase stripe/stripe-cli/stripe  
npm i -g vercel # Cloudflare 用 npx wrangler  
\`\`\`  
  
第二步，登录授权。每个 CLI 首次使用都要登账号授权或发送 key，具体按 Agent 给你指导。  
  
第三步，用。你不用背命令。装好、登录完，直接对 Agent 说人话："把这个项目部署到 Cloudflare，绑已经解析的 xxx 域名"，它自己挑命令、跑、读报错、改。你只负责装好、登录、把想干什么说清楚。  
  
一个人 + 一个 Agent + 一套 CLI 化的技术栈 = 过去一个小团队的交付能力。  
  
越来越多的 saas 云服务会 CLI 化，尽早用起来，尽早发布你自己的产品

空格的键盘

向上滑动看下一个
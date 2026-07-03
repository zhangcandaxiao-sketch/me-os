处理说明
走 SenseVoiceSmall 音频转录（时长 70 min ≥ 10 min，按决策树跳过 MiniMax）。无时间戳，按语义章节切。
原始视频：E:\Desktop\video downloading\Anthropic工程师Workshop-AIAgent长时自主工作70分钟\video.mp4（240 MB, 1080p）
详细转录：transcript_sensevoice.txt（66k 字符）
来源：微博 @AIGC·非著名程序员 2026-06-26 转发，原视频 Anthropic Engine Conference Workshop
讲者：Andrew（Apped AI team London, Solution Architect）+ Ash（Anthropic AI team）

一句话总结
Anthropic 工程师拆解 AI Agent 长时间自主工作的演进史与当前最佳实践。核心答案：模型本身在变好，但 harness（脚手架）才是让 agent 从 1 小时跑到 12+ 小时的关键；最优 harness 是 Generator + Evaluator 对抗结构 + Planner（PM/Eng/QA 三角色）。


Part 1 — Andrew：Claude Code 一年演化史

核心引用开场

Boris Cherny（Claude Code 创建者）一周年前发推：一年前 Claude 还挣扎于 bash 转义，单次最多跑 20 分钟；现在几乎所有 Claude Code 都被 Claude Code 自己写，且能连续跑好几天。

三大难题（为什么 Agent 难长跑）

1. Context（上下文窗口有限）
   - 新 session 像失忆，需 memory 组件
   - 窗口用满后连贯性下降
   - 模型出现"context anxiety"——快到窗口末尾时加速赶工，草草收尾

2. Planning（规划能力弱）
   - 默认倾向一次性做完所有事
   - 可能构建半个功能就停，或耗尽 context 留下半成品

3. Verification（判断自己输出）
   - 模型会"自欺欺人"，看到半成品就认为 done
   - 可能造个按钮但后端不存在，外观像完成

两大解决路径

- Model 本身：把能力烤进模型权重
- Harness 脚手架：构建围绕模型的框架（Agent SDK，核心组件 = core agent loop + Claude model + tools from MCP servers + subagent delegation + CLAUDE.md context + skills + permission system）

关键数据（meter chart）：Opus 3.7 ~1 小时 → Opus 4.6（一年后）~12 小时。模型 + harness 协同演化。

演化时间线（按里程碑）

Pre-history（Sonnet 3.5 时代）
- Claude.ai artifact 区域，Sonnet 3.5 首次展示 coding 潜力
- Computer use（点击/截图/自测）
- MCP spec 启用工具调用

Feb 2025：Claude Code 发布
- 搭载 Sonnet 3.7，State of the art on SWE-bench
- Research preview 形态，目标是"理解开发者如何使用 Claude 来指导未来模型改进"
- 单次跑 1 小时

May 2025：Opus 4 + Sonnet 4
- 模型自己管理 context、任务完成不再 reward hack
- Claude Code GA + Claude Code SDK（harness 解耦）

Jul 2025：Ralph Wiggum 技术起源
- Geoffrey Huntley 论文发布（去年 7 月）
- 12 月爆火，被大量人玩
- 核心：把 prompt 喂进 Claude Code CLI，循环执行直到任务完成
- 比想象中深：包含规划阶段（拆 feature）、新 session、fresh context window
- 关键洞察："确定性失败优于不确定性成功"
- Anthropic 自己的 Ralph 实现：单 session 内运行，靠 compaction，max iterations + safe word + stop hook 拦截

Sonnet 4.5
- 模型开始 context-aware，自己追踪 token 消耗
- Claude Code 2.0：checkpoints（可回退）
- Cloud Code SDK 改名为 Agent SDK（超越 coding 通用化）
- 可跑约 30 小时

Haiku 4.5 + Opus 4.5
- 多 subagent 经济上可行
- Opus 4.5 擅长 planning，Sonnet 4.5 当 workhorse 执行

Skills（渐进式披露 context）
- 只加载 front matter（不用全部 tool description）
- 触发时再加载完整 body 和 references

Programmatic tool calling
- 不再把所有工具调用拉进 context 再处理
- 直接写代码触发一串工具调用，只拿最终结果

Nov 2025：第一篇 long-running agents 博客
第一次完整公开 long-running harness 设计：

- Initializer agent：把"写一个浏览器/Slack 克隆"这种 vague prompt 拆成 persistent artifacts
  - feature_list.json（关键选择 JSON 因为模型不容易覆盖 JSON，但容易覆盖 markdown）
  - progress.md（任务进度）
  - git repo + init script + flag（标记 feature 是否完成）
- Harness 主循环（每轮 fresh context window）：
  1. 读取现状（pwd、progress、flag、init script）
  2. 启动服务器跑 smoke test
  3. 选一个未完成 feature
  4. 实现 + verification loop（用 Playwright 等）
  5. 通过则 git commit + 更新 flag
  6. 循环直到所有 feature pass

Opus 4.6 + Sonnet 4.6
- Sonnet 4.6：Opus 级智能，Sonnet 价格，workhorse
- Opus 4.6：极强 planning，被称"agentic model"，能自主决定用什么工具
- 单 harness 从 4 小时跳到 12 小时
- Agent Teams 发布：subagent 之间能互相通信，只在必要时回 main agent 报告
- Server-side compaction：模型可无限跑，压缩服务端处理
- 1M context GA：一个超大窗口

最终成果数据
- Opus 3.5 时一个任务 ~20 分钟
- 现在用 Opus 4.6 harness 能 3-5 小时构建完整可用 app，无需监督

关键洞察：Harness 不会因为模型变好而消失，反而跟着演化。找模型弱点 → 用 harness 补 → 训练模型用 harness → 模型学会后移除 harness 部分 → 循环。这个协同 release 是核心。


Part 2 — Ash：State of the Art（Generator + Evaluator）

灵感来源：GAN（生成对抗网络）
- Generator 造东西，Discriminator/Evaluator 评分
- Adversarial pressure 驱动质量上升
- 对比主流做法：单 Claude Code session 让模型自己检查自己（明显差）

核心洞察：Evaluator 也是 LLM，为什么不"盖章放水"？

- 答：调一个"刻薄的批评家"很容易，调一个"会自我批评的建造者"很难
- 类比：人批评一幅画/一顿饭容易，自己画/做出来难
- 利用 LLM 作为 critic vs generator 的能力差距

Taste 可以打分吗？
- 大多数人认为不能（"主观"）
- Anthropic 的观点：如果你有强观点，写下来
- Rubric 四维度：design、originality、craft、functionality
- 权重偏向 design + originality（防 AI slop：紫渐变、generic 美学）
- 权重按模型调整（Opus 4.6 functionality 已强，可降权）
- 校准：给 evaluator 几个参考站点例子，让品味收敛到自家标准

三角色结构（Planner + Generator + Evaluator）
- Planner：把 one-line prompt 拆成 high-level spec（**故意不规划技术细节**，避免错误级联）
- Generator：实际写代码
- Evaluator：用 Playwright 打开页面、点击、操作、评分
- 每个角色独立 context window
- 实质上是个简化版 PM/Eng/QA 组织结构

Generator + Evaluator 之间的 Contract 谈判
- Generator 写代码前，两 agent 先协商"完成"定义
- Generator 提："我要做 X feature，验证方法 Y"
- Evaluator 反驳："scope 太大 / 测试太弱 / 漏了 edge case"
- 通过 disk 上的 markdown 文件来回协商
- 一致后才开始写代码
- 评估时按两 agent 商定的 contract（不是原 spec）来评
- 为什么重要：把用户故事转成可测试 assertion，又不让 planner 过度 spec
- 这是 Ralph Wiggum 没有的——Ralph 是固定 plan-do-md 风格，没人反驳 main loop

实战 Demo 1：Build a retro game maker

| 维度 | Solo Loop | Harness（generator + evaluator）|
|---|---|---|
| 启动屏 | 简单、有点 boring | 完整 "retroforge" 项目对话框 |
| Sprite editor | canvas + palette + 黑色 swatches + frame timeline | 45 色调色板 + 8-bit preset + 实际游戏 scale sprite |
| 关键功能 | 按键没反应，不会测试 | 完整 AI 关卡助手（planner 在 spec 里写了"AI features"模糊一行，harness 自主实现） |
| Play mode | 空白 | debug HUD、物理循环运行、arrow keys 移动、城堡战争 collide |
| 成本/时长 | — | ~$200 / 6 小时 |

Harness 还做的事：自动命名 retroforge、自动起新项目对话框、自动生成 AI level assistant——这些都不在 prompt 里，是 planner 决策 + 两个 agent 协商出来的。

27 个 contract criteria 是这个 demo 实际执行的数量级。颗粒度越细，generator 越知道改哪一行；越模糊，generator 越 shrug。

实战 Demo 2：DAW（音乐制作 app）
- agent 设定 tempo + key + 旋律 + drum tracks
- evaluator 真的去测试 app
- Claude 听不见音乐，所以音乐是 trash，但 app 完整
- 这种复杂度在上一代模型下完全不可能，两轮就能搞出来

Evaluator 实际抓到的 Bug
- FastAPI route ordering：所有 unit test 过，但 production 挂
- delete key 的 boolean logic bug
- 这些只有 evaluator 真用 app 才能抓到，CI 跑不过

Claude 作为 QA agent 的天然弱点
- 自带 sycophancy + generosity bias
- 早期 run 中：QA 找到一个 bug，写"fix it later"，两周后再处理，等于放弃
- 必须花大量时间调 prompt：微小布局 bug、edge case、加入 examples

调试方法
- 读 trace 是主要 debugging loop，不是跑更多实验
- 工具：把 agent transcripts 写入文件，用另一个 agent 抓取分析，让它自动更新 prompt
- 就像读 stack trace 的肌肉记忆

Harness 随模型演化的简化历程

| Harness 组件 | Opus 4.5 时 | Opus 4.6 后 |
|---|---|---|
| Context resetting between sessions | 必须用 | 砍掉（Opus 4.6 没 context anxiety）|
| Sprint decomposition | 关键 | 砍掉（Opus 4.6 能 hold 2 小时连续构建）|
| Evaluator 频率 | 每个 sprint | 末尾一次 one-shot generation |

教训：harness 不是错了，是当时对 4.5 正确。前沿移动了，跑简化版看是否还 work。

最终简化版
- Planner + Generate + Evaluate loop 仍是核心
- 砍掉了大量其他组件
- 共享状态用 filesystem，不用 context window
- 实测：成本约原版一半，但仍能跑很久

Ash 的五条 Takeaway（结尾要拍照的 slide）

1. Self-evaluation 是陷阱，用 adversarial evaluator
2. Compaction ≠ coherence（lossy summaries 会 drift），用结构化 handoff + clean context
3. 主观质量可以打分——有强观点就写下来
4. 别过度 spec 规划
5. 读 trace 才能知道 harness 该删什么、留什么

补充原则（Ash 收尾）：不一定要等 Anthropic 内部 harness 开源，可以自己搭。已可用 primitives：
- 自定义 subagent（建 QA 角色，harsh system prompt + detailed rubric）
- Playwright MCP 或 Claude for Chrome MCP（web 应用）
- Computer use（原生 app）
- Skills（把 grading rubric 打包进开发流）


Part 3 — Q&A 精华

Evaluator prompt 调优：通用 vs 项目特定
- 目标：抽出跨项目可复用的模式（"什么是好设计"）
- 例如：什么像 Reedy Pro、什么像 Apple HIG——这些 generalizes 好
- 调优成果在 web app 通用，可应用到其他场景

Dumb zone vs Smart zone 模型
- 1M context + 更 agentic 模型 → 单 session 长跑可行
- Opus 4.6 起从 fresh context windows 切到单 session + compaction
- 是否用 fresh session 仍取决于 use case 和你的 evals
- Ralph 仍有场景，但属于"等模型 release 就能砍掉"的范畴
- Context rot 是当前模型缺陷，会越来越少

Playwright MCP vs Claude for Chrome MCP
- 推荐 Claude for Chrome
- 现在 vision 模型够好，能识别重叠文字、缩放检查
- Playwright MCP 也行但没那么 robust
- 没必要盯着 agent 操作（信任 gap），让它跑完回来检查

Generator-Evaluator 不会因为 token 不够停吗？
- 会 throw away everything 重新开始
- 4.6 模型极其愿意抛弃之前 10 轮工作从头来
- 这个行为单 generator 永远不会出现（"舍不得自己作品"）
- 像人 vibe coding 时经常删干净重做

Human-in-loop（PM/Eng/QA 类比）
- 当前：hooks 注入特定 stop condition → 暂停让人介入 → 继续
- 目标：尽量 fully autonomous，把人替换掉嵌入 harness
- 探索方向：不是"让 Claude Code 更强"，而是"绿野仙踪式 agent 设计"

Brownfield（已有代码库）应用
- 这个 pattern 主要适合 greenfield
- Brownfield 需要更多控制和定制 rubric
- 实际工作流：autonomous monitoring → 生成 issue/feature request → agent 实现 → PR review 自动化

Team Collaboration
- 内部有 team-owned harnesses
- 没有好工具支持协作
- 工作中还是各自为战，最后再 presentation

Traceability（5-6 个 agent 后台跑怎么追问题）
- 老实方法：人工读 trace
- hack：用另一个 Claude 读一批 trace + 自定义 prompt 找问题
- 但最终还得人工通读，"empathize with the model"

Quality Measurement（harness 配对的科学性）
- 详细到极点的 rubric（design / API design / code quality 各一套）
- 在产品内对比可用（同一 app 跑多代，看 rubric 分数轨迹）
- 不跨产品可比，但单产品内很有用

读 trace 的细节
- 要"empathize with the model"
- 内部 anecdote：建 Claude for Chrome 时，团队闭眼 10 秒看一次静态页面，体验模型感受
- 把学到的东西落到 prompt template / CLAUDE.md / skill


对我（用户）的可操作启示

- 我现在的 me-os agent 工作流正好可以做类似升级：
  - 给 evaluator/QA agent 一个独立 context window + harsh system prompt
  - 通过 disk 文件做 contract 谈判（不是直接对话）
  - 用 JSON 而不是 markdown 存 feature list（防覆盖）
  - 让 planner 只做 high-level spec，故意不规划技术细节
- 已经在用的：filesystem 共享状态、subagent、CLAUDE.md + skills（progressive disclosure）——与 Anthropic 自己的最佳实践一致
- 没做的：Generator-Evaluator 对抗结构、explicit contract 谈判、fresh context window per feature
- Ash 提的"AI slop" 防 pattern（防紫渐变、generic 美学）——下次做前端生成 prompt 加这一条

相关阅读

- Anthropic long-running agents 博客（2025-11）
- Anthropic engineering blog：scaffolding 演化史
- Geoffrey Huntley 的 Ralph Wiggum 论文（2025-07）
---
name: xianyu-imag-gen
description: 闲鱼商品主图生成。当用户说"做闲鱼主图/出张图/商品首图"或粘贴商品信息要求出图时触发。两阶段流水线：MiniMax AI 出场景化 base（无字），PIL 后处理叠调亮+暗水印+卖点贴纸。固定暗水印 "解百忧专用图请勿盗图"。一次出 3 张图时风格必须互斥（不同使用瞬间+不同镜头+不同光线）。
---

# Skill: 闲鱼商品主图生成器

卖货就是卖图片。闲鱼定位人对人，避免过度 PS 精修，要像小红书博主随手拍的工作照。

触发条件
- "做闲鱼主图 / 出张主图 / 给 X 商品拍个图"
- 粘贴商品信息（名称/价格/卖点）要求出图
- "这个插件/课程/资料主图怎么搞"
- 不触发：纯设计讨论、logo 制作、其他平台（淘宝/京东）的主图

核心思想

两阶段流水线：
1. **MiniMax AI 出 1024×1024 场景化 base 图**（无文字无 layout 指令）—— AI 负责画面气氛，构图、光线、场景
2. **PIL 后处理叠加中文信息层** —— 调亮 → 斜向暗水印 → 小红书式卖点贴纸

为什么必须分两阶段：**MiniMax 会把中文渲染成乱码或英文假字**（验证案例见 examples/quadremesher-20260624/NOTES.md 的失败尝试）。与其让 AI 控字不如完全交给 PIL。

每次出图遵守三个铁律：
- 凡是商品都能找到"使用瞬间"（面条出来/果汁倒出/老爷爷拿货/3D 建模进行中）
- 一次出 N 张图时，N 张必须风格互斥（不同使用瞬间 + 不同镜头 + 不同光线 + 不同背景），禁止同 prompt 改几个词
- 固定斜向暗水印 "解百忧专用图请勿盗图" 防同行盗图

工作目录

E:/Desktop/me-os/skills/xianyu-imag-gen/
  SKILL.md                ← 你正在读的
  场景库.md               ← 各品类"使用瞬间" prompt 模板
  小红书风格.md            ← 配色、字体、贴纸风格规律
  字体与色板.md            ← Windows 字体路径、字号、色板
  硬约束.md                ← 闲鱼审核 + 尺寸 + 暗水印强制
  标准件.md                ← 暗水印/贴纸/调亮 实现细节
  scripts/
    compose_main.py       ← 通用合成入口（调亮→水印→贴纸）
    brightness.py
    watermark.py
    sticker.py
  examples/
    quadremesher-20260624/ ← 子项目案例
      NOTES.md
      inputs/             ← MiniMax 出的无字 base
      outputs/            ← PIL 叠加后的最终图
      intermediate/       ← 中间产物

硬约束

1. 输出 1:1 正方形 1024×1024，闲鱼主图规格
2. 文件 ≤3MB（闲鱼限制）
3. 中文一律 PIL 后期叠加，prompt 里**明确禁止 AI 生成任何文字**（MiniMax 会乱码）
4. 固定斜向暗水印 "解百忧专用图请勿盗图"，alpha 0.15-0.25，斜 30°，重复 3-4 次
5. 禁止：联系方式、平台名、其他平台水印、二维码、人脸正脸（肖像权）、烟酒暴恐色情
6. 卖点贴纸 3-5 个，每个 ≤5 个中文字
7. 一次出 N 张图，N ≥ 2 时必须 N 个互斥 prompt（不同使用瞬间+镜头+光线+背景）
8. 禁用天猫京东式重度 PS：红黄大banner / 4 面板 / 永久版徽章 / "一键自动..." 大字
9. 不画其他产品的 logo/商标/官方图（只画通用场景）

工作流（出 1 张图）

1. 接收商品信息（用户口头描述或粘贴文本）
2. web_search 调研：同类商品闲鱼主图长啥样 + 该商品的使用瞬间 + 痛点关键词
3. 脑暴 1 个"使用瞬间"画面 + 3-5 个卖点贴纸文案（每个 ≤5 字）
4. 写场景化 MiniMax prompt（**禁止 layout 指令、禁止文字指令**、强调真实感/光线/镜头）
5. mcp__MiniMax-Vision__text_to_image 出 1 张 base → examples/{product}-{date}/inputs/base-v{N}.jpeg
6. Read 工具看图，确认是真实场景而非产品特写+banner；若不行改 prompt 重新生成（最多 3 次）
7. python scripts/compose_main.py base final.png --texts "卖点1|卖点2|卖点3" --positions "top-left|top-right|bottom-right" --brightness 1.2
8. Read 看图，迭代贴纸位置/字号/颜色直到自然
9. 保存到 examples/{product}-{date}/outputs/final-{N}.png
10. 写 NOTES.md 记录本次决策（场景选型理由、prompt 全文、调亮因子、坑）

工作流（一次出 3 张图）

步骤 1-3 同上，但脑暴时强制产出 **3 个互斥方向**：
- 方向 A：使用瞬间 X1 + 镜头 Y1 + 光线 Z1 + 背景 W1
- 方向 B：使用瞬间 X2 + 镜头 Y2 + 光线 Z2 + 背景 W2（与 A 至少 3 项不同）
- 方向 C：使用瞬间 X3 + 镜头 Y3 + 光线 Z3 + 背景 W3（与 A、B 都至少 3 项不同）

3 个独立 prompt，各调一次 text_to_image（n=1），3 张 base → 各跑一遍 compose_main.py → outputs/final-1.png / final-2.png / final-3.png。

边界条件处理

- 用户给的商品图太差（如低分辨率手机拍糊了）→ 用 AI 重新生 base，不在原图上 PS
- 字体在 Mac 缺失 → 用系统默认中文字体（PingFang/Heiti）做 fallback
- MiniMax 配额用完 → 切 MiniMax API 直调（[minimax-api-direct-vision]）
- 闲鱼审核被拒 → 移除违禁元素重出（联系方式/平台名等）
- 客户要 N>3 张 → 同 N 个互斥方向，每个方向一个 prompt
- 商品是套装/多规格 → 1 张主图 + 卖点贴纸里提"X 件套"

注意事项

- **不要尝试让 MiniMax 直接出带中文的图**，会全部乱码（已验证）
- MiniMax `text_to_image` 月度配额未知，预算每商品 3-5 次调用；多余图片走 MiniMax API 直调
- 用 Read 工具分析图不要走 `mcp__MiniMax__understand_image`，那个有月限（CLAUDE.md 提到）
- 不删 base 图，base 是可重新后处理的素材
- 每次出图前对照本 SKILL.md 的硬约束和铁律，避免不自觉回到"红黄 banner"老路
- NOTES.md 是给下一个 session 接手用的，写完整比写漂亮重要
- 场景库目前只覆盖数字商品 + 几个通用类目；新类目按需在 场景库.md 末尾追加

相关文件

- 场景库：场景库.md
- 风格指南：小红书风格.md
- 字体与色板：字体与色板.md
- 审核规则：硬约束.md
- 后处理实现：标准件.md
- 脚本：scripts/compose_main.py / brightness.py / watermark.py / sticker.py
- 首个案例：examples/quadremesher-20260624/NOTES.md
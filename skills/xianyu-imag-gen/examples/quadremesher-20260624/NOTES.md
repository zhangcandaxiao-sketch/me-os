# QuadRemesher 闲鱼主图案例 — 决策日志

任务日期: 2026-06-25
商品: 【中文版】QuadRemesher 1.4.0 Win CNEN Addon（Blender 自动重拓扑插件）
路径: E:/Desktop/【中文版】QuadRemesher_1.4.0_Win_CNEN_Addon.zip
风格族: 小红书风 + 真实设计场景（数字商品轨道）

为什么选这 3 个使用瞬间

3D 建模过程中"自动重拓扑"的标志性瞬间：屏幕上密集三角面变成整齐四边面。为了让 3 张图视觉区分，每张用不同镜头 / 光线 / 场景：

| 图 | 镜头 | 光线 | 背景 | 卖点贴纸位置 |
|---|---|---|---|---|
| final-1 | POV 第一人称（手+键盘前景） | 冷色显示器光 | 黑暗办公桌 | top-right / bottom-left / bottom-right / center |
| final-2 | 中景侧脸 | 暖色窗光 | 居家办公 + 书架绿植 | top-right / bottom-left / bottom-right / center |
| final-3 | 正面特写 | 暖色台灯 + 显示器冷光 | 木桌 + 散落物件 | top-left / top-right / bottom-left / bottom-right |

3 张的"使用瞬间"完全互斥：第一人称操作 / 旁人视角看人 / 看屏幕内容。不只是同 prompt 微调。

MiniMax Prompt 全文

# base-1 POV 键盘手
First-person POV shot from a 3D modeler's perspective, hand visible resting on a mechanical keyboard in the foreground, large computer monitor occupying 70% of the frame showing Blender software with a fantasy sword model being remeshed, wireframe transitioning from chaotic triangles to clean quad pattern, soft green glow on quads. Edge of real wooden desk visible at the bottom, wireless mouse on a pad, coffee mug partially visible at the edge. Cool monitor glow as main light source, dim warm ambient room lighting. The hand is relaxed and natural, no face visible. Intimate work moment, shallow DOF focused on the screen. Square 1:1 composition. NO TEXT, NO WORDS, NO LETTERS anywhere in the image.

# base-2 居家办公侧脸
A 3D artist working at a multi-monitor setup in a sunlit home office, side profile, no direct face visible. The main monitor shows a stylized robot character model being remeshed in Blender with quad wireframe overlay. The secondary monitor shows reference concept art. Desk has mechanical keyboard, drawing tablet, succulent plant, stack of art books. Large window on the left with diffused daylight, indoor plants on shelves in the background. Warm cozy atmosphere, soft shadows, photojournalistic style, authentic and unposed. Square 1:1 composition with the artist slightly off-center, leaving negative space top-right and bottom-left for text overlays. NO TEXT, NO WORDS, NO LETTERS anywhere in the image.

# base-3 屏幕特写双头 wireframe
A close-up overhead shot of a wide computer monitor on a dark wooden desk showing Blender 3D software interface with a character head model mid-remeshing: dense triangle wireframe on the left half transitioning to clean green quad wireframe on the right half, progress bar visible. The desk around has a graphics tablet with stylus, coffee mug, scattered paper notes, a small succulent plant. Soft warm desk lamp from the left, cool monitor glow on right. Photographed from above with slight tilt, shallow depth of field. Authentic workspace, slightly messy, lived-in feeling. Soft natural film grain. Square 1:1 composition. NO TEXT, NO WORDS, NO LETTERS anywhere in the image.

后处理参数

调亮因子：base-1 = 1.25 / base-2 = 1.10 / base-3 = 1.35
  依据：base-2 已经明亮（mean 80）；base-1 较暗（mean 40）；base-3 最暗（mean 28）

暗水印："解百忧专用图请勿盗图" 斜 -30° 重复 3 次 alpha 80/255
  字体 simhei.ttf 32px

卖点贴纸：4 个
  黄底黑字 "重拓扑1秒"
  蓝底白字 "兼容5.x"
  粉底黑字 "中英双语"
  黑底白字 "免费更新"
  字体 HarmonyOS_Sans_SC_Bold 40px 圆角半径 = sticker 高 × 0.30 阴影偏移 (4,4) alpha 80

发现的坑（重要！给下一个 session）

1. **MiniMax 一条龙方案不可用**（已验证 3 次失败）：
   - 让 MiniMax 在 prompt 里指定中文文字（暗水印 + 贴纸），出来的全是乱码或英文假字
   - 例：要求 "解百忧专用图请勿盗图" → 出来 "西该谖" / "ZnRISSOZ COMOUSMIJCTRO" / "Exclusive for Worry-Free Studio" / "Bottioustue" 等
   - 永远走两阶段：MiniMax 出干净 base，PIL 叠正确中文

2. **MiniMax MCP `outputDirectory` 不可靠**：
   - 即使指定绝对路径，文件经常不落地（outputs/ 目录为空）
   - 必须用 curl 从返回的 URL 手动下载
   - URL 是 OSS 签名 URL，有效期约 24 小时

3. **PIL watermark.py / sticker.py 在 Windows cmd 跑时 console 输出乱码**：
   - 中文文本在 print 时是乱码（如 "重拓扑1秒" → "������1��"）
   - 但 PNG 内的中文是正确的（Read 工具查看正常）
   - 不影响产物，无需修复

4. **3 张图的调亮因子要按 base 实际亮度单独决定**：
   - 不要无脑 1.2，要测 mean pixel value
   - 暗 base 用 1.3+，亮 base 用 1.1 或不调
   - 见 scripts/brightness.py 内部逻辑

5. **场景设计要避免出现其他品牌 logo**：
   - 闲鱼审核会拦截；规避保险
   - Blender 这种通用软件没问题，但不要画 Maya / 3ds Max 截图

下一步建议

- 用户挑 1 张最喜欢的出 1024×1024 闲鱼尺寸
- 记录到 memory/xianyu-item-ids.md（含 itemId）
- 后续卖 Blender 其他插件、ZBrush、Substance 等都可复用本 skill
- 场景库可加"软件操作瞬间"模板（3D 建模 / 修图 / 编程 / 文档编写）
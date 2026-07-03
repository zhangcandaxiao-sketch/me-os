"""
PIL 后处理 - 赛博朋克风 v2-cyberpunk.jpeg (1024x1024)
- 保留 QuadRemesher 紫色发光标题 (y=50-200, x=80-720)
- 保留头像 wireframe (y=300-650, x=320-600)
- 擦除其他乱码和装饰
- 重新画干净版式：标题+横条+底部红区
"""
from PIL import Image, ImageDraw, ImageFont

SRC = r"E:\Desktop\me-os\context\projects\xianyu-quadremesher\outputs\v2-cyberpunk.jpeg"
OUT = r"E:\Desktop\me-os\context\projects\xianyu-quadremesher\outputs\quadremesher-main-cyberpunk.png"

FONT_HEI = r"C:\Windows\Fonts\simhei.ttf"
FONT_HARMONY_BOLD = r"C:\Windows\Fonts\HarmonyOS_Sans_SC_Bold.ttf"

def f(path, size):
    return ImageFont.truetype(path, size)

def cover(draw, box, color):
    draw.rectangle(box, fill=color)

def text_centered(draw, x, y, w, txt, font, color):
    bbox = draw.textbbox((0, 0), txt, font=font)
    tw = bbox[2] - bbox[0]
    draw.text((x + (w - tw) // 2 - bbox[0], y - bbox[1]), txt, font=font, fill=color)

def text_left(draw, x, y, txt, font, color):
    draw.text((x, y), txt, font=font, fill=color)

img = Image.open(SRC).convert("RGB")
W, H = img.size
print(f"Size: {W}x{H}")
draw = ImageDraw.Draw(img)

# 实际坐标 (1024x1024):
# 标题 QuadRemesher: y=50-200
# 顶部装饰区: y=180-310
# 中部乱码+装饰: y=320-600
# 底部装饰+AYTT: y=580-800
# 地面反射: y=800-1024

# ===== 1. 保留 QuadRemesher 标题, 擦除标题外的所有内容 =====
# 擦除 y=210-720 区域
cover(draw, (0, 210, 1024, 720), (15, 8, 30))  # 深紫黑底

# ===== 2. 重新画中部 4 个图位 =====
# 4 列垂直面板，x=20-260, 260-500, 500-740, 740-980
# y=240-640
panel_y_top, panel_y_bot = 240, 640

# 面板背景
for px in [20, 260, 500, 740]:
    cover(draw, (px+5, panel_y_top, px+255, panel_y_bot), (30, 18, 55))
    # 霓虹边框（青色/紫色/青色/紫色）
    border_colors = [(0, 220, 220), (220, 60, 200), (0, 220, 220), (220, 60, 200)]
    # 用稍亮的描边
    for i, color in enumerate([(0, 200, 200), (200, 50, 180), (0, 200, 200), (200, 50, 180)]):
        pass  # 实际我们用 draw.rectangle with outline

# 重新画 4 个面板边框（用 draw.rectangle 的 outline）
for i, px in enumerate([20, 260, 500, 740]):
    border_color = [(0, 200, 200), (200, 50, 180), (0, 200, 200), (200, 50, 180)][i]
    draw.rectangle((px+5, panel_y_top, px+255, panel_y_bot), outline=border_color, width=3)

# 在面板里画 4 个图位描述（占位）
# Panel 1: 低模棋子
fnt_panel = f(FONT_HARMONY_BOLD, 16)
text_centered(draw, 30, 420, 230, "低模", fnt_panel, (200, 200, 200))
text_centered(draw, 30, 450, 230, "(原始三角面)", fnt_panel, (150, 150, 150))
# Panel 2: 棋子 wireframe
text_centered(draw, 270, 420, 230, "重拓扑后", fnt_panel, (200, 200, 200))
text_centered(draw, 270, 450, 230, "(整齐四边面)", fnt_panel, (150, 150, 150))
# Panel 3: 高模
text_centered(draw, 510, 420, 230, "高模雕刻", fnt_panel, (200, 200, 200))
text_centered(draw, 510, 450, 230, "(高密度三角面)", fnt_panel, (150, 150, 150))
# Panel 4: 头像 wireframe
text_centered(draw, 750, 420, 230, "重拓扑后", fnt_panel, (200, 200, 200))
text_centered(draw, 750, 450, 230, "(整齐四边面)", fnt_panel, (150, 150, 150))

# ===== 3. 画中部横条 "中英双语 支持 Blender 5.x" =====
band_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
band_draw = ImageDraw.Draw(band_layer)
band_draw.rounded_rectangle((30, 660, 994, 720), radius=10, fill=(25, 15, 50))
band_draw.rounded_rectangle((30, 660, 994, 720), radius=10, outline=(255, 220, 0), width=4)
img.paste(band_layer, (0, 0), band_layer)
draw = ImageDraw.Draw(img)
fnt_band = f(FONT_HARMONY_BOLD, 30)
text_centered(draw, 30, 675, 964, "中英双语  支持 Blender 5.x  一键四边面自动重拓扑", fnt_band, (255, 240, 0))

# ===== 4. 画底部红色霓虹营销区 =====
cover(draw, (0, 740, 1024, 1024), (170, 15, 30))
# 大黄字
fnt_main = f(FONT_HEI, 56)
text_centered(draw, 0, 770, 880, "一键自动重拓扑模型插件", fnt_main, (255, 235, 0))
# 白字
fnt_sub = f(FONT_HARMONY_BOLD, 30)
text_centered(draw, 0, 870, 800, "自动发货  免费更新", fnt_sub, (255, 255, 255))

# ===== 5. 右下角徽章 "永久版 / 4.00-5.X / 中英双语" =====
# 金色徽章
cover(draw, (810, 920, 1020, 1024), (255, 255, 255))
cover(draw, (820, 930, 1010, 1018), (255, 215, 100))
fnt_b1 = f(FONT_HEI, 20)
fnt_b2 = f(FONT_HEI, 16)
fnt_b3 = f(FONT_HARMONY_BOLD, 14)
text_centered(draw, 810, 938, 210, "永久版", fnt_b1, (0, 0, 0))
text_centered(draw, 810, 965, 210, "4.00-5.X", fnt_b2, (180, 0, 0))
text_centered(draw, 810, 990, 210, "中英双语", fnt_b3, (0, 80, 80))

# ===== 6. 左上角加 "中文汉化版" 徽章 =====
# 标题在 y=50-200，左上角区域很小
# 在标题左上加一个小徽章
# 但标题占据了大部分位置，跳过

img.save(OUT, "PNG", quality=95)
print(f"Saved: {OUT}")

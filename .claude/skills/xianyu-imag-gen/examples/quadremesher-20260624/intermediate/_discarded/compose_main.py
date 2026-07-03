"""
V5 - 完整修复
- 标题区贴回后再覆盖 "贪替啤宠" 右上小装饰
- 横条下方 y=200-275 也有乱码（原 v1 第二条横条），用天空色覆盖
- 底部白字覆盖范围扩大到 y=950
"""
from PIL import Image, ImageDraw, ImageFont

SRC = r"E:\Desktop\me-os\context\projects\xianyu-quadremesher\outputs\quadremesher-main-v1.jpeg"
OUT = r"E:\Desktop\me-os\context\projects\xianyu-quadremesher\outputs\quadremesher-main-final.png"

FONT_HEI = r"C:\Windows\Fonts\simhei.ttf"
FONT_HARMONY_BOLD = r"C:\Windows\Fonts\HarmonyOS_Sans_SC_Bold.ttf"
FONT_HARMONY_REG = r"C:\Windows\Fonts\HarmonyOS_Sans_SC_Regular.ttf"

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
draw = ImageDraw.Draw(img)

# ===== STEP 1: 裁下原始标题 (QuadRemesher) =====
# 标题范围: x=40-960, y=15-150 (避开右上 "贪替啤宠")
title_crop = img.crop((40, 15, 960, 150))
print(f"Title crop size: {title_crop.size}")

# ===== STEP 2: 顶部右上小装饰区 - 第一次覆盖 =====
cover(draw, (700, 10, 1020, 100), (220, 228, 238))

# ===== STEP 3: 左上角金色徽章 =====
cover(draw, (40, 60, 180, 160), (218, 165, 32))
cover(draw, (50, 70, 170, 150), (255, 200, 80))
fnt_zh = f(FONT_HARMONY_BOLD, 28)
text_centered(draw, 30, 82, 160, "中文汉化版", fnt_zh, (180, 30, 30))
fnt_zy = f(FONT_HARMONY_BOLD, 16)
text_centered(draw, 30, 120, 160, "中英", fnt_zy, (120, 0, 0))

# ===== STEP 4: 右侧黄色长条 "附送中文视频教程" =====
# 覆盖范围扩大到 y=275，包含 "Acti odetts on lbtesc" 乱码行
cover(draw, (620, 195, 1015, 280), (255, 215, 0))
fnt_tag = f(FONT_HARMONY_BOLD, 30)
text_centered(draw, 620, 222, 395, "附送中文视频教程", fnt_tag, (0, 0, 0))

# ===== STEP 5: 中间横条 (新画，在标题下方) =====
# 先擦掉原横条区域 (y=95-200)
cover(draw, (0, 95, 1020, 200), (220, 228, 238))
# 画新横条 - 标题下方 y=155-200
band_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
band_draw = ImageDraw.Draw(band_layer)
band_draw.rounded_rectangle((25, 155, 1010, 200), radius=8, fill=(40, 42, 55))
band_draw.rounded_rectangle((25, 155, 1010, 200), radius=8, outline=(255, 200, 0), width=4)
img.paste(band_layer, (0, 0), band_layer)
draw = ImageDraw.Draw(img)
fnt_band = f(FONT_HARMONY_BOLD, 28)
text_centered(draw, 25, 167, 985, "中英双语  支持 Blender 5.x  一键四边面自动重拓扑", fnt_band, (255, 255, 255))

# ===== STEP 6: 擦掉原标题区域 (避免贴回时混色) =====
cover(draw, (40, 15, 960, 150), (220, 228, 238))

# ===== STEP 7: 把原始标题贴回 =====
img.paste(title_crop, (40, 15))

# ===== STEP 8: 第二次覆盖 "贪替啤宠" (现在覆盖在 title paste 之上) =====
cover(draw, (700, 10, 1020, 100), (220, 228, 238))

# ===== STEP 9: 擦掉横条下方的第二乱码区 =====
# 上半部分 (y=200-260) 左侧用天空色
cover(draw, (0, 200, 615, 260), (220, 228, 238))
# 下半部分 (y=260-330) 整宽用深色覆盖乱码 (但避开模型区域)
# 模型从 y=330 开始，所以覆盖到 y=325 安全
cover(draw, (0, 260, 720, 325), (40, 40, 40))

# ===== STEP 10: 底部大黄字 "一键自动重拓扑模型插件" =====
cover(draw, (25, 650, 780, 780), (225, 25, 40))
fnt_main = f(FONT_HEI, 54)
text_centered(draw, 25, 678, 755, "一键自动重拓扑模型插件", fnt_main, (255, 220, 0))

# ===== STEP 11: AUTO RE TOPOLOGY PLUGIN 保留 (y=775-810) =====

# ===== STEP 12: 底部 2 行小白字 "自动发货 免费更新" =====
# 2 行乱码位置: y=895-980, 完整覆盖 (留 AUTO RE TOPOLOGY PLUGIN 在 y=775-810)
cover(draw, (25, 815, 780, 985), (225, 25, 40))
fnt_sub = f(FONT_HARMONY_BOLD, 30)
text_left(draw, 45, 890, "自动发货  免费更新", fnt_sub, (255, 255, 255))

# ===== STEP 13: 右下角金色徽章 =====
cover(draw, (745, 740, 1010, 960), (255, 255, 255))
cover(draw, (760, 755, 995, 945), (245, 220, 130))
fnt_b1 = f(FONT_HEI, 32)
fnt_b2 = f(FONT_HEI, 26)
fnt_b3 = f(FONT_HARMONY_BOLD, 20)
text_centered(draw, 745, 770, 265, "永久版", fnt_b1, (0, 0, 0))
text_centered(draw, 745, 815, 265, "4.00-5.X", fnt_b2, (180, 0, 0))
cover(draw, (765, 880, 990, 925), (50, 180, 180))
text_centered(draw, 745, 890, 245, "中英双语", fnt_b3, (255, 255, 255))

img.save(OUT, "PNG", quality=95)
print(f"Saved: {OUT}")

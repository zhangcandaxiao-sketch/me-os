"""暗水印 — 斜向重复 "解百忧专用图请勿盗图" 防同行盗图。

用法：
  python watermark.py <input> <output>

固定参数：
  文本: "解百忧专用图请勿盗图"
  字体: simhei.ttf
  字号: 32 (1024×1024 画布下)
  颜色: 深灰 #2A2A2A
  透明度: 80/255 (≈0.31)
  角度: -30°
  重复: 3 次（对角均布）
"""
import sys
from PIL import Image, ImageDraw, ImageFont

FONT_HEI = r"C:\Windows\Fonts\simhei.ttf"
WATERMARK_TEXT = "解百忧专用图请勿盗图"
FONT_SIZE = 32
TEXT_COLOR = (42, 42, 42, 80)
ANGLE = -30
REPEAT = 3


def add_watermark(src: str, dst: str) -> None:
    img = Image.open(src).convert("RGB")
    W, H = img.size
    font = ImageFont.truetype(FONT_HEI, FONT_SIZE)

    # 文本宽高
    bbox = font.getbbox(WATERMARK_TEXT)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]

    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)

    # 3 个位置：对角均布
    positions = [
        (int(W * 0.10), int(H * 0.25)),
        (int(W * 0.45), int(H * 0.55)),
        (int(W * 0.10), int(H * 0.85)),
    ]

    for x, y in positions:
        draw.text((x, y), WATERMARK_TEXT, font=font, fill=TEXT_COLOR)

    rotated = layer.rotate(ANGLE, resample=Image.BICUBIC, expand=False)
    out = Image.alpha_composite(img.convert("RGBA"), rotated).convert("RGB")
    out.save(dst, "PNG", quality=95)
    print(f"  watermarked: {dst}  ({REPEAT}x at angle {ANGLE}°)")


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(1)
    add_watermark(sys.argv[1], sys.argv[2])
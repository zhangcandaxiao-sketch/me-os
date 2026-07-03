"""卖点贴纸 — 小红书式圆角矩形小标签。

用法：
  python sticker.py <input> <output> --texts "卖点1|卖点2|卖点3" --positions "top-left|top-right|bottom-right"

每个 text ≤5 个中文字，2-5 个贴纸，positions 与 texts 一一对应：
  top-left | top-right | bottom-left | bottom-right | center

默认配色（按顺序循环）：
  黄底黑字 / 蓝底白字 / 粉底黑字 / 黑底白字 / 绿底白字
"""
import sys
import argparse
from PIL import Image, ImageDraw, ImageFont

FONT_HARMONY = r"C:\Windows\Fonts\HarmonyOS_Sans_SC_Bold.ttf"

# 默认配色循环
COLOR_PAIRS = [
    ((255, 225, 93), (0, 0, 0)),      # 黄底黑字
    ((135, 206, 235), (255, 255, 255)),  # 蓝底白字
    ((255, 181, 197), (0, 0, 0)),      # 粉底黑字
    ((45, 45, 45), (255, 255, 255)),     # 黑底白字
    ((144, 238, 144), (0, 0, 0)),      # 绿底黑字
]

FONT_SIZE = 40
PADDING_X = 22
PADDING_Y = 14
SHADOW_OFFSET = 4
SHADOW_ALPHA = 80


def estimate_box(text: str, font) -> tuple:
    bbox = font.getbbox(text)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    return tw + PADDING_X * 2, th + PADDING_Y * 2


def corner_xy(position: str, sw: int, sh: int, W: int, H: int) -> tuple:
    """返回贴纸左上角坐标 (x1, y1)。sw/sh 是贴纸宽高。"""
    margin = 40
    if position == "top-left":
        return margin, margin
    if position == "top-right":
        return W - sw - margin, margin
    if position == "bottom-left":
        return margin, H - sh - margin
    if position == "bottom-right":
        return W - sw - margin, H - sh - margin
    if position == "center":
        return (W - sw) // 2, (H - sh) // 2
    raise ValueError(f"unknown position: {position}")


def draw_sticker(img: Image.Image, text: str, position: str, bg, fg) -> Image.Image:
    W, H = img.size
    font = ImageFont.truetype(FONT_HARMONY, FONT_SIZE)
    tw, th = estimate_box(text, font)
    sw, sh = int(tw), int(th)
    x1, y1 = corner_xy(position, sw, sh, W, H)
    x2, y2 = x1 + sw, y1 + sh
    radius = int(sh * 0.30)

    # 阴影层
    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle(
        (x1 + SHADOW_OFFSET, y1 + SHADOW_OFFSET, x2 + SHADOW_OFFSET, y2 + SHADOW_OFFSET),
        radius=radius,
        fill=(0, 0, 0, SHADOW_ALPHA),
    )
    img = Image.alpha_composite(img.convert("RGBA"), shadow)

    # 贴纸层
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    ld.rounded_rectangle((x1, y1, x2, y2), radius=radius, fill=bg + (255,))
    ld.text((x1 + PADDING_X, y1 + PADDING_Y - 4), text, font=font, fill=fg + (255,))
    img = Image.alpha_composite(img, layer)

    return img


def add_stickers(src: str, dst: str, texts: list, positions: list) -> None:
    if len(texts) != len(positions):
        raise ValueError("texts and positions length mismatch")
    if len(texts) > 5:
        raise ValueError("max 5 stickers")

    for t in texts:
        if len(t) > 5:
            print(f"  WARN: '{t}' has >5 chinese chars, may look cramped")

    img = Image.open(src).convert("RGBA")
    for i, (text, pos) in enumerate(zip(texts, positions)):
        bg, fg = COLOR_PAIRS[i % len(COLOR_PAIRS)]
        img = draw_sticker(img, text, pos, bg, fg)
        print(f"  sticker {i+1}: '{text}' at {pos}  bg={bg}")
    img.convert("RGB").save(dst, "PNG", quality=95)
    print(f"  saved: {dst}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("src")
    parser.add_argument("dst")
    parser.add_argument("--texts", required=True, help="pipe-separated, e.g. '卖点1|卖点2|卖点3'")
    parser.add_argument("--positions", required=True, help="pipe-separated, e.g. 'top-left|top-right|bottom-right'")
    args = parser.parse_args()

    texts = [t.strip() for t in args.texts.split("|") if t.strip()]
    positions = [p.strip() for p in args.positions.split("|") if p.strip()]
    add_stickers(args.src, args.dst, texts, positions)
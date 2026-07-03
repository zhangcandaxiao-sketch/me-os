"""调亮工具 — 提升 base 图整体亮度，避免死黑。

用法：
  python brightness.py <input> <output> [factor]

factor 默认 1.2（普通），1.3（黑色背景），1.05（已较亮）
"""
import sys
from pathlib import Path
from PIL import Image, ImageEnhance


def brighten(src: str, dst: str, factor: float = 1.2) -> None:
    img = Image.open(src).convert("RGB")
    mean = sum(img.convert("L").getdata()) / (img.width * img.height)
    print(f"  source mean brightness: {mean:.1f}/255")
    if mean > 180:
        factor = min(factor, 1.05)
        print(f"  source already bright, factor lowered to {factor}")
    img = ImageEnhance.Brightness(img).enhance(factor)
    img.save(dst, "PNG", quality=95)
    new_mean = sum(Image.open(dst).convert("L").getdata()) / (img.width * img.height)
    print(f"  saved: {dst}  new mean: {new_mean:.1f}/255")


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(1)
    src, dst = sys.argv[1], sys.argv[2]
    factor = float(sys.argv[3]) if len(sys.argv) > 3 else 1.2
    brighten(src, dst, factor)
"""通用合成入口 — 调亮 → 暗水印 → 卖点贴纸 一步到位。

用法：
  python compose_main.py <input_base> <output_final> --texts "卖点1|卖点2|卖点3" --positions "top-left|top-right|bottom-right" --brightness 1.2

示例：
  python compose_main.py base.jpeg final.png --texts "重拓扑1秒|兼容5.x|中英双语|免费更新" --positions "top-left|top-right|bottom-left|bottom-right" --brightness 1.2
"""
import sys
import argparse
import tempfile
import os
from pathlib import Path

from brightness import brighten
from watermark import add_watermark
from sticker import add_stickers


def compose(src: str, dst: str, texts: list, positions: list, brightness: float = 1.2) -> None:
    if not texts:
        texts = []
    if not positions:
        positions = []

    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        bright_path = tmp / "1_bright.png"
        water_path = tmp / "2_watermarked.png"

        print("Step 1: brighten")
        brighten(src, str(bright_path), brightness)

        print("Step 2: watermark")
        add_watermark(str(bright_path), str(water_path))

        print("Step 3: stickers")
        if texts and positions:
            add_stickers(str(water_path), dst, texts, positions)
        else:
            os.replace(str(water_path), dst)

    print(f"\nDone: {dst}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("src", help="base image path")
    parser.add_argument("dst", help="final image path")
    parser.add_argument("--texts", default="", help="pipe-separated sticker texts")
    parser.add_argument("--positions", default="", help="pipe-separated positions")
    parser.add_argument("--brightness", type=float, default=1.2)
    args = parser.parse_args()

    texts = [t.strip() for t in args.texts.split("|") if t.strip()] if args.texts else []
    positions = [p.strip() for p in args.positions.split("|") if p.strip()] if args.positions else []

    compose(args.src, args.dst, texts, positions, args.brightness)
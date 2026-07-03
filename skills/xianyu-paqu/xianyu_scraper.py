#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""闲鱼商品数据抓取工具 - 输出统一为 PNG 格式

支持两种调用方式:
  1. 批处理: python xianyu_scraper.py ID1 ID2 ...
  2. 交互式: python xianyu_scraper.py   (进入 REPL)
"""

import argparse
import io
import json
import re
import subprocess
import sys
from pathlib import Path

import requests
from PIL import Image
import pillow_heif

pillow_heif.register_heif_opener()

BASE_DIR = Path("闲鱼商品")


def sanitize_folder_name(name):
    """只保留中文、英文字母、数字和下划线"""
    return re.sub(r'[^\w一-鿿]', '', name)


def convert_bracket_placeholders(text: str) -> str:
    """把 [X] 形式的占位符（通常是 emoji 提示符）替换为换行符。"""
    pattern = re.compile(r'\[([^\[\]]+)\]')
    return pattern.sub('\n', text)


def get_unique_folder(base_path):
    """如果文件夹存在，加数字后缀"""
    if not base_path.exists():
        return base_path
    counter = 1
    while True:
        new_path = Path(str(base_path) + f"_{counter}")
        if not new_path.exists():
            return new_path
        counter += 1


def process_item(item_id: str) -> bool:
    """处理单个商品ID。成功返回 True，失败返回 False（不抛异常）。"""
    print(f"正在获取商品 {item_id} ...")

    # 1. 调用 opencli 命令（前台窗口模式，方便手动过验证码 / 滑块）
    try:
        result = subprocess.run(
            ["cmd", "/c", "opencli", "xianyu", "item", item_id,
             "-f", "json",
             "--window", "foreground",
             "--site-session", "persistent"],
            capture_output=True, timeout=180
        )
        if result.returncode != 0:
            try:
                err = result.stderr.decode("utf-8")
            except UnicodeDecodeError:
                err = result.stderr.decode("gbk", errors="ignore")
            print(f"命令执行失败: {err}")
            return False
        try:
            output = result.stdout.decode("utf-8")
        except UnicodeDecodeError:
            output = result.stdout.decode("gbk", errors="ignore")
    except subprocess.TimeoutExpired as e:
        print(f"命令执行超时（180s 内未返回）: {e}")
        print("  检查弹出的浏览器窗口是否有滑块/验证码待处理；如已通过仍超时，可能是 daemon 未启动或账号未登录")
        return False
    except Exception as e:
        print(f"命令执行异常: {e}")
        return False

    # 2. 解析 JSON
    try:
        data = json.loads(output)
        if not data or len(data) == 0:
            print("未获取到商品数据")
            return False
        item = data[0]
        title = item.get("title", "")
        description = item.get("description", "")
        image_urls = item.get("image_urls", [])
    except json.JSONDecodeError as e:
        print(f"JSON解析失败: {e}")
        return False

    # 3. 创建文件夹
    folder_name = sanitize_folder_name(title)
    if not folder_name:
        folder_name = f"item_{item_id}"
    folder_path = get_unique_folder(BASE_DIR / folder_name)
    images_dir = folder_path / "images"
    images_dir.mkdir(parents=True, exist_ok=True)

    # 4. 生成商品.md（含 emoji 占位符后处理）
    md_content = f"# {title}\n\n{description}"
    md_content = convert_bracket_placeholders(md_content)
    (folder_path / "商品.md").write_text(md_content, encoding="utf-8")

    # 5. 下载图片并强制转换为 PNG 格式
    for idx, url in enumerate(image_urls, 1):
        try:
            response = requests.get(url, timeout=15)
            if response.status_code == 200:
                try:
                    heif = pillow_heif.read_heif(response.content)
                    img = heif.to_pillow()
                except Exception:
                    img = Image.open(io.BytesIO(response.content))
                if img.mode not in ('RGB', 'RGBA'):
                    img = img.convert('RGB')
                img_path = images_dir / f"{idx}.png"
                img.save(img_path, "PNG", optimize=True)
                print(f"  下载图片 {idx} 完成 (PNG {img.size[0]}x{img.size[1]})")
        except Exception as e:
            print(f"  图片 {idx} 下载失败: {e}")

    print(f"完成! 保存至: {folder_path}")
    return True


def run_repl():
    print("闲鱼商品数据抓取工具")
    print("输入商品ID后回车，输入 q 或 quit 退出")
    print("-" * 40)
    while True:
        item_id = input("\n请输入商品ID: ").strip()
        if item_id.lower() in ('q', 'quit'):
            print("再见!")
            break
        if not item_id:
            continue
        process_item(item_id)


def main():
    parser = argparse.ArgumentParser(description="闲鱼商品数据抓取工具")
    parser.add_argument("ids", nargs="*", help="商品ID列表；不传则进入交互式 REPL")
    args = parser.parse_args()

    if args.ids:
        total = len(args.ids)
        success, failed = 0, 0
        for i, item_id in enumerate(args.ids, 1):
            print(f"\n=== [{i}/{total}] 处理 {item_id} ===")
            if process_item(item_id):
                success += 1
            else:
                failed += 1
        print(f"\n汇总: 成功 {success}, 失败 {failed}, 共 {total}")
        sys.exit(0 if failed == 0 else 1)
    else:
        run_repl()


if __name__ == "__main__":
    main()

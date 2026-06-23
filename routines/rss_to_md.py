#!/usr/bin/env python3
"""拉取 WeRSS 中指定公众号最新一篇文章，转为纯文本 md。

用法: python rss_to_md.py <mp_id>
例:   python rss_to_md.py MP_WXS_3200404096
"""
import urllib.request
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from datetime import datetime
from pathlib import Path
import re
import sys

RSS_BASE = "http://localhost:8001/rss/"
OUT_DIR = Path("E:/Desktop/me-os/context/rss")


class TextExtractor(HTMLParser):
    """提取正文，section 切换 = 强制分段，p 切换 = 同行换行。"""

    def __init__(self):
        super().__init__()
        self.parts = []
        self.skip = 0
        self.cur_buf = ""  # 当前 section 内累积
        self.section_stack = 0  # section 嵌套深度

    def _flush(self):
        if self.cur_buf.strip():
            self.parts.append(self.cur_buf.strip())
        self.cur_buf = ""

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.skip += 1
            return
        if tag == "section":
            # 进入新 section：先把之前的输出，section 间距 = 段落间距
            self._flush()
            self.parts.append("")  # 段落分隔
            self.section_stack += 1
        elif tag in ("p", "h1", "h2", "h3", "h4"):
            # 同一 section 内的 p 同行
            pass

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.skip = max(0, self.skip - 1)
            return
        if tag == "section":
            self._flush()
            self.section_stack = max(0, self.section_stack - 1)
        elif tag in ("p", "h1", "h2", "h3", "h4"):
            # 段内换行
            if self.cur_buf and not self.cur_buf.endswith("\n"):
                self.cur_buf += "\n"

    def handle_data(self, data):
        if self.skip:
            return
        text = data.strip()
        if text:
            self.cur_buf += text


def html_to_text(html: str) -> str:
    p = TextExtractor()
    p.feed(html)
    p._flush()
    text = "\n".join(p.parts)
    # 合并 section 内同行 p 的换行
    lines = text.split("\n")
    out = []
    for ln in lines:
        s = ln.strip()
        if not s:
            out.append("")
        else:
            out.append(s)
    # 压 3+ 空行为 1
    text = "\n".join(out)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def main():
    if len(sys.argv) < 2:
        print("usage: python rss_to_md.py <mp_id>")
        sys.exit(1)
    mp_id = sys.argv[1]

    OUT_DIR.mkdir(parents=True, exist_ok=True)

    raw = urllib.request.urlopen(RSS_BASE + mp_id, timeout=10).read()
    root = ET.fromstring(raw)

    ns = {"content": "http://purl.org/rss/1.0/modules/content/"}
    channel = root.find("channel")
    account = channel.findtext("title", default="未知公众号").strip()
    item = channel.find("item")
    if item is None:
        print("no item found")
        sys.exit(1)

    title = item.findtext("title", default="").strip()
    link = item.findtext("link", default="").strip()
    guid = item.findtext("guid", default="").strip()
    pub = item.findtext("pubDate", default="").strip()
    encoded = item.findtext("content:encoded", default="", namespaces=ns)

    body = html_to_text(encoded)

    try:
        date_part = datetime.strptime(pub, "%a, %d %b %Y %H:%M:%S %z").strftime("%Y-%m-%d")
    except Exception:
        date_part = datetime.now().strftime("%Y-%m-%d")
    slug = re.sub(r"[\\/:*?\"<>|\s]", "-", title)[:60].strip("-")
    out_path = OUT_DIR / f"{date_part}-{slug}.md"

    out = (
        f"标题: {title}\n"
        f"公众号: {account}\n"
        f"发布时间: {pub}\n"
        f"原文链接: {link or guid}\n"
        f"\n{'-' * 40}\n\n"
        f"{body}\n"
    )
    out_path.write_text(out, encoding="utf-8")
    print(f"saved: {out_path}")
    print(f"chars: {len(body)}")


if __name__ == "__main__":
    main()

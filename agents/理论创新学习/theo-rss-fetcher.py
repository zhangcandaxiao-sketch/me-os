#!/usr/bin/env python3
"""theo-rss-fetcher.py — 理论创新学习 agent 的 RSS 抓取脚本（v2）。

变更要点（vs v1）：
- 主动遍历 config/filter.json 的 mp_ids 列表，对每个调 /rss/<mp_id>（不依赖 /rss/all）
- 5 天回溯窗口写死（用户拍板）
- 标题三档预筛（whitelist/blacklist/graylist）写在 config/filter.json
- per_mp_cursor 替代全局 lastProcessedAt，每个 mp_id 独立 cursor
- raw 文件头新增 filter_status / filter_matched 字段

用法:
  python theo-rss-fetcher.py                 # 正常跑
  python theo-rss-fetcher.py --dry-run       # 干跑，不写文件、不更新 state
"""
from __future__ import annotations

import json
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from pathlib import Path

# 复用 routines/rss_to_md.py 的 TextExtractor
sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent / "routines"))
from rss_to_md import html_to_text  # type: ignore  # noqa: E402

ROOT = Path(__file__).resolve().parent
RAW_DIR = ROOT / "Output" / "raw"
STATE_FILE = ROOT / ".state.json"
CONFIG_FILE = ROOT / "config" / "filter.json"
RSS_SINGLE_URL = "http://localhost:8001/rss/"

WINDOW_DAYS = 5  # 保留作为 fallback（手动传 --yesterday YYYY-MM-DD 时使用）
CN_TZ = timezone(timedelta(hours=8))


def now_cn() -> datetime:
    return datetime.now(CN_TZ)


def log(msg: str) -> None:
    print(f"[{now_cn().isoformat(timespec='seconds')}] {msg}", flush=True)


# ---------- config ----------

def load_config() -> dict:
    if not CONFIG_FILE.exists():
        log(f"FATAL: config/filter.json 不存在: {CONFIG_FILE}")
        sys.exit(1)
    try:
        cfg = json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
    except Exception as e:
        log(f"FATAL: config/filter.json 解析失败: {e}")
        sys.exit(1)
    cfg.setdefault("mp_ids", [])
    for k in ("whitelist", "blacklist", "graylist"):
        cfg.setdefault(k, {}).setdefault("patterns", [])
    return cfg


# ---------- state ----------

def empty_state() -> dict:
    return {
        "lastProcessedAt": None,
        "lastSentDate": None,
        "lastError": None,
        "lastRunAt": None,
        "mpNames": {},
        "processedFiles": [],
        "history": [],
        "perMpCursor": {},
        "filterStats": {"lastRun": {"byMp": {}, "totals": {}}},
        "feedback": {
            "liked": {"mp_ids": [], "keywords": [], "patterns": [], "examples": []},
            "disliked": {"mp_ids": [], "keywords": [], "patterns": [], "examples": []},
            "lastUpdated": None,
        },
    }


def load_state() -> dict:
    if not STATE_FILE.exists():
        return empty_state()
    try:
        s = json.loads(STATE_FILE.read_text(encoding="utf-8"))
    except Exception as e:
        log(f"warn: state.json 解析失败，重置: {e}")
        return empty_state()
    base = empty_state()
    for k, v in base.items():
        s.setdefault(k, v)
    if "liked" not in s["feedback"]:
        s["feedback"] = base["feedback"]
    return s


def save_state(state: dict) -> None:
    STATE_FILE.write_text(
        json.dumps(state, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )


# ---------- 网络 + 解析 ----------

def fetch(url: str, timeout: int = 10) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": "theo-rss-fetcher/2.0"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def parse_pubdate(s: str) -> datetime | None:
    """解析 RFC 822 pubDate → CN 时区。失败返回 None。"""
    if not s:
        return None
    try:
        dt = datetime.strptime(s, "%a, %d %b %Y %H:%M:%S %z")
        return dt.astimezone(CN_TZ)
    except Exception:
        return None


def extract_mp_id(item_id: str) -> str | None:
    """从 <id>XXX-YYY_Z</id> 提取 biz 段 → MP_WXS_<biz>."""
    if not item_id:
        return None
    m = re.match(r"^([0-9]+)", item_id)
    return f"MP_WXS_{m.group(1)}" if m else None


def get_account_name(mp_id: str, state: dict) -> str:
    """从 state.mpNames 缓存取；首次见到则调 /rss/<mp_id> 拿 channel.title。"""
    if mp_id in state["mpNames"]:
        return state["mpNames"][mp_id]
    try:
        raw = fetch(RSS_SINGLE_URL + mp_id, timeout=10)
        root = ET.fromstring(raw)
        ch = root.find("channel")
        title = (ch.findtext("title", default=mp_id).strip() if ch is not None else mp_id)
    except Exception as e:
        log(f"  warn: fetch {mp_id} 拿 channel.title 失败: {e}")
        title = mp_id
    state["mpNames"][mp_id] = title
    return title


def slugify(title: str) -> str:
    s = re.sub(r"[\\/:*?\"<>|\s]", "-", title).strip("-")[:80]
    return s or "untitled"


def title_filter(title: str, config: dict) -> tuple[str, str]:
    """返回 (status, matched_keyword)。

    status ∈ {whitelist, gray, blacklist}。
    优先级：whitelist > blacklist > graylist > 默认 blacklist。
    """
    if not title:
        return ("blacklist", "")
    for kw in config["whitelist"]["patterns"]:
        if kw and kw in title:
            return ("whitelist", kw)
    for kw in config["blacklist"]["patterns"]:
        if kw and kw in title:
            return ("blacklist", kw)
    for kw in config["graylist"]["patterns"]:
        if kw and kw in title:
            return ("gray", kw)
    return ("blacklist", "")


def write_article(
    item, mp_id: str, account: str, filter_status: str, filter_matched: str
) -> Path | None:
    title = (item.findtext("title", default="")).strip()
    link = (item.findtext("link", default="")).strip()
    guid = (item.findtext("guid", default="")).strip()
    pub = (item.findtext("pubDate", default="")).strip()
    ns = {"content": "http://purl.org/rss/1.0/modules/content/"}
    encoded = item.findtext("content:encoded", default="", namespaces=ns)

    pub_dt = parse_pubdate(pub)
    if not pub_dt:
        log(f"  skip: 无法解析 pubDate: {pub!r}")
        return None

    date_dir = RAW_DIR / pub_dt.strftime("%Y-%m-%d")
    date_dir.mkdir(parents=True, exist_ok=True)
    out_path = date_dir / f"{slugify(title)}.md"
    if out_path.exists():
        log(f"  exists: {out_path.relative_to(ROOT)}")
        return out_path

    body = html_to_text(encoded)
    header = (
        f"标题: {title}\n"
        f"公众号: {account}\n"
        f"mp_id: {mp_id}\n"
        f"发布时间: {pub}\n"
        f"原文链接: {link or guid}\n"
        f"filter_status: {filter_status}\n"
        f"filter_matched: {filter_matched}\n"
    )
    out_path.write_text(f"{header}\n{'-' * 40}\n\n{body}\n", encoding="utf-8")
    log(f"  saved: {out_path.relative_to(ROOT)} (filter={filter_status})")
    return out_path


# ---------- 主流程 ----------

def parse_dt(s: str | None) -> datetime | None:
    if not s:
        return None
    try:
        return datetime.fromisoformat(s).astimezone(CN_TZ)
    except Exception:
        return None


def compute_yesterday_window() -> tuple[datetime, datetime]:
    """计算"昨天整天"窗口：[昨天 0:00, 今天 0:00)。
    例如 6/17 0:30 跑：(2026-06-16 00:00, 2026-06-17 00:00)
    通过 --yesterday YYYY-MM-DD CLI 参数可覆盖（手动补跑某一天用）。
    """
    args = sys.argv[1:]
    override = None
    for i, a in enumerate(args):
        if a == "--yesterday" and i + 1 < len(args):
            override = args[i + 1]
            break
    if override:
        y = datetime.strptime(override, "%Y-%m-%d").replace(tzinfo=CN_TZ)
    else:
        now = now_cn()
        today_midnight = now.replace(hour=0, minute=0, second=0, microsecond=0)
        y = today_midnight - timedelta(days=1)
    return (y, y + timedelta(days=1))


def process_mp(mp_id: str, config: dict, state: dict, dry_run: bool, window: tuple[datetime, datetime]) -> dict:
    """处理单个 mp_id：拉 feed → 过滤 → 预筛 → 写 raw。返回 stats。"""
    stats = {"total": 0, "whitelist": 0, "gray": 0, "blacklist": 0, "saved": 0, "skipped_old": 0, "error": ""}
    cutoff, end = window
    log(f"  window: [{cutoff.isoformat()}, {end.isoformat()})")

    try:
        raw = fetch(RSS_SINGLE_URL + mp_id, timeout=10)
    except Exception as e:
        log(f"  warn: 拉取 {mp_id} 失败: {e}")
        stats["error"] = str(e)
        return stats

    root = ET.fromstring(raw)
    ch = root.find("channel")
    if ch is None:
        log(f"  warn: {mp_id} 返回没有 channel")
        return stats
    items = ch.findall("item")
    log(f"  got {len(items)} items from /rss/{mp_id}")
    stats["total"] = len(items)

    account = get_account_name(mp_id, state)
    log(f"  account: {account}")

    for item in items:
        pub = (item.findtext("pubDate", default="")).strip()
        pub_dt = parse_pubdate(pub)
        if not pub_dt:
            continue
        if pub_dt <= cutoff or pub_dt >= end:
            stats["skipped_old"] += 1
            continue

        title = (item.findtext("title", default="")).strip()
        status, matched = title_filter(title, config)

        if status == "blacklist":
            stats["blacklist"] += 1
            continue

        stats[status] += 1

        if not dry_run:
            write_article(item, mp_id, account, status, matched)
        stats["saved"] += 1

    return stats


def main() -> int:
    dry_run = "--dry-run" in sys.argv

    window = compute_yesterday_window()
    log(f"start (dry_run={dry_run}, window=[{window[0].isoformat()}, {window[1].isoformat()}))")
    config = load_config()
    mp_ids = config["mp_ids"]
    log(f"config: {len(mp_ids)} mp_ids, whitelist={len(config['whitelist']['patterns'])}, "
        f"blacklist={len(config['blacklist']['patterns'])}, graylist={len(config['graylist']['patterns'])}")

    state = load_state()
    state.setdefault("filterStats", {"lastRun": {"byMp": {}, "totals": {}}})

    totals = {"total": 0, "whitelist": 0, "gray": 0, "blacklist": 0, "saved": 0, "skipped_old": 0}
    by_mp: dict[str, dict] = {}

    for mp_id in mp_ids:
        log(f"--- {mp_id} ---")
        stats = process_mp(mp_id, config, state, dry_run, window)
        by_mp[mp_id] = stats
        for k in totals:
            if k in stats:
                totals[k] += stats[k]
        if stats.get("error"):
            log(f"  result: error={stats['error']}")
        else:
            log(f"  result: total={stats['total']} saved={stats['saved']} "
                f"whitelist={stats['whitelist']} gray={stats['gray']} blacklist={stats['blacklist']} "
                f"skipped_old={stats['skipped_old']}")

    log(f"TOTALS: total={totals['total']} saved={totals['saved']} "
        f"whitelist={totals['whitelist']} gray={totals['gray']} blacklist={totals['blacklist']} "
        f"skipped_old={totals['skipped_old']}")

    if not dry_run:
        state["filterStats"]["lastRun"] = {"byMp": by_mp, "totals": totals, "window": [w.isoformat() for w in window]}
        state["lastRunAt"] = now_cn().isoformat()
        state["lastError"] = None
        save_state(state)
        log("state 已更新")
    else:
        log("(dry-run: state 未更新)")

    return 0


if __name__ == "__main__":
    sys.exit(main())

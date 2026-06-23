#!/usr/bin/env python3
"""puller.py — 从 we-rss 拉 6 个 AI 科技公众号中近 N 天提到
「Loop Engineering / 循环工程 / 闭环工程 / Engineering Loop」的文章，
每篇导出为 PDF 落到 闲鱼商品/loop engineering/素材/ 下。

设计要点
--------
- 复用 we-rss 自带 PDF 导出（POST /api/v1/wx/tools/export/articles → 异步 → poll /export/list → 下载 zip → 解出 PDF）
- 标题命中直接入候选；未命中再拉正文（GET /api/v1/wx/articles/{id}）做二次匹配
- JWT 缓存到 .token.json，过期前（默认 3 天）复用
- 公众号名缓存到 .mp_names.json
- 命名：{YYYY-MM-DD}_{公众号slug}_{标题slug}.pdf；冲突自动追加 _2/_3
- --dry-run 只列命中清单，不下载不写 PDF
- 命中为 0 时退出码 0 + 控制台报告，不报错

用法:
  python puller.py                # 跑一次，窗口 7 天
  python puller.py --dry-run      # 列出命中，不下载
  python puller.py --days 14      # 改时间窗口
  python puller.py --mp MP_WXS_3254735000  # 只跑一个号
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
import zipfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

import requests
from dotenv import dotenv_values

# ---------- 路径与常量 ----------

ROOT = Path(__file__).resolve().parent
ENV_PATH = ROOT.parent.parent / ".env"  # E:\Desktop\me-os\.env
TOKEN_CACHE = ROOT / ".token.json"
MP_NAME_CACHE = ROOT / ".mp_names.json"

OUTPUT_DIR = Path(r"E:\Desktop\project\闲鱼商品\loop engineering\素材")
INDEX_FILE = OUTPUT_DIR / "_index.json"

WERSS_BASE = "http://localhost:8001"
CN_TZ = timezone(timedelta(hours=8))

# 6 个 AI 科技 / 人工智能类公众号
DEFAULT_MP_IDS = [
    "MP_WXS_3226363426",  # Datawhale
    "MP_WXS_2394911827",  # 非著名程序员
    "MP_WXS_3254735000",  # 程序员鱼皮
    "MP_WXS_3087832081",  # AGI Hunt
    "MP_WXS_3911448176",  # 空格的键盘
    "MP_WXS_3518034885",  # 小林coding
]

# 命中关键词（任一命中即视为 Loop Engineering 文章）
KEYWORDS = [
    "Loop Engineering",
    "循环工程",
    "闭环工程",
    "Engineering Loop",
]


def now_cn() -> datetime:
    return datetime.now(CN_TZ)


def log(msg: str) -> None:
    print(f"[{now_cn().isoformat(timespec='seconds')}] {msg}", flush=True)


# ---------- .env 加载 ----------

def load_env() -> dict:
    env = dotenv_values(ENV_PATH)
    user = env.get("WERSS_ADMIN_USER")
    pwd = env.get("WERSS_ADMIN_PASS")
    if not user or not pwd:
        log(f"FATAL: .env 缺 WERSS_ADMIN_USER / WERSS_ADMIN_PASS（{ENV_PATH}）")
        sys.exit(1)
    return {"user": user, "password": pwd}


# ---------- JWT 缓存 ----------

def load_token() -> str | None:
    if not TOKEN_CACHE.exists():
        return None
    try:
        d = json.loads(TOKEN_CACHE.read_text(encoding="utf-8"))
        if d.get("expires_at") and d["expires_at"] > time.time() + 60:
            return d["access_token"]
    except Exception:
        return None
    return None


def save_token(access_token: str, expires_in: int) -> None:
    TOKEN_CACHE.write_text(
        json.dumps(
            {
                "access_token": access_token,
                "expires_at": time.time() + expires_in - 300,  # 提前 5 分钟失效
                "saved_at": now_cn().isoformat(timespec="seconds"),
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )


def login(creds: dict) -> str:
    cached = load_token()
    if cached:
        log("JWT 命中缓存，跳过登录")
        return cached
    log(f"POST /api/v1/wx/auth/token as {creds['user']}")
    r = requests.post(
        f"{WERSS_BASE}/api/v1/wx/auth/token",
        data={
            "username": creds["user"],
            "password": creds["password"],
            "grant_type": "password",
        },
        timeout=15,
    )
    if r.status_code != 200:
        log(f"FATAL: login 失败 {r.status_code}: {r.text[:200]}")
        sys.exit(1)
    j = r.json()
    token = j.get("access_token")
    if not token:
        log(f"FATAL: 响应里没 access_token: {j}")
        sys.exit(1)
    save_token(token, j.get("expires_in", 259200))
    log(f"登录成功，token 有效期 {j.get('expires_in', 0)}s")
    return token


def auth_headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


# ---------- 公众号名缓存 ----------

def load_mp_names() -> dict:
    if not MP_NAME_CACHE.exists():
        return {}
    try:
        return json.loads(MP_NAME_CACHE.read_text(encoding="utf-8"))
    except Exception:
        return {}


def save_mp_names(d: dict) -> None:
    MP_NAME_CACHE.write_text(json.dumps(d, ensure_ascii=False, indent=2), encoding="utf-8")


def get_mp_name(mp_id: str, token: str) -> str:
    cache = load_mp_names()
    if mp_id in cache:
        return cache[mp_id]
    r = requests.get(
        f"{WERSS_BASE}/api/v1/wx/mps/{mp_id}",
        headers=auth_headers(token),
        timeout=10,
    )
    if r.status_code == 200:
        try:
            data = r.json().get("data") or {}
            name = data.get("mp_name") or mp_id
        except Exception:
            name = mp_id
    else:
        name = mp_id
    cache[mp_id] = name
    save_mp_names(cache)
    return name


# ---------- 拉文章列表 ----------

def list_articles(mp_id: str, token: str, days: int) -> list[dict]:
    """拉该公众号近 days 天的文章（按 publish_time 客户端过滤）。"""
    cutoff = now_cn() - timedelta(days=days)
    cutoff_ts = cutoff.timestamp()
    collected: list[dict] = []
    offset = 0
    limit = 100  # we-rss max
    while True:
        r = requests.get(
            f"{WERSS_BASE}/api/v1/wx/articles",
            params={"mp_id": mp_id, "limit": limit, "offset": offset},
            headers=auth_headers(token),
            timeout=20,
        )
        if r.status_code != 200:
            log(f"  warn: /articles {mp_id} offset={offset} → {r.status_code}: {r.text[:150]}")
            break
        try:
            j = r.json()
        except Exception as e:
            log(f"  warn: /articles {mp_id} JSON 解析失败: {e}")
            break
        data = j.get("data") or {}
        batch = data.get("list") or []
        total = data.get("total") or 0
        if not batch:
            break
        for a in batch:
            ts = a.get("publish_time") or 0
            if ts >= cutoff_ts:
                collected.append(a)
        # 分页终止条件：返回的 batch 全部都在窗口内才继续翻，否则 stop
        oldest_in_batch = min((a.get("publish_time") or 0) for a in batch)
        if oldest_in_batch < cutoff_ts or len(batch) < limit:
            break
        offset += limit
        if offset >= total:
            break
    return collected


# ---------- 单篇正文 ----------

def get_article_content(article_id: str, token: str) -> str:
    """拿单篇文章完整正文（HTML 字符串）。失败返回空串。"""
    r = requests.get(
        f"{WERSS_BASE}/api/v1/wx/articles/{article_id}",
        headers=auth_headers(token),
        timeout=20,
    )
    if r.status_code != 200:
        return ""
    try:
        j = r.json()
        data = j.get("data") or j
        # we-rss 字段名可能为 content / html_content / markdown
        for k in ("content", "html_content", "markdown", "html", "body"):
            v = data.get(k)
            if v and isinstance(v, str):
                return v
        return json.dumps(data, ensure_ascii=False)
    except Exception:
        return ""


# ---------- Loop Engineering 匹配 ----------

def html_to_text(html: str) -> str:
    """粗略去标签，保留正文。"""
    if not html:
        return ""
    s = re.sub(r"<script[\s\S]*?</script>", " ", html, flags=re.I)
    s = re.sub(r"<style[\s\S]*?</style>", " ", s, flags=re.I)
    s = re.sub(r"<[^>]+>", " ", s)
    s = re.sub(r"&nbsp;", " ", s)
    s = re.sub(r"&amp;", "&", s)
    s = re.sub(r"&lt;", "<", s)
    s = re.sub(r"&gt;", ">", s)
    s = re.sub(r"\s+", " ", s)
    return s.strip()


def is_loop_engineering(title: str, content_text: str) -> str | None:
    """返回命中的关键词，否则 None。"""
    for kw in KEYWORDS:
        if kw in title:
            return kw
    for kw in KEYWORDS:
        if kw in content_text:
            return kw
    return None


# ---------- 文件名 slug ----------

def slugify(s: str, max_len: int = 60) -> str:
    s = re.sub(r"[\\/:*?\"<>|\r\n\t]", "-", s)
    s = re.sub(r"\s+", "-", s).strip("-")
    return s[:max_len] or "untitled"


def unique_pdf_path(date_str: str, mp_slug: str, title: str) -> Path:
    base = f"{date_str}_{mp_slug}_{slugify(title)}.pdf"
    p = OUTPUT_DIR / base
    if not p.exists():
        return p
    for i in range(2, 100):
        p = OUTPUT_DIR / f"{date_str}_{mp_slug}_{slugify(title)}_{i}.pdf"
        if not p.exists():
            return p
    return p  # 极端情况返回 _99


# ---------- we-rss PDF 导出（异步） ----------

def trigger_export(mp_id: str, doc_id: str, token: str) -> str:
    """POST /tools/export/articles，返回 export_path（zip 在 we-rss 容器内路径）。"""
    r = requests.post(
        f"{WERSS_BASE}/api/v1/wx/tools/export/articles",
        headers={**auth_headers(token), "Content-Type": "application/json"},
        json={
            "mp_id": mp_id,
            "doc_id": [doc_id],  # 必须是 list
            "export_pdf": True,
            "add_title": True,
            "remove_images": True,
            "remove_links": True,
        },
        timeout=20,
    )
    if r.status_code != 200:
        log(f"  warn: trigger_export {doc_id} → {r.status_code}: {r.text[:150]}")
        return ""
    try:
        return r.json().get("data", {}).get("export_path", "")
    except Exception:
        return ""


def list_export_files(mp_id: str, token: str) -> list[dict]:
    r = requests.get(
        f"{WERSS_BASE}/api/v1/wx/tools/export/list",
        params={"mp_id": mp_id},
        headers=auth_headers(token),
        timeout=15,
    )
    if r.status_code != 200:
        return []
    try:
        return r.json().get("data") or []
    except Exception:
        return []


def download_export_zip(download_url: str, token: str) -> bytes:
    r = requests.get(
        f"{WERSS_BASE}{download_url}" if download_url.startswith("/") else download_url,
        headers=auth_headers(token),
        timeout=60,
    )
    r.raise_for_status()
    return r.content


def wait_for_export_zip(mp_id: str, trigger_time: float, token: str, max_wait: int = 60) -> dict | None:
    """轮询 /export/list 拿到 trigger_time 之后该 mp_id 下最新一条文件。
    注意：export_path 里的时间戳是 server 本地时间（13:28:17），但 /export/list 里
    的 created_time 是 UTC 字符串（05:28:17）。文件名匹配不可靠，所以改成
    "该 mp_id 下 created_time 晚于 trigger 时刻的最新一条"。
    """
    deadline = time.time() + max_wait
    while time.time() < deadline:
        files = list_export_files(mp_id, token)
        # 按 created_time 降序
        files.sort(key=lambda f: f.get("created_time", ""), reverse=True)
        for f in files:
            ct = f.get("created_time", "")
            # ISO 格式转 epoch
            try:
                ct_epoch = datetime.fromisoformat(ct).timestamp()
            except Exception:
                continue
            if ct_epoch >= trigger_time - 5:  # 容差 5s
                return f
        time.sleep(2)
    return None


def export_one_pdf(mp_id: str, article_id: str, token: str) -> Path | None:
    """导出单篇文章为 PDF：trigger → wait → download → unzip。返回 PDF 路径。"""
    # 触发前先 update 一下 mp_id，避免 we-rss 对"当天新增订阅"漏注册导出任务
    try:
        requests.get(
            f"{WERSS_BASE}/api/v1/wx/mps/update/{mp_id}",
            headers=auth_headers(token),
            timeout=10,
        )
    except Exception:
        pass
    trigger_time = time.time()
    exp = trigger_export(mp_id, article_id, token)
    if not exp:
        return None
    entry = wait_for_export_zip(mp_id, trigger_time, token, max_wait=60)
    if not entry:
        log(f"  warn: 等不到 mp_id={mp_id} 在 trigger 之后的新文件")
        return None
    try:
        zip_bytes = download_export_zip(entry["download_url"], token)
    except Exception as e:
        log(f"  warn: 下载 zip 失败: {e}")
        return None
    try:
        with zipfile.ZipFile(__import__("io").BytesIO(zip_bytes)) as z:
            pdfs = [n for n in z.namelist() if n.lower().endswith(".pdf")]
            if not pdfs:
                log(f"  warn: zip 里没 PDF: {z.namelist()}")
                return None
            # zip 内只有一篇 PDF
            pdf_name = pdfs[0]
            with z.open(pdf_name) as f:
                # 临时落盘到 OUTPUT_DIR，重命名为基于 {date}_{mp}_{title}.pdf
                tmp_path = OUTPUT_DIR / f"_tmp_{article_id}.pdf"
                tmp_path.write_bytes(f.read())
                return tmp_path
    except Exception as e:
        log(f"  warn: 解 zip 失败: {e}")
        return None


# ---------- 主流程 ----------

def write_index(index: list[dict]) -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    INDEX_FILE.write_text(
        json.dumps(index, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )


def load_existing_index() -> list[dict]:
    """读历史 index.json，按 article_id 去重，返回已有命中记录。"""
    if not INDEX_FILE.exists():
        return []
    try:
        d = json.loads(INDEX_FILE.read_text(encoding="utf-8"))
        # 只保留成功下载（pdf_filename 存在且文件在盘上）的
        return [x for x in d if x.get("pdf_filename") and (OUTPUT_DIR / x["pdf_filename"]).exists()]
    except Exception:
        return []


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--days", type=int, default=7, help="时间窗口（天）")
    ap.add_argument("--dry-run", action="store_true", help="只列命中不下载")
    ap.add_argument("--mp", default=None, help="只跑单个 mp_id（覆盖默认 6 个）")
    ap.add_argument("--keyword", action="append", default=None,
                    help="追加自定义关键词（可重复）")
    args = ap.parse_args()

    keywords = list(KEYWORDS)
    if args.keyword:
        keywords.extend(args.keyword)

    mp_ids = [args.mp] if args.mp else DEFAULT_MP_IDS
    log(f"start dry_run={args.dry_run} days={args.days} mp_ids={len(mp_ids)}")

    creds = load_env()
    token = login(creds)

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    # 加载历史已下载记录，幂等
    existing = load_existing_index()
    existing_ids = {x["article_id"] for x in existing}
    if existing:
        log(f"历史已下载 {len(existing)} 篇，跳过这些 article_id")

    candidates: list[dict] = []  # 最终命中清单
    index: list[dict] = list(existing)  # 保留历史，新命中追加

    for mp_id in mp_ids:
        log(f"--- {mp_id} ---")
        mp_name = get_mp_name(mp_id, token)
        log(f"  account: {mp_name}")

        articles = list_articles(mp_id, token, args.days)
        log(f"  pulled {len(articles)} articles in {args.days}d window")
        if not articles:
            continue

        # 标题先扫一遍
        title_hits = []
        need_content = []
        for a in articles:
            title = a.get("title", "")
            hit = next((kw for kw in keywords if kw in title), None)
            if hit:
                title_hits.append((a, hit))
            else:
                need_content.append(a)

        log(f"  title hits: {len(title_hits)}, need content check: {len(need_content)}")

        # 标题命中的直接入候选（已下载过的跳过）
        for a, kw in title_hits:
            if a.get("id") in existing_ids:
                continue
            candidates.append({
                "mp_id": mp_id,
                "mp_name": mp_name,
                "article_id": a.get("id"),
                "title": a.get("title", ""),
                "publish_time": a.get("publish_time"),
                "publish_time_iso": datetime.fromtimestamp(
                    a.get("publish_time") or 0, tz=CN_TZ
                ).isoformat(timespec="seconds"),
                "url": a.get("url", ""),
                "matched_keyword": kw,
                "match_layer": "title",
            })

        # 标题未命中的拉正文（已下载过的跳过）
        for a in need_content:
            aid = a.get("id")
            if aid in existing_ids:
                continue
            html = get_article_content(aid, token)
            if not html:
                continue
            text = html_to_text(html)
            hit = next((kw for kw in keywords if kw in text), None)
            if hit:
                candidates.append({
                    "mp_id": mp_id,
                    "mp_name": mp_name,
                    "article_id": aid,
                    "title": a.get("title", ""),
                    "publish_time": a.get("publish_time"),
                    "publish_time_iso": datetime.fromtimestamp(
                        a.get("publish_time") or 0, tz=CN_TZ
                    ).isoformat(timespec="seconds"),
                    "url": a.get("url", ""),
                    "matched_keyword": hit,
                    "match_layer": "content",
                })

    log(f"=== HITS: {len(candidates)} ===")
    for c in candidates:
        log(f"  - [{c['mp_name']}] {c['title']}  (kw={c['matched_keyword']!r}, layer={c['match_layer']})")

    if args.dry_run:
        log("(dry-run: 跳过下载 + 不写 index)")
        return 0

    if not candidates:
        log("0 hits, saved 0 PDFs")
        write_index([])
        return 0

    # 下载 PDF
    saved = 0
    for c in candidates:
        mp_slug = slugify(c["mp_name"], max_len=20)
        date_str = datetime.fromtimestamp(c["publish_time"], tz=CN_TZ).strftime("%Y-%m-%d")
        target = unique_pdf_path(date_str, mp_slug, c["title"])
        log(f"导出: {c['article_id']}  →  {target.name}")
        tmp = export_one_pdf(c["mp_id"], c["article_id"], token)
        if tmp and tmp.exists():
            tmp.replace(target)
            saved += 1
            index.append({
                **c,
                "pdf_path": str(target),
                "pdf_filename": target.name,
            })
        else:
            log(f"  skip: 导出失败")
            index.append({**c, "pdf_path": None, "pdf_filename": None, "error": "export_failed"})

    write_index(index)
    log(f"DONE: hits={len(candidates)} saved={saved}  →  {INDEX_FILE}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

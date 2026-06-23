#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Claude Code Stop Hook - 派发器
触发时机: Stop / PostCompact（用户级 ~/.claude/settings.json）
职责: 只做"读 stdin → 写队列 → 立即返回"。

实际摘要工作由 routines/save session/summarize-worker.js (PM2 守护) 异步完成。
"""
import os
import sys
import json
import time
from datetime import datetime
from pathlib import Path

# Windows 下 stdout 重定向时需要 UTF-8
if sys.platform == 'win32':
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

SCRIPT_DIR = Path(__file__).resolve().parent
QUEUE_DIR = SCRIPT_DIR / 'queue'
DEBUG_LOG = SCRIPT_DIR / 'debug.log'

# 用户级 transcript 根目录
PROJECTS_ROOT = Path.home() / '.claude' / 'projects'


def debug_log(msg):
    try:
        with open(DEBUG_LOG, 'a', encoding='utf-8') as f:
            f.write(f"[{datetime.now().isoformat(timespec='seconds')}] {msg}\n")
    except Exception:
        pass


def find_latest_transcript_in_cwd(cwd):
    """根据 cwd 推断项目目录，找该目录下最新的 .jsonl（> 1KB）"""
    if not cwd:
        return None
    # cwd = "E:\\Desktop\\me-os" -> 目录名 = "E--Desktop-me-os"
    # 用 Path 处理跨平台分隔符
    cwd_path = Path(cwd)
    parts = [p.replace(' ', '-') for p in cwd_path.parts]
    proj_dir_name = '-'.join(parts).rstrip('-')
    proj_dir = PROJECTS_ROOT / proj_dir_name
    if not proj_dir.exists():
        debug_log(f"推断的项目目录不存在: {proj_dir}")
        return None
    candidates = [p for p in proj_dir.glob('*.jsonl') if p.stat().st_size > 1024]
    if not candidates:
        debug_log(f"项目目录下无 jsonl: {proj_dir}")
        return None
    return str(max(candidates, key=lambda p: p.stat().st_mtime))


def _parse_payload(raw_bytes):
    """多策略解析 stdin payload，最大限度容忍编码损坏。返回 dict（失败返回 {}）。

    三级策略：
      1) 严格 utf-8 / utf-8-sig 解码 + strict=False 容错 JSON
      2) surrogatepass 保留未配对 surrogate codepoint 后重试
      3) errors='replace' 把非法字节替成 U+FFFD 后重试
    """
    if not raw_bytes or not raw_bytes.strip():
        return {}
    # 1) 严格 utf-8 系列
    for enc in ('utf-8', 'utf-8-sig'):
        try:
            return json.loads(raw_bytes.decode(enc), strict=False)
        except (UnicodeDecodeError, json.JSONDecodeError):
            continue
    # 2) 保留 surrogate codepoint
    try:
        text = raw_bytes.decode('utf-8', errors='surrogatepass')
        return json.loads(text, strict=False)
    except Exception:
        pass
    # 3) 替换非法字节
    try:
        text = raw_bytes.decode('utf-8', errors='replace')
        return json.loads(text, strict=False)
    except Exception:
        return {}


def main():
    # 1. 读 stdin 拿 hook 传入的 payload（用 buffer 拿原始字节，避免 Windows 编码污染）
    try:
        raw_bytes = sys.stdin.buffer.read() if hasattr(sys.stdin, 'buffer') else sys.stdin.read().encode('utf-8')
    except Exception as e:
        raw_bytes = b''
        debug_log(f"stdin.buffer.read 失败: {e}")

    debug_log(f"stdin raw ({len(raw_bytes)} bytes): {raw_bytes[:500]!r}")

    payload = _parse_payload(raw_bytes)
    if not payload:
        debug_log("⚠️ 所有 JSON 解析策略失败，session 降级为 no-id")

    debug_log(f"payload keys: {list(payload.keys())}")

    session_id = payload.get('session_id', '') or f'no-id-{int(time.time())}'
    transcript_path = payload.get('transcript_path', '') or ''
    cwd = payload.get('cwd', '') or ''
    hook_event = payload.get('hook_event_name', '') or 'Stop'

    # 2. transcript_path 缺失或文件不存在 → 用 cwd 推断 fallback
    if not transcript_path or not Path(transcript_path).exists():
        debug_log(f"transcript_path 缺失或不存在 ({transcript_path!r})，尝试 cwd 推断")
        fallback = find_latest_transcript_in_cwd(cwd)
        if fallback and Path(fallback).exists():
            debug_log(f"cwd 推断命中: {fallback}")
            transcript_path = fallback
        else:
            debug_log(f"cwd 推断失败，session={session_id} 跳过入队")
            print(json.dumps(
                {"systemMessage": f"⚠️ transcript_path 缺失且 cwd 推断失败 (session {session_id[:8]})，跳过摘要入队"},
                ensure_ascii=False,
            ))
            return

    # 3. 写队列
    try:
        QUEUE_DIR.mkdir(parents=True, exist_ok=True)
        task = {
            'session_id': session_id,
            'transcript_path': str(transcript_path),
            'cwd': cwd,
            'hook_event': hook_event,
            'enqueued_at': datetime.now().isoformat(timespec='seconds'),
        }
        # 用 session_id 作为文件名，多项目/多次触发不互相覆盖
        task_file = QUEUE_DIR / f'{session_id}.json'
        # 短暂原子写：先写 .tmp 再 rename
        tmp_file = task_file.with_suffix('.json.tmp')
        tmp_file.write_text(
            json.dumps(task, ensure_ascii=False, indent=2),
            encoding='utf-8',
        )
        os.replace(tmp_file, task_file)
    except Exception as e:
        debug_log(f"写队列失败: {e}")
        print(json.dumps(
            {"systemMessage": f"⚠️ 入队失败: {e}"},
            ensure_ascii=False,
        ))
        return

    debug_log(f"✅ 入队: session={session_id[:8]} transcript={Path(transcript_path).name}")
    # 4. 立即返回（< 200ms，不阻塞 Claude）
    print(json.dumps(
        {"systemMessage": f"📥 已入队，等待后台摘要: {session_id[:8]}"},
        ensure_ascii=False,
    ))


if __name__ == "__main__":
    main()

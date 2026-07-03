# tests/test_xianyu_scraper.py
import io
import json
import subprocess
import sys
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent.parent))
from xianyu_scraper import (
    BASE_DIR,
    get_unique_folder,
    main,
    process_item,
    sanitize_folder_name,
)

def test_sanitize_folder_name_chinese():
    """中文标题应该保留"""
    assert "测试商品" == sanitize_folder_name("测试商品")

def test_sanitize_folder_name_mixed():
    """中英文混合标题，只保留文字"""
    assert "测试商品Test123_456" == sanitize_folder_name("测试商品@#$%Test123_456")

def test_sanitize_folder_name_numbers():
    """纯数字标题"""
    assert "12345" == sanitize_folder_name("12345")

def test_sanitize_folder_name_special():
    """特殊字符应该被过滤"""
    assert "hello" == sanitize_folder_name("hello<>?|")

def test_get_unique_folder_creates_new(tmp_path):
    """新文件夹应该直接创建"""
    base = tmp_path / "新商品"
    result = get_unique_folder(base)
    assert result == base

def test_get_unique_folder_existing_adds_suffix(tmp_path):
    """已存在的文件夹应该加数字后缀"""
    base = tmp_path / "新商品"
    base.mkdir()
    result = get_unique_folder(base)
    assert str(result) == str(base) + "_1"

def test_get_unique_folder_multiple_existing(tmp_path):
    """多个已存在时，应该找最小的可用后缀"""
    base = tmp_path / "新商品"
    base.mkdir()
    (tmp_path / "新商品_1").mkdir()
    result = get_unique_folder(base)
    assert str(result) == str(base) + "_2"


# --- process_item 与 CLI 模式测试 ---


def _opencli_ok(json_data: str) -> MagicMock:
    m = MagicMock()
    m.returncode = 0
    m.stdout = json_data.encode("utf-8")
    m.stderr = b""
    return m


def _opencli_fail(stderr: str = "error") -> MagicMock:
    m = MagicMock()
    m.returncode = 1
    m.stdout = b""
    m.stderr = stderr.encode("utf-8")
    return m


def _png_response(width: int = 10, height: int = 10) -> MagicMock:
    m = MagicMock()
    m.status_code = 200
    buf = io.BytesIO()
    Image.new("RGB", (width, height), color="red").save(buf, format="PNG")
    m.content = buf.getvalue()
    return m


@pytest.fixture
def isolated_base_dir(tmp_path, monkeypatch):
    """把 BASE_DIR 重定向到 tmp_path，避免污染真实目录。"""
    monkeypatch.setattr("xianyu_scraper.BASE_DIR", tmp_path)
    return tmp_path


def test_process_item_success(isolated_base_dir):
    """opencli 返回有效 JSON + 图片下载成功 → 返回 True，产物完整。"""
    payload = json.dumps(
        [{"title": "测试商品", "description": "商品描述", "image_urls": ["http://x/a.jpg"]}],
        ensure_ascii=False,
    )
    with patch("xianyu_scraper.subprocess.run", return_value=_opencli_ok(payload)), \
         patch("xianyu_scraper.requests.get", return_value=_png_response()):
        ok = process_item("12345")

    assert ok is True
    folder = isolated_base_dir / "测试商品"
    assert folder.is_dir()
    assert (folder / "商品.md").read_text(encoding="utf-8") == "# 测试商品\n\n商品描述"
    assert (folder / "images" / "1.png").is_file()


def test_process_item_opencli_failure(isolated_base_dir):
    """opencli 返回非 0 → 返回 False，不建文件夹。"""
    with patch("xianyu_scraper.subprocess.run", return_value=_opencli_fail()):
        ok = process_item("12345")
    assert ok is False
    assert list(isolated_base_dir.iterdir()) == []


def test_process_item_timeout(isolated_base_dir):
    """opencli 超时 → 返回 False，不建文件夹。"""
    with patch(
        "xianyu_scraper.subprocess.run",
        side_effect=subprocess.TimeoutExpired(cmd="cmd", timeout=90),
    ):
        ok = process_item("12345")
    assert ok is False
    assert list(isolated_base_dir.iterdir()) == []


def test_process_item_json_decode_error(isolated_base_dir):
    """opencli 返回非 JSON 字符串 → 返回 False。"""
    with patch("xianyu_scraper.subprocess.run", return_value=_opencli_ok("not json {{{")):
        ok = process_item("12345")
    assert ok is False
    assert list(isolated_base_dir.iterdir()) == []


def test_process_item_empty_title_uses_id_fallback(isolated_base_dir):
    """title 为空时，文件夹名兜底为 item_{id}。"""
    payload = json.dumps([{"title": "", "description": "desc", "image_urls": []}])
    with patch("xianyu_scraper.subprocess.run", return_value=_opencli_ok(payload)):
        ok = process_item("12345")
    assert ok is True
    assert (isolated_base_dir / "item_12345").is_dir()


def test_main_batch_mode_exit_code_all_success(isolated_base_dir):
    """批处理全部成功 → exit code 0，process_item 调用次数 = ID 数。"""
    payload = json.dumps([{"title": "T", "description": "D", "image_urls": []}])
    with patch("sys.argv", ["xianyu_scraper.py", "a", "b", "c"]), \
         patch("xianyu_scraper.process_item", return_value=True) as mock_proc:
        with pytest.raises(SystemExit) as exc:
            main()
        assert exc.value.code == 0
    assert mock_proc.call_count == 3
    assert [c.args[0] for c in mock_proc.call_args_list] == ["a", "b", "c"]


def test_main_batch_mode_exit_code_on_failure(isolated_base_dir):
    """批处理含失败 → exit code 1。"""
    with patch("sys.argv", ["xianyu_scraper.py", "a", "b"]), \
         patch("xianyu_scraper.process_item", side_effect=[True, False]):
        with pytest.raises(SystemExit) as exc:
            main()
        assert exc.value.code == 1


def test_argparse_help_exits_zero():
    """`--help` 不报错（CLI 入口可发现性）。"""
    with patch("sys.argv", ["xianyu_scraper.py", "--help"]):
        with pytest.raises(SystemExit) as exc:
            main()
        assert exc.value.code == 0
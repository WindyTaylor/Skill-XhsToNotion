"""添加「作者主页链接」字段并回填已有笔记的作者主页。"""
from __future__ import annotations

import json
import re
import sys
import time
from pathlib import Path

import requests
import urllib3

urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

PROGRAM_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(PROGRAM_DIR))

from notion_manager import AUTHOR_URL_PROP, NotionNoteManager  # noqa: E402

NOTION_VERSION = "2022-06-28"
MOBILE_UA = (
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) "
    "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
)


def load_config() -> dict:
    return json.loads((PROGRAM_DIR / "config.json").read_text(encoding="utf-8"))


def ensure_property(config: dict) -> None:
    token = config["NOTION_API_KEY"]
    database_id = config["NOTION_DATABASE_ID"]
    url = f"https://api.notion.com/v1/databases/{database_id}"
    headers = {
        "Authorization": f"Bearer {token}",
        "Notion-Version": NOTION_VERSION,
        "Content-Type": "application/json",
    }
    current = requests.get(url, headers=headers, timeout=30)
    current.raise_for_status()
    props = current.json().get("properties", {})
    if AUTHOR_URL_PROP in props:
        print(f"[SKIP] 字段已存在: {AUTHOR_URL_PROP}")
        return
    response = requests.patch(
        url, headers=headers, json={"properties": {AUTHOR_URL_PROP: {"url": {}}}}, timeout=30
    )
    if response.status_code >= 400:
        print("[FAIL] 添加字段失败:", response.status_code, response.text[:400])
        raise SystemExit(1)
    print(f"[OK] 已添加字段: {AUTHOR_URL_PROP}")


def _douyin_author_url(url: str) -> str:
    from douyin_extractor import DouyinExtractor

    extractor = DouyinExtractor()
    final_url, note_id = extractor.resolve(url)
    if not note_id:
        return ""
    # 直接渲染解析，绕过 7 天缓存（旧缓存没有 author_url）
    html = extractor.render(final_url)
    data = extractor.extract_from_html(html, final_url, note_id)
    return str(data.get("author_url") or "").strip()


def _xhs_html_fallback(url: str) -> str:
    try:
        response = requests.get(
            url,
            headers={"User-Agent": MOBILE_UA, "Accept-Language": "zh-CN,zh;q=0.9"},
            timeout=20,
            verify=False,
        )
        if response.status_code != 200:
            return ""
        text = response.text
        match = re.search(r'"user(?:Id|_id)":"([0-9a-f]{24})"', text)
        if not match:
            match = re.search(r'"userId":"([0-9a-f]{24})"', text)
        if match:
            return f"https://www.xiaohongshu.com/user/profile/{match.group(1)}"
    except requests.RequestException as error:
        print(f"[WARN] 小红书兜底抓取失败: {error}")
    return ""


def _xhs_author_url(url: str) -> str:
    from local_extractor import XiaohongshuExtractor

    extractor = XiaohongshuExtractor()
    for _ in range(3):
        data = extractor.extract_from_url(url) or {}
        author_url = str(data.get("author_url") or "").strip()
        if author_url:
            return author_url
        time.sleep(1.5)
    return _xhs_html_fallback(url)


def author_url_for(note_url: str) -> str:
    url = str(note_url or "").strip()
    if not url:
        return ""
    lowered = url.lower()
    try:
        if "douyin.com" in lowered:
            return _douyin_author_url(url)
        if "xiaohongshu.com" in lowered or "xhslink.com" in lowered:
            return _xhs_author_url(url)
    except Exception as error:  # noqa: BLE001
        print(f"[WARN] 提取异常: {error}")
    return ""


def backfill() -> None:
    manager = NotionNoteManager()
    notes = manager.query_notes({"limit": 100})["notes"]
    filled = 0
    for note in notes:
        if note.get("author_url"):
            print(f"[SKIP] {note.get('author')} 已有作者主页")
            continue
        author_url = author_url_for(note.get("url", ""))
        if not author_url:
            print(f"[WARN] 未拿到作者主页: {note.get('author')}")
            continue
        manager.patch_page_properties(note["id"], {AUTHOR_URL_PROP: {"url": author_url}})
        filled += 1
        print(f"[OK] {note.get('author')} -> {author_url}")
    print(f"[DONE] 回填 {filled} 篇")


if __name__ == "__main__":
    config = load_config()
    ensure_property(config)
    backfill()

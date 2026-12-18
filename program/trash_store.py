"""本地回收站：记录被删除的笔记、摄影素材和拆图临时图片。

- 删除时写入 `program/data/trash/index.json`，图片尽量落盘到 `program/data/trash/images/`，
  避免 Notion 签名 URL 过期后看不到缩略图。
- 超过 30 天的条目在每次读取时自动清理（连同本地图片文件）。
- Notion 页面本身只做 archive（Notion API 无法永久删除），"彻底删除"在这里表示
  从回收站列表移除，不再可恢复。
"""

import base64
import binascii
import json
import os
import threading
import time
import uuid

import requests

PROGRAM_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(PROGRAM_DIR, "data")
TRASH_DIR = os.path.join(DATA_DIR, "trash")
IMAGE_DIR = os.path.join(TRASH_DIR, "images")
INDEX_FILE = os.path.join(TRASH_DIR, "index.json")

TTL_DAYS = 30
TTL_SECONDS = TTL_DAYS * 24 * 3600
_LOCK = threading.Lock()


def _ensure_dirs():
    os.makedirs(IMAGE_DIR, exist_ok=True)


def _load():
    if not os.path.exists(INDEX_FILE):
        return []
    try:
        with open(INDEX_FILE, encoding="utf-8") as fh:
            data = json.load(fh)
        return data if isinstance(data, list) else []
    except (OSError, ValueError):
        return []


def _save(items):
    _ensure_dirs()
    tmp = INDEX_FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(items, fh, ensure_ascii=False, indent=2)
    os.replace(tmp, INDEX_FILE)


def _public(entry, now=None):
    now = now or time.time()
    deleted_at = float(entry.get("deleted_at") or now)
    item = dict(entry)
    item["deleted_at"] = deleted_at
    item["expires_at"] = deleted_at + TTL_SECONDS
    item["days_left"] = max(0, int((item["expires_at"] - now) // 86400))
    return item


def _delete_image(entry):
    filename = entry.get("image_file")
    if not filename:
        return
    path = os.path.join(IMAGE_DIR, os.path.basename(filename))
    try:
        if os.path.exists(path):
            os.remove(path)
    except OSError:
        pass


def _purge(items, now=None):
    now = now or time.time()
    kept = []
    for entry in items:
        if now - float(entry.get("deleted_at") or 0) >= TTL_SECONDS:
            _delete_image(entry)
            continue
        kept.append(entry)
    return kept


def _save_image_bytes(entry_id, raw, ext=".jpg"):
    _ensure_dirs()
    ext = ext if ext.startswith(".") else "." + ext
    filename = f"{entry_id}{ext}"
    with open(os.path.join(IMAGE_DIR, filename), "wb") as fh:
        fh.write(raw)
    return filename


def save_data_url_image(entry_id, data_url):
    """把 data:image/...;base64,... 存成本地文件。"""
    try:
        header, _, payload = data_url.partition(",")
        if "base64" not in header:
            return ""
        raw = base64.b64decode(payload)
        if not raw:
            return ""
        ext = ".png"
        if "image/jpeg" in header or "image/jpg" in header:
            ext = ".jpg"
        elif "image/webp" in header:
            ext = ".webp"
        elif "image/gif" in header:
            ext = ".gif"
        return _save_image_bytes(entry_id, raw, ext)
    except (binascii.Error, ValueError):
        return ""


def save_remote_image(entry_id, url, timeout=6):
    """删除时顺手把缩略图存到本地，避免签名 URL 过期。"""
    if not url or url.startswith("data:"):
        return ""
    try:
        response = requests.get(url, timeout=timeout, verify=False, headers={
            "User-Agent": "Mozilla/5.0",
        })
        if response.status_code != 200 or not response.content:
            return ""
        content_type = (response.headers.get("Content-Type") or "").lower()
        ext = ".jpg"
        for candidate, suffix in (("png", ".png"), ("webp", ".webp"), ("gif", ".gif"), ("jpeg", ".jpg")):
            if candidate in content_type:
                ext = suffix
                break
        return _save_image_bytes(entry_id, response.content, ext)
    except requests.exceptions.RequestException:
        return ""


def add_entry(kind, title, *, page_id="", note_page_id="", subtitle="", image_url="",
              source_url="", image_index=None, extra=None, image_bytes=None, image_ext=".jpg"):
    """新增一条回收站记录，返回公开字段。"""
    entry_id = uuid.uuid4().hex
    image_file = ""
    # 缩略图下载放到锁外，避免批量删除时被串行化
    if image_bytes:
        image_file = _save_image_bytes(entry_id, image_bytes, image_ext)
        image_url = f"/trash-images/{image_file}"
    elif source_url.startswith("data:image/"):
        image_file = save_data_url_image(entry_id, source_url)
        if image_file:
            served = f"/trash-images/{image_file}"
            source_url = served
            image_url = served
    elif image_url:
        image_file = save_remote_image(entry_id, image_url)
    entry = {
        "id": entry_id,
        "kind": kind,
        "title": title or "未命名",
        "subtitle": subtitle or "",
        "page_id": page_id or "",
        "note_page_id": note_page_id or "",
        "image_url": image_url or "",
        "source_url": source_url or "",
        "image_file": image_file,
        "image_index": image_index,
        "extra": extra or {},
        "deleted_at": time.time(),
    }
    with _LOCK:
        items = _purge(_load())
        items.append(entry)
        _save(items)
    return _public(entry)


def list_items():
    with _LOCK:
        raw = _load()
        items = _purge(raw)
        if len(items) != len(raw):
            _save(items)
        return [_public(entry) for entry in sorted(items, key=lambda e: e.get("deleted_at", 0), reverse=True)]


def get_item(item_id):
    for entry in list_items():
        if entry.get("id") == item_id:
            return entry
    return None


def remove_item(item_id):
    with _LOCK:
        items = _load()
        target = next((e for e in items if e.get("id") == item_id), None)
        if not target:
            return False
        _delete_image(target)
        _save([e for e in items if e.get("id") != item_id])
        return True


def clear_all():
    with _LOCK:
        items = _load()
        for entry in items:
            _delete_image(entry)
        _save([])
        return len(items)


def image_path(filename):
    """回收站图片的本地绝对路径（做路径穿越保护）。"""
    if not filename:
        return ""
    safe = os.path.basename(filename)
    path = os.path.join(IMAGE_DIR, safe)
    return path if os.path.exists(path) else ""

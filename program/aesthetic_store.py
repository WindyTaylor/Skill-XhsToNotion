"""审美积累本地图库：最多 100 张，存图片文件 + 备注。"""

from __future__ import annotations

import json
import os
import threading
import time
import uuid

PROGRAM_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(PROGRAM_DIR, "data", "aesthetic")
INDEX_FILE = os.path.join(DATA_DIR, "index.json")
IMAGE_DIR = os.path.join(DATA_DIR, "images")
LIMIT = 100

_LOCK = threading.Lock()


class AestheticStoreError(Exception):
    """Raised when the aesthetic library cannot fulfil a request."""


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


def list_items():
    with _LOCK:
        items = _load()
    return sorted(items, key=lambda item: item.get("created_at", 0), reverse=True)


def count():
    with _LOCK:
        return len(_load())


def get_item(item_id):
    for item in list_items():
        if item.get("id") == item_id:
            return item
    return None


def add_item(*, title, source_page_id="", source_url="", image_bytes=b"", ext=".jpg", note=""):
    if not image_bytes:
        raise AestheticStoreError("图片内容为空，无法加入审美积累。")
    if not ext.startswith("."):
        ext = "." + ext
    with _LOCK:
        items = _load()
        for existing in items:
            if source_page_id and existing.get("source_page_id") == source_page_id:
                raise AestheticStoreError("这张图已经在审美积累里了。")
        if len(items) >= LIMIT:
            raise AestheticStoreError(
                f"审美积累已满（{LIMIT} 张），先删掉一些再继续积累吧。"
            )
        _ensure_dirs()
        item_id = uuid.uuid4().hex
        filename = f"{item_id}{ext}"
        with open(os.path.join(IMAGE_DIR, filename), "wb") as fh:
            fh.write(image_bytes)
        item = {
            "id": item_id,
            "title": title or "未命名图片",
            "source_page_id": source_page_id,
            "source_url": source_url,
            "filename": filename,
            "image_url": f"/aesthetic-images/{filename}",
            "note": note or "",
            "created_at": time.time(),
        }
        items.append(item)
        _save(items)
    return item


def add_item_from_file(*, title, source_page_id="", source_url="", source_path="", ext=".jpg", note=""):
    if not source_path or not os.path.exists(source_path):
        raise AestheticStoreError("找不到图片文件。")
    with open(source_path, "rb") as fh:
        raw = fh.read()
    return add_item(
        title=title,
        source_page_id=source_page_id,
        source_url=source_url,
        image_bytes=raw,
        ext=ext,
        note=note,
    )


def remove_item(item_id):
    with _LOCK:
        items = _load()
        target = next((item for item in items if item.get("id") == item_id), None)
        if not target:
            return None
        _save([item for item in items if item.get("id") != item_id])
        return target


def set_note(item_id, note):
    with _LOCK:
        items = _load()
        target = next((item for item in items if item.get("id") == item_id), None)
        if not target:
            return None
        target["note"] = str(note or "")
        _save(items)
        return target


def image_path(filename):
    if not filename:
        return ""
    safe = os.path.basename(filename)
    path = os.path.join(IMAGE_DIR, safe)
    return path if os.path.exists(path) else ""


def delete_file(filename):
    path = image_path(filename)
    if path:
        try:
            os.remove(path)
        except OSError:
            pass

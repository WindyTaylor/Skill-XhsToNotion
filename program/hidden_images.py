"""记录每条笔记里被移除的拆图图片，重新打开拆图时不再出现。

存 `program/data/hidden_images.json`：{ "<note_page_id>": ["<image key>", ...] }
key 由前端给出，优先 asset_id，其次 source_url；仅在本地使用，不影响 Notion。
"""

import json
import os
import threading

PROGRAM_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(PROGRAM_DIR, "data")
INDEX_FILE = os.path.join(DATA_DIR, "hidden_images.json")
_LOCK = threading.Lock()


def _load():
    if not os.path.exists(INDEX_FILE):
        return {}
    try:
        with open(INDEX_FILE, encoding="utf-8") as fh:
            data = json.load(fh)
        return data if isinstance(data, dict) else {}
    except (OSError, ValueError):
        return {}


def _save(data):
    os.makedirs(DATA_DIR, exist_ok=True)
    tmp = INDEX_FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=2)
    os.replace(tmp, INDEX_FILE)


def keys_for(page_id):
    if not page_id:
        return []
    with _LOCK:
        return list(_load().get(page_id) or [])


def hide(page_id, key):
    page_id = (page_id or "").strip()
    key = (key or "").strip()
    if not page_id or not key:
        return False
    with _LOCK:
        data = _load()
        keys = data.get(page_id) or []
        if key not in keys:
            keys.append(key)
        data[page_id] = keys
        _save(data)
    return True


def unhide(page_id, key):
    page_id = (page_id or "").strip()
    key = (key or "").strip()
    if not page_id or not key:
        return False
    with _LOCK:
        data = _load()
        keys = data.get(page_id) or []
        if key not in keys:
            return False
        data[page_id] = [item for item in keys if item != key]
        if not data[page_id]:
            data.pop(page_id, None)
        _save(data)
    return True


def filter_images(page_id, images):
    """过滤掉已隐藏的图片。按 asset_id / source_url 双匹配，key 对不上也算可见。"""
    hidden = set(keys_for(page_id))
    if not hidden:
        return images
    visible = []
    for image in images or []:
        candidates = {
            str(image.get("asset_id") or ""),
            str(image.get("source_url") or ""),
            str(image.get("client_id") or ""),
        }
        if candidates & hidden:
            continue
        visible.append(image)
    return visible

"""视频笔记的本地存储：按笔记 ID 记录已下载的视频文件。"""

from __future__ import annotations

import json
import os
import re
import threading
import time

PROGRAM_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(PROGRAM_DIR, "data", "videos")
INDEX_FILE = os.path.join(DATA_DIR, "index.json")

_LOCK = threading.Lock()


def _ensure():
    os.makedirs(DATA_DIR, exist_ok=True)


def _load():
    if not os.path.exists(INDEX_FILE):
        return []
    try:
        with open(INDEX_FILE, encoding="utf-8") as fh:
            data = json.load(fh)
        return data if isinstance(data, list) else []
    except (OSError, ValueError):
        return []


def _save(entries):
    _ensure()
    tmp = INDEX_FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(entries, fh, ensure_ascii=False, indent=2)
    os.replace(tmp, INDEX_FILE)


def note_key(url: str) -> str:
    text = str(url or "")
    match = re.search(r"/(?:item|note|video|explore)/([0-9a-zA-Z]{16,})", text)
    if match:
        return match.group(1)
    match = re.search(r"[?&](?:noteId|note_id|itemId)=([0-9a-zA-Z]{10,})", text)
    if match:
        return match.group(1)
    return text.strip()


def find_by_url(url: str):
    key = note_key(url)
    if not key:
        return None
    with _LOCK:
        entries = _load()
    for entry in entries:
        if entry.get("note_key") == key and entry.get("filename"):
            path = os.path.join(DATA_DIR, entry["filename"])
            if os.path.exists(path):
                return {
                    **entry,
                    "video_url": f"/videos/{entry['filename']}",
                }
    return None


def register(*, note_url: str, title: str, filename: str, size: int, duration_ms: int = 0):
    key = note_key(note_url)
    entry = {
        "note_key": key,
        "note_url": note_url,
        "title": title,
        "filename": filename,
        "size": int(size),
        "duration_ms": int(duration_ms or 0),
        "created_at": time.time(),
    }
    with _LOCK:
        entries = [item for item in _load() if item.get("note_key") != key]
        entries.append(entry)
        _save(entries)
    return {**entry, "video_url": f"/videos/{filename}"}


def list_entries():
    with _LOCK:
        return [entry for entry in _load() if entry.get("filename")]


def path_for(filename: str) -> str:
    safe = os.path.basename(str(filename or ""))
    if not safe:
        return ""
    path = os.path.join(DATA_DIR, safe)
    return path if os.path.exists(path) else ""

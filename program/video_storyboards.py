"""视频分镜库：把已截帧的分镜脚本存进素材库的「视频」分区。"""

from __future__ import annotations

import json
import os
import re
import time

PROGRAM_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(PROGRAM_DIR, "data", "videos", "storyboards")
INDEX_FILE = os.path.join(DATA_DIR, "index.json")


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


def _save(records):
    _ensure()
    tmp = INDEX_FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(records, fh, ensure_ascii=False, indent=2)
    os.replace(tmp, INDEX_FILE)


def save(*, note_key: str, note_url: str, title: str, shots: list, cover: str = "") -> dict:
    record = {
        "note_key": note_key,
        "note_url": note_url,
        "title": title or "视频分镜",
        "created_at": time.time(),
        "cover": cover or next((shot.get("url", "") for shot in shots), ""),
        "shots": shots,
    }
    with _lock():
        records = [item for item in _load() if item.get("note_key") != note_key]
        records.append(record)
        _save(records)
    return record


def list_all() -> list:
    return sorted(_load(), key=lambda item: item.get("created_at", 0), reverse=True)


def get(note_key: str):
    for record in _load():
        if record.get("note_key") == note_key:
            return record
    return None


def delete(note_key: str) -> bool:
    with _lock():
        records = _load()
        remaining = [item for item in records if item.get("note_key") != note_key]
        if len(remaining) == len(records):
            return False
        _save(remaining)
    return True


_LOCK = None


def _lock():
    global _LOCK
    if _LOCK is None:
        import threading

        _LOCK = threading.Lock()
    return _LOCK

"""从本地视频按时间截帧，供「视频拆分」使用。"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import time

PROGRAM_DIR = os.path.dirname(os.path.abspath(__file__))
FRAMES_DIR = os.path.join(PROGRAM_DIR, "data", "videos", "frames")

FFMPEG = os.getenv("FFMPEG_PATH") or shutil.which("ffmpeg") or "ffmpeg"


def extract(video_path: str, note_key: str, seconds: float) -> dict:
    if not os.path.exists(video_path):
        raise RuntimeError("找不到本地视频文件。")
    seconds = max(0.0, float(seconds or 0))
    folder = os.path.join(FRAMES_DIR, note_key)
    os.makedirs(folder, exist_ok=True)
    filename = f"cap_{int(seconds * 1000):08d}.jpg"
    path = os.path.join(folder, filename)
    result = subprocess.run(
        [
            FFMPEG, "-hide_banner", "-loglevel", "error",
            "-i", video_path, "-ss", f"{seconds:.2f}",
            "-frames:v", "1", "-q:v", "3", "-y", path,
        ],
        capture_output=True,
        timeout=60,
    )
    if not os.path.exists(path) or os.path.getsize(path) == 0:
        raise RuntimeError("截帧失败，换个时间点试试。")
    return {
        "note_key": note_key,
        "seconds": round(seconds, 2),
        "url": f"/video-frames/{note_key}/{filename}",
        "created_at": time.time(),
    }


def path_for(relative: str) -> str:
    relative = str(relative or "").strip().lstrip("/")
    if not relative or ".." in relative:
        return ""
    base = os.path.abspath(FRAMES_DIR)
    candidate = os.path.abspath(os.path.join(base, *relative.split("/")))
    if not candidate.startswith(base + os.sep) or not os.path.isfile(candidate):
        return ""
    return candidate


def _index_path(note_key: str) -> str:
    return os.path.join(FRAMES_DIR, note_key, "index.json")


def _load_index(note_key: str) -> dict:
    path = _index_path(note_key)
    if not os.path.exists(path):
        return {}
    try:
        with open(path, encoding="utf-8") as fh:
            data = json.load(fh)
        return data if isinstance(data, dict) else {}
    except (OSError, ValueError):
        return {}


def _save_index(note_key: str, data: dict):
    path = _index_path(note_key)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=2)
    os.replace(tmp, path)


def register(frame: dict):
    note_key = frame.get("note_key", "")
    filename = os.path.basename(str(frame.get("url", "")).split("/")[-1])
    if not note_key or not filename:
        return
    data = _load_index(note_key)
    data[filename] = {
        "seconds": frame.get("seconds", 0),
        "url": frame.get("url", ""),
        "shot": frame.get("shot") or {},
        "created_at": frame.get("created_at", time.time()),
    }
    _save_index(note_key, data)


def _discover(note_key: str) -> dict:
    data = _load_index(note_key)
    folder = os.path.join(FRAMES_DIR, note_key)
    if not os.path.isdir(folder):
        return data
    changed = False
    for filename in os.listdir(folder):
        match = re.match(r"cap_(\d+)\.jpg$", filename)
        if not match or filename in data:
            continue
        data[filename] = {
            "seconds": int(match.group(1)) / 1000,
            "url": f"/video-frames/{note_key}/{filename}",
            "shot": {},
            "created_at": os.path.getmtime(os.path.join(folder, filename)),
        }
        changed = True
    if changed:
        _save_index(note_key, data)
    return data


def list_frames(note_key: str) -> list:
    data = _discover(note_key)
    frames = []
    for filename, item in data.items():
        path = path_for(f"{note_key}/{filename}")
        if not path:
            continue
        frames.append(
            {
                "note_key": note_key,
                "url": item.get("url") or f"/video-frames/{note_key}/{filename}",
                "seconds": item.get("seconds", 0),
                "shot": item.get("shot") or {},
                "created_at": item.get("created_at", 0),
            }
        )
    return sorted(frames, key=lambda frame: frame.get("created_at", 0), reverse=True)


def update_shot(note_key: str, url: str, shot: dict):
    filename = os.path.basename(str(url).split("/")[-1])
    data = _load_index(note_key)
    if filename not in data:
        data[filename] = {"seconds": 0, "url": url, "shot": {}, "created_at": time.time()}
    data[filename]["shot"] = shot or {}
    _save_index(note_key, data)


def remove(note_key: str, url: str):
    filename = os.path.basename(str(url).split("/")[-1])
    data = _load_index(note_key)
    if filename in data:
        data.pop(filename, None)
        _save_index(note_key, data)
    path = path_for(f"{note_key}/{filename}")
    if path:
        try:
            os.remove(path)
        except OSError:
            pass

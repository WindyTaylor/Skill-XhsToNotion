"""下载小红书视频笔记的原视频。

用法：
    python download_xhs_video.py "<笔记链接>" [输出目录]

默认输出到项目的 downloads/video。链接里带 xsec_token 时请整段粘贴。
"""

from __future__ import annotations

import json
import os
import re
import sys

import requests

DEFAULT_OUT_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "downloads", "video"
)
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "zh-CN,zh;q=0.9",
    "Referer": "https://www.xiaohongshu.com/",
}


def extract_note(html: str) -> dict:
    match = re.search(r"window\.__INITIAL_STATE__\s*=\s*(\{.*?\})\s*</script>", html, re.S)
    if not match:
        raise RuntimeError("页面里没有 __INITIAL_STATE__，可能需要登录或链接失效。")
    data = json.loads(match.group(1).replace("undefined", "null"))
    detail = (data.get("note", {}).get("noteDetailMap") or {})
    note = next(iter(detail.values()), {}).get("note", {}) or {}
    if not note:
        raise RuntimeError("没解析到笔记数据，链接可能过期。")
    return note


def pick_stream(note: dict) -> dict:
    video = note.get("video") or {}
    media = (video.get("media") or {}).get("stream") or {}
    candidates = []
    for codec in ("h264", "h265", "av1"):
        candidates.extend(media.get(codec) or [])
    if not candidates:
        raise RuntimeError("这条笔记没有可下载的视频流。")
    return max(candidates, key=lambda item: item.get("size") or 0)


def safe_name(text: str) -> str:
    cleaned = re.sub(r'[\\/:*?"<>|]', "_", (text or "xhs_video").strip())
    return cleaned[:60] or "xhs_video"


def download(note_url: str, out_dir: str = DEFAULT_OUT_DIR) -> str:
    session = requests.Session()
    page = session.get(note_url, headers=HEADERS, timeout=30, verify=False)
    page.raise_for_status()
    page.encoding = "utf-8"
    note = extract_note(page.text)
    stream = pick_stream(note)
    video_url = (stream.get("masterUrl") or "").replace("http://", "https://")
    if not video_url:
        raise RuntimeError("没有拿到视频地址。")

    os.makedirs(out_dir, exist_ok=True)
    path = os.path.join(out_dir, f"{safe_name(note.get('title'))}.mp4")
    headers = {**HEADERS, "Accept": "*/*"}
    response = session.get(video_url, headers=headers, timeout=180, verify=False, stream=True)
    response.raise_for_status()
    size = 0
    with open(path, "wb") as handle:
        for chunk in response.iter_content(1024 * 256):
            if chunk:
                handle.write(chunk)
                size += len(chunk)
    if size < 1024:
        raise RuntimeError("下载到的文件太小，可能失败了。")
    return path


def main() -> int:
    if len(sys.argv) < 2:
        print(__doc__)
        return 1
    note_url = sys.argv[1].strip()
    out_dir = sys.argv[2] if len(sys.argv) > 2 else DEFAULT_OUT_DIR
    try:
        path = download(note_url, out_dir)
    except Exception as exc:  # noqa: BLE001
        print(f"下载失败：{exc}")
        return 1
    size = os.path.getsize(path)
    print(f"已保存：{path}")
    print(f"大小：{size / 1024 / 1024:.2f} MB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())


def download_for_note(note_url: str, title_hint: str = "") -> dict:
    """下载视频并登记到本地视频库（收藏平台用）。"""
    import video_store

    session = requests.Session()
    page = session.get(note_url, headers=HEADERS, timeout=30, verify=False)
    page.raise_for_status()
    page.encoding = "utf-8"
    note = extract_note(page.text)
    stream = pick_stream(note)
    video_url = (stream.get("masterUrl") or "").replace("http://", "https://")
    if not video_url:
        raise RuntimeError("没有拿到视频地址。")

    title = (note.get("title") or title_hint or "视频笔记").strip()
    note_id = video_store.note_key(note_url) or str(int(time.time()))
    filename = f"{note_id}.mp4"
    os.makedirs(video_store.DATA_DIR, exist_ok=True)
    path = os.path.join(video_store.DATA_DIR, filename)
    headers = {**HEADERS, "Accept": "*/*"}
    response = session.get(video_url, headers=headers, timeout=300, verify=False, stream=True)
    response.raise_for_status()
    size = 0
    with open(path, "wb") as handle:
        for chunk in response.iter_content(1024 * 256):
            if chunk:
                handle.write(chunk)
                size += len(chunk)
    if size < 1024:
        raise RuntimeError("下载到的视频太小，可能失败了。")
    return video_store.register(
        note_url=note_url,
        title=title,
        filename=filename,
        size=size,
        duration_ms=int(stream.get("duration") or 0),
    )
#!/usr/bin/env python3
"""Local web server for the Xiaohongshu Notion note management console."""

import argparse
import base64
import hmac
import io
import json
import mimetypes
import re
import os
import sys
import zipfile
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, quote, urlparse

import requests

import download_xhs_video
from cover_assets import CoverAssetStore, as_bool
from notion_manager import NotionAPIError, NotionConfigError, NotionManagerError, NotionNoteManager
import aesthetic_store
import video_store
import video_frames
import video_storyboards
import hidden_images
import trash_store


HOST = "127.0.0.1"
PORT = 8765
PROGRAM_DIR = Path(__file__).parent
WEB_DIR = PROGRAM_DIR / "web"
CONFIG_FILE = PROGRAM_DIR / "config.json"
AUTH_REALM = "xhs-notion-console"
AUTH_EXEMPT_PATHS = {
    "/api/health",
    "/icon.svg",
    "/manifest.webmanifest",
}


mimetypes.add_type("application/manifest+json", ".webmanifest")


def load_server_config():
    if not CONFIG_FILE.exists():
        return {}
    try:
        with open(CONFIG_FILE, "r", encoding="utf-8-sig") as f:
            data = json.load(f)
    except (OSError, json.JSONDecodeError):
        return {}
    return data if isinstance(data, dict) else {}


def apply_runtime_config():
    """把 config.json 里可选的运行期配置注入环境变量（如小红书 Cookie）。"""
    file_config = load_server_config()
    for key in ("XHS_COOKIE",):
        value = os.getenv(key) or file_config.get(key) or ""
        if str(value).strip():
            os.environ[key] = str(value).strip()


def load_auth_config():
    file_config = load_server_config()
    username = (
        os.getenv("ADMIN_USERNAME")
        or file_config.get("ADMIN_USERNAME")
        or "admin"
    )
    password = os.getenv("ADMIN_PASSWORD") or file_config.get("ADMIN_PASSWORD") or ""
    allow_public_without_auth = as_bool(
        os.getenv("ALLOW_PUBLIC_WITHOUT_AUTH")
        or file_config.get("ALLOW_PUBLIC_WITHOUT_AUTH"),
        default=False,
    )
    return {
        "enabled": bool(str(password).strip()),
        "username": str(username or "admin"),
        "password": str(password),
        "allow_public_without_auth": allow_public_without_auth,
    }


def parse_query(path):
    parsed = urlparse(path)
    query = {
        key: values[-1]
        for key, values in parse_qs(parsed.query, keep_blank_values=True).items()
    }
    return parsed.path, query


class ManagementConsoleHandler(BaseHTTPRequestHandler):
    server_version = "XhsNotionManager/0.1"

    def log_message(self, fmt, *args):
        sys.stdout.write("%s - %s\n" % (self.address_string(), fmt % args))

    @property
    def manager(self):
        return self.server.manager

    @property
    def auth_config(self):
        return self.server.auth_config

    def do_GET(self):
        path, query = parse_query(self.path)
        if not self.is_authorized(path):
            self.request_auth()
            return
        if path == "/api/health":
            self.write_json({"ok": True, "service": "xhs-notion-management-console"})
            return
        if path == "/api/xhs/session":
            self.write_json(
                {
                    "ok": True,
                    "logged_in": bool(str(os.getenv("XHS_COOKIE") or "").strip()),
                }
            )
            return
        if path == "/api/albums":
            self.handle_api(lambda: {"albums": self.manager.list_albums()})
            return
        if path == "/api/album-descriptions":
            self.handle_api(self.manager.list_album_descriptions)
            return
        if path == "/api/notes":
            self.handle_api(lambda: self.manager.query_notes(query))
            return
        if path == "/api/notes/images":
            refresh = as_bool(query.get("refresh"), default=False)
            page_id = query.get("page_id", "")

            def load_images():
                result = self.manager.list_note_images(page_id, refresh=refresh)
                result["images"] = hidden_images.filter_images(page_id, result.get("images") or [])
                return result

            self.handle_api(load_images)
            return
        if path == "/api/materials/photo":
            self.handle_api(lambda: self.manager.query_photo_materials(query))
            return
        if path == "/api/materials/for-note":
            self.handle_api(
                lambda: self.manager.list_materials_for_note(query.get("page_id", ""))
            )
            return
        if path == "/api/materials/detail":
            page_id = query.get("page_id", "")
            self.handle_api(
                lambda: {
                    "ok": True,
                    "material": self.manager.page_to_photo_material(
                        self.manager.get_page(page_id)
                    ),
                }
            )
            return
        if path == "/api/video-storyboards":
            self.write_json({"ok": True, "storyboards": video_storyboards.list_all()})
            return
        if path == "/api/videos/frames":
            note_url = query.get("note_url", "")
            entry = video_store.find_by_url(note_url)
            if not entry:
                self.write_json({"ok": False, "error": "这条笔记还没有本地视频。"}, status=HTTPStatus.NOT_FOUND)
                return
            self.write_json({"ok": True, "frames": video_frames.list_frames(entry["note_key"])})
            return
        if path == "/api/notes/video":
            url = query.get("url", "")
            self.write_json({"ok": True, "video": video_store.find_by_url(url)})
            return
        if path == "/api/aesthetic":
            items = aesthetic_store.list_items()
            self.write_json(
                {
                    "ok": True,
                    "items": items,
                    "count": len(items),
                    "limit": aesthetic_store.LIMIT,
                }
            )
            return
        if path == "/api/trash":
            self.handle_api(
                lambda: {"items": trash_store.list_items(), "ttl_days": trash_store.TTL_DAYS}
            )
            return
        if path.startswith("/trash-images/"):
            self.serve_trash_image(path)
            return
        if path == "/api/debug/cover":
            try:
                limit = int(query.get("limit", "3"))
            except ValueError:
                limit = 3
            self.handle_api(lambda: {"pages": self.manager.debug_first_page_cover(limit=limit)})
            return
        if path.startswith("/covers/"):
            self.serve_cover(path)
            return
        if path.startswith("/aesthetic-images/"):
            self.serve_aesthetic_image(path)
            return
        if path.startswith("/videos/"):
            self.serve_video(path)
            return
        if path.startswith("/video-frames/"):
            self.serve_video_frame(path)
            return

        self.serve_static(path)

    def do_POST(self):
        path, _ = parse_query(self.path)
        if not self.is_authorized(path):
            self.request_auth()
            return
        if path == "/api/albums":
            body = self.read_json_body()
            action = body.get("action", "")
            if action == "create":
                self.handle_api(
                    lambda: self.manager.create_album(
                        body.get("album_name", ""),
                        body.get("domain", ""),
                    )
                )
            elif action == "rename":
                self.handle_api(
                    lambda: self.manager.rename_album(
                        body.get("album_name", ""),
                        body.get("new_name", ""),
                    )
                )
            else:
                self.write_json(
                    {"ok": False, "error": "不支持的专辑操作。"},
                    status=HTTPStatus.BAD_REQUEST,
                )
            return
        if path == "/api/albums/order":
            body = self.read_json_body()
            self.handle_api(
                lambda: self.manager.update_album_order(
                    body.get("album_ids") or body.get("album_names", [])
                )
            )
            return
        if path == "/api/notes/batch":
            body = self.read_json_body()
            self.handle_api(
                lambda: self.manager.run_batch_action(
                    body.get("action", ""),
                    body,
                )
            )
            return
        if path == "/api/album-descriptions":
            body = self.read_json_body()
            self.handle_api(
                lambda: self.manager.update_album_description(
                    body.get("album_name", ""),
                    body.get("description", ""),
                )
            )
            return
        if path == "/api/notes/add-to-album":
            self.handle_api(lambda: self.manager.add_pages_to_album(**self.read_json_body()))
            return
        if path == "/api/notes/title":
            body = self.read_json_body()
            self.handle_api(
                lambda: self.manager.update_note_title(body.get("page_id", ""), body.get("title", ""))
            )
            return
        if path == "/api/notes/tags":
            body = self.read_json_body()
            self.handle_api(
                lambda: self.manager.update_note_tags(
                    body.get("page_id", ""), body.get("action", ""), body.get("tag", "")
                )
            )
            return
        if path == "/api/notes/delete":
            self.handle_api(lambda: self.manager.archive_note(self.read_json_body().get("page_id", "")))
            return
        if path == "/api/covers/cache":
            body = self.read_json_body()
            self.handle_api(
                lambda: self.manager.cache_cover_asset(
                    body.get("source_url", ""),
                    page_id=body.get("page_id", ""),
                    upload_to_notion=as_bool(body.get("upload_to_notion"), default=False),
                )
            )
            return
        if path == "/api/materials/photo":
            self.handle_api(lambda: self.manager.create_photo_materials(self.read_json_body()))
            return
        if path == "/api/notes/cover":
            body = self.read_json_body()
            self.handle_api(
                lambda: {
                    "ok": True,
                    "page_id": body.get("page_id", ""),
                    "cover": self.manager.refresh_cover_local(body.get("page_id", "")),
                }
            )
            return
        if path == "/api/materials/photo/update":
            body = self.read_json_body()
            self.handle_api(lambda: self.manager.update_photo_material_tag(
                page_id=body.get("page_id", ""),
                tag_group=body.get("tag_group", ""),
                tag_value=body.get("tag_value", ""),
                action=body.get("action", "remove"),  # remove | add
            ))
            return
        if path == "/api/materials/delete":
            body = self.read_json_body()
            self.handle_api(lambda: self.manager.archive_material(body.get("page_id", "")))
            return
        if path == "/api/materials/delete-batch":
            body = self.read_json_body()
            self.handle_api(lambda: self.manager.archive_materials_bulk(body.get("page_ids") or []))
            return
        if path == "/api/notes/video/fetch":
            body = self.read_json_body()
            url = str(body.get("url") or "").strip()
            if not url:
                self.write_json({"ok": False, "error": "缺少笔记链接。"}, status=HTTPStatus.BAD_REQUEST)
                return
            try:
                entry = download_xhs_video.download_for_note(url)
                self.write_json({"ok": True, "video": entry, "message": f"视频已保存（{entry['size']/1024/1024:.1f} MB）。"})
            except Exception as exc:
                self.write_json({"ok": False, "error": f"视频下载失败：{exc}"}, status=HTTPStatus.BAD_GATEWAY)
            return
        if path == "/api/videos/storyboard/save":
            body = self.read_json_body()
            entry = video_store.find_by_url(str(body.get("note_url") or ""))
            if not entry:
                self.write_json({"ok": False, "error": "这条笔记还没有本地视频。"}, status=HTTPStatus.NOT_FOUND)
                return
            frames = video_frames.list_frames(entry["note_key"])
            shots = []
            for frame in frames:
                shot = frame.get("shot") or {}
                if not shot.get("index"):
                    continue
                shots.append(
                    {
                        "seconds": frame.get("seconds", 0),
                        "url": frame.get("url", ""),
                        "shot": shot,
                    }
                )
            if not shots:
                self.write_json(
                    {"ok": False, "error": "还没有设置镜头序号，先给截帧点「分镜」设置序号。"},
                    status=HTTPStatus.BAD_REQUEST,
                )
                return
            shots.sort(key=lambda item: int(item["shot"].get("index") or 0))
            cover = ""
            page_id = str(body.get("page_id") or "").strip()
            if page_id:
                try:
                    note = self.manager.page_to_note(self.manager.get_page(page_id))
                    cover = (note.get("cover_local") or note.get("cover") or "").split("?")[0]
                except Exception:  # noqa: BLE001
                    cover = ""
            record = video_storyboards.save(
                note_key=entry["note_key"],
                note_url=entry.get("note_url", ""),
                title=entry.get("title", ""),
                shots=shots,
                cover=cover,
            )
            self.write_json({"ok": True, "storyboard": record, "message": f"分镜已保存到素材库·视频（{len(shots)} 个镜头）。"})
            return
        if path == "/api/video-storyboards/delete":
            body = self.read_json_body()
            note_key = str(body.get("note_key") or "").strip()
            removed = video_storyboards.delete(note_key)
            self.write_json({"ok": removed, "message": "已删除。" if removed else "没有找到这条分镜。"})
            return
        if path == "/api/videos/frame/shot":
            body = self.read_json_body()
            entry = video_store.find_by_url(str(body.get("note_url") or ""))
            if not entry:
                self.write_json({"ok": False, "error": "这条笔记还没有本地视频。"}, status=HTTPStatus.NOT_FOUND)
                return
            video_frames.update_shot(entry["note_key"], str(body.get("url") or ""), body.get("shot") or {})
            self.write_json({"ok": True, "message": "分镜信息已保存。"})
            return
        if path == "/api/videos/frame/delete":
            body = self.read_json_body()
            entry = video_store.find_by_url(str(body.get("note_url") or ""))
            if not entry:
                self.write_json({"ok": False, "error": "这条笔记还没有本地视频。"}, status=HTTPStatus.NOT_FOUND)
                return
            video_frames.remove(entry["note_key"], str(body.get("url") or ""))
            self.write_json({"ok": True, "message": "截帧已删除。"})
            return
        if path == "/api/videos/frame":
            body = self.read_json_body()
            note_url = str(body.get("note_url") or "").strip()
            entry = video_store.find_by_url(note_url)
            if not entry:
                self.write_json({"ok": False, "error": "这条笔记还没有本地视频。"}, status=HTTPStatus.NOT_FOUND)
                return
            try:
                frame = video_frames.extract(
                    video_store.path_for(entry["filename"]),
                    entry["note_key"],
                    float(body.get("seconds") or 0),
                )
                video_frames.register(frame)
            except Exception as exc:  # noqa: BLE001
                self.write_json({"ok": False, "error": f"截帧失败：{exc}"}, status=HTTPStatus.BAD_REQUEST)
                return
            self.write_json({"ok": True, "frame": frame})
            return
        if path == "/api/aesthetic/add":
            body = self.read_json_body()
            try:
                self.write_json(
                    self.add_aesthetic_item(
                        body.get("page_id", ""), body.get("material_id", "")
                    )
                )
            except aesthetic_store.AestheticStoreError as exc:
                self.write_json(
                    {"ok": False, "error": str(exc), "full": "已满" in str(exc)},
                    status=HTTPStatus.CONFLICT,
                )
            except NotionManagerError as exc:
                self.write_json({"ok": False, "error": str(exc)}, status=HTTPStatus.BAD_REQUEST)
            return
        if path == "/api/aesthetic/note":
            body = self.read_json_body()
            self.handle_api(
                lambda: self.update_aesthetic_note(body.get("id", ""), body.get("note", ""))
            )
            return
        if path == "/api/aesthetic/delete":
            body = self.read_json_body()
            self.handle_api(lambda: self.delete_aesthetic_item(body.get("id", "")))
            return
        if path == "/api/trash/restore":
            body = self.read_json_body()
            self.handle_api(lambda: self.restore_trash_item(body.get("id", "")))
            return
        if path == "/api/trash/delete":
            body = self.read_json_body()
            self.handle_api(lambda: self.delete_trash_item(body.get("id", "")))
            return
        if path == "/api/trash/empty":
            self.handle_api(lambda: {"ok": True, "removed": trash_store.clear_all()})
            return
        if path == "/api/trash/picker":
            body = self.read_json_body()
            self.handle_api(lambda: self.record_picker_trash(body))
            return
        if path == "/api/notes/images/hide":
            body = self.read_json_body()
            self.handle_api(
                lambda: {"ok": hidden_images.hide(body.get("page_id", ""), body.get("key", ""))}
            )
            return
        if path == "/api/notes/images/unhide":
            body = self.read_json_body()
            self.handle_api(
                lambda: {"ok": hidden_images.unhide(body.get("page_id", ""), body.get("key", ""))}
            )
            return
        if path == "/api/notes/images/download":
            self.handle_images_download()
            return
        self.write_json({"ok": False, "error": "接口不存在。"}, status=HTTPStatus.NOT_FOUND)

    # ---------------------------------------------------------------- 审美积累
    def aesthetic_cover_path(self, url):
        text = str(url or "").strip()
        if not text.startswith("/covers/"):
            return ""
        filename = text.split("/covers/", 1)[1].split("?", 1)[0]
        path = PROGRAM_DIR / "data" / "covers" / os.path.basename(filename)
        return str(path) if path.exists() else ""

    def add_aesthetic_item(self, page_id="", material_id=""):
        material_id = str(material_id or "").strip()
        if material_id:
            return self.add_aesthetic_material(material_id)
        page_id = str(page_id or "").strip()
        if not page_id:
            raise NotionManagerError("缺少笔记 ID。")
        note = self.manager.page_to_note(self.manager.get_page(page_id))
        title = note.get("title") or "审美积累"
        local_path = self.aesthetic_cover_path(note.get("cover_local"))
        if local_path:
            ext = os.path.splitext(local_path)[1] or ".jpg"
            item = aesthetic_store.add_item_from_file(
                title=title,
                source_page_id=page_id,
                source_url=note.get("url", ""),
                source_path=local_path,
                ext=ext,
            )
        else:
            remote = (
                note.get("cover_notion")
                or note.get("cover")
                or note.get("cover_source")
                or ""
            )
            if not remote:
                raise NotionManagerError("这篇笔记还没有封面图，无法积累。")
            response = requests.get(
                remote,
                headers={"User-Agent": "Mozilla/5.0", "Referer": "https://www.xiaohongshu.com/"},
                timeout=40,
                verify=False,
            )
            response.raise_for_status()
            content_type = (response.headers.get("Content-Type") or "").lower()
            ext = ".png" if "png" in content_type else ".webp" if "webp" in content_type else ".jpg"
            item = aesthetic_store.add_item(
                title=title,
                source_page_id=page_id,
                source_url=note.get("url", ""),
                image_bytes=response.content,
                ext=ext,
            )
        count = aesthetic_store.count()
        return {
            "ok": True,
            "item": item,
            "count": count,
            "limit": aesthetic_store.LIMIT,
            "message": f"已加入审美积累（{count}/{aesthetic_store.LIMIT}）。",
        }

    def add_aesthetic_material(self, material_id):
        page = self.manager.get_page(material_id)
        props = page.get("properties", {})
        material = self.manager.page_to_photo_material(page)
        title = material.get("title") or "审美积累"
        thumb = material.get("thumb_url") or ""
        local_path = self.aesthetic_cover_path(thumb) if thumb.startswith("/covers/") else ""
        if not local_path:
            image_link = material.get("image_link") or ""
            for note_id in material.get("source_note_ids") or []:
                if not note_id:
                    continue
                for asset in self.manager.cover_store.get_assets_for_page(note_id) or []:
                    if image_link and image_link in (asset.get("source_urls") or []):
                        candidate = self.manager.cover_store.local_url(asset)
                        local_path = self.aesthetic_cover_path(candidate)
                        if local_path:
                            break
                if local_path:
                    break
        if local_path:
            ext = os.path.splitext(local_path)[1] or ".jpg"
            item = aesthetic_store.add_item_from_file(
                title=title,
                source_page_id=material_id,
                source_url=material.get("source_url", "") or material.get("image_link", ""),
                source_path=local_path,
                ext=ext,
            )
        else:
            remote = material.get("image_url") or material.get("image_link") or ""
            if not remote:
                raise NotionManagerError("这张素材没有图片，无法积累。")
            response = requests.get(
                remote,
                headers={"User-Agent": "Mozilla/5.0", "Referer": "https://www.xiaohongshu.com/"},
                timeout=45,
                verify=False,
            )
            response.raise_for_status()
            content_type = (response.headers.get("Content-Type") or "").lower()
            ext = ".png" if "png" in content_type else ".webp" if "webp" in content_type else ".jpg"
            item = aesthetic_store.add_item(
                title=title,
                source_page_id=material_id,
                source_url=material.get("source_url", "") or material.get("image_link", ""),
                image_bytes=response.content,
                ext=ext,
            )
        count = aesthetic_store.count()
        return {
            "ok": True,
            "item": item,
            "count": count,
            "limit": aesthetic_store.LIMIT,
            "message": f"已加入审美积累（{count}/{aesthetic_store.LIMIT}）。",
        }

    def update_aesthetic_note(self, item_id, note):
        item = aesthetic_store.set_note(item_id, note)
        if not item:
            raise NotionManagerError("这张图不在审美积累里。")
        return {"ok": True, "item": item, "message": "备注已保存。"}

    def delete_aesthetic_item(self, item_id):
        item = aesthetic_store.get_item(item_id)
        if not item:
            raise NotionManagerError("这张图不在审美积累里。")
        filename = item.get("filename", "")
        path = aesthetic_store.image_path(filename)
        raw = b""
        if path:
            raw = Path(path).read_bytes()
        ext = os.path.splitext(filename)[1] or ".jpg"
        extra = {
            "source_page_id": item.get("source_page_id", ""),
            "source_url": item.get("source_url", ""),
            "note": item.get("note", ""),
        }
        if raw:
            trash_store.add_entry(
                "aesthetic",
                item.get("title", "审美积累"),
                subtitle="审美积累",
                image_bytes=raw,
                image_ext=ext,
                extra=extra,
            )
        aesthetic_store.remove_item(item_id)
        aesthetic_store.delete_file(filename)
        return {
            "ok": True,
            "count": aesthetic_store.count(),
            "message": f"已把《{item.get('title', '')}》移入回收站。",
        }

    def serve_video_frame(self, path):
        relative = path.removeprefix("/video-frames/")
        file_path = video_frames.path_for(relative)
        if not file_path:
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        try:
            body = Path(file_path).read_bytes()
        except OSError:
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", "image/jpeg")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def serve_video(self, path):
        filename = path.removeprefix("/videos/")
        file_path = video_store.path_for(filename)
        if not file_path:
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        size = os.path.getsize(file_path)
        range_header = self.headers.get("Range") or ""
        start, end = 0, size - 1
        status = HTTPStatus.OK
        match = re.match(r"bytes=(\d*)-(\d*)", range_header)
        if match:
            start_text, end_text = match.groups()
            if start_text:
                start = int(start_text)
            if end_text:
                end = min(int(end_text), size - 1)
            if start >= size:
                self.send_response(HTTPStatus.REQUESTED_RANGE_NOT_SATISFIABLE)
                self.send_header("Content-Range", f"bytes */{size}")
                self.end_headers()
                return
            status = HTTPStatus.PARTIAL_CONTENT
        length = max(0, end - start + 1)
        self.send_response(status)
        self.send_header("Content-Type", "video/mp4")
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(length))
        self.send_header("Cache-Control", "no-store")
        if status == HTTPStatus.PARTIAL_CONTENT:
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.end_headers()
        try:
            with open(file_path, "rb") as fh:
                fh.seek(start)
                remaining = length
                while remaining > 0:
                    chunk = fh.read(min(262144, remaining))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    remaining -= len(chunk)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def serve_aesthetic_image(self, path):
        filename = path.removeprefix("/aesthetic-images/")
        file_path = aesthetic_store.image_path(filename)
        if not file_path:
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        content_type = mimetypes.guess_type(file_path)[0] or "image/jpeg"
        try:
            body = Path(file_path).read_bytes()
        except OSError:
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", content_type)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    # ------------------------------------------------- 原图下载（按需实时抓取）
    IMAGE_EXTENSIONS = {
        "image/jpeg": ".jpg",
        "image/jpg": ".jpg",
        "image/png": ".png",
        "image/webp": ".webp",
        "image/gif": ".gif",
        "image/heic": ".heic",
        "image/avif": ".avif",
        "image/bmp": ".bmp",
    }

    def fetch_remote_image(self, url):
        """按需从原地址实时抓取图片，不读本地缓存。"""
        headers = {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
            "Referer": "https://www.xiaohongshu.com/",
            "Cache-Control": "no-cache",
            "Pragma": "no-cache",
        }
        cookie = str(os.getenv("XHS_COOKIE") or "").strip()
        if cookie and "xhscdn.com" in url:
            headers["Cookie"] = cookie
        response = requests.get(url, headers=headers, timeout=45, stream=True, verify=False)
        response.raise_for_status()
        content_type = (response.headers.get("Content-Type") or "").split(";")[0].strip().lower()
        chunks = []
        total = 0
        for chunk in response.iter_content(64 * 1024):
            if not chunk:
                continue
            total += len(chunk)
            if total > 48 * 1024 * 1024:
                raise NotionManagerError("图片超过 48MB，已跳过。")
            chunks.append(chunk)
        return b"".join(chunks), content_type

    def image_extension(self, url, content_type):
        if content_type in self.IMAGE_EXTENSIONS:
            return self.IMAGE_EXTENSIONS[content_type]
        suffix = os.path.splitext(urlparse(url).path)[1].lower()
        if suffix in {".jpg", ".jpeg", ".png", ".webp", ".gif", ".heic", ".avif", ".bmp"}:
            return ".jpg" if suffix == ".jpeg" else suffix
        return ".jpg"

    def resolve_download_targets(self, page_id, requested):
        """把前端勾选的项目解析成 [(顺序, 原图地址, 源索引)]。"""
        items = [item for item in requested if isinstance(item, dict)]
        targets = []
        for order, item in enumerate(items, 1):
            url = str(item.get("url") or "").strip()
            if url.startswith(("http://", "https://")):
                targets.append((order, url, item.get("index") or order))
        if targets:
            return targets

        keys = [str(key) for key in (item.get("key") or "" for item in items) if key.strip()]
        if not keys:
            return []
        images = self.manager.list_note_images(page_id, refresh=False).get("images") or []
        wanted = set(keys)
        for image in images:
            markers = {
                str(image.get("asset_id") or ""),
                str(image.get("source_url") or ""),
                str(image.get("index") or ""),
            }
            if not (markers & wanted):
                continue
            url = str(image.get("source_url") or "").strip()
            if url:
                targets.append((len(targets) + 1, url, image.get("index") or len(targets) + 1))
        return targets

    def refresh_xhs_download_targets(self, page_id, targets):
        """小红书图片链接带时效，下载前重新提取一次新鲜地址。"""
        try:
            page = self.manager.get_page(page_id)
            note = self.manager.page_to_note(page)
            note_url = str(note.get("url") or "")
            if not self.manager.is_xiaohongshu_url(note_url):
                return targets
            from local_extractor import XiaohongshuExtractor

            self.manager.wait_for_xhs_request(self.manager.xhs_fetch_min_interval)
            fresh = XiaohongshuExtractor().extract_from_url(note_url).get("image_urls") or []
            if not fresh:
                return targets
            by_index = {str(index): url for index, url in enumerate(fresh, 1)}
            refreshed = []
            for order, url, source_index in targets:
                refreshed.append((order, by_index.get(str(source_index)) or url, source_index))
            return refreshed
        except Exception as exc:  # noqa: BLE001
            print(f"[WARN] 刷新小红书图片链接失败，改用快照地址: {exc}")
            return targets

    def handle_images_download(self):
        body = self.read_json_body()
        page_id = str(body.get("page_id") or "").strip()
        requested = body.get("items")
        if not requested:
            requested = [{"key": key} for key in (body.get("keys") or [])]
        if not page_id:
            self.write_json({"ok": False, "error": "缺少笔记 ID。"}, status=HTTPStatus.BAD_REQUEST)
            return
        if not requested:
            self.write_json({"ok": False, "error": "请先勾选要下载的图片。"}, status=HTTPStatus.BAD_REQUEST)
            return
        try:
            targets = self.resolve_download_targets(page_id, requested)
        except NotionManagerError as exc:
            self.write_json({"ok": False, "error": str(exc)}, status=HTTPStatus.BAD_REQUEST)
            return
        targets = self.refresh_xhs_download_targets(page_id, targets)
        if not targets:
            self.write_json(
                {"ok": False, "error": "没有匹配到要下载的图片，请刷新列表后重试。"},
                status=HTTPStatus.BAD_REQUEST,
            )
            return

        buffer = io.BytesIO()
        failed = []
        saved = 0
        with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
            for order, url, source_index in targets:
                try:
                    content, content_type = self.fetch_remote_image(url)
                except Exception as exc:  # noqa: BLE001
                    failed.append(f"第{order}张：{exc}")
                    continue
                if not content:
                    failed.append(f"第{order}张：下载内容为空")
                    continue
                extension = self.image_extension(url, content_type)
                archive.writestr(f"{order:02d}-p{source_index}{extension}", content)
                saved += 1

        if not saved:
            self.write_json(
                {"ok": False, "error": "原图下载失败：" + "；".join(failed[:3])},
                status=HTTPStatus.BAD_GATEWAY,
            )
            return

        payload = buffer.getvalue()
        zip_name = f"xhs-images-{page_id[:8]}.zip"
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", "application/zip")
        self.send_header(
            "Content-Disposition",
            f"attachment; filename=\"{zip_name}\"; filename*=UTF-8''{quote(zip_name)}",
        )
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Downloaded-Count", str(saved))
        self.send_header("X-Failed-Count", str(len(failed)))
        self.end_headers()
        self.wfile.write(payload)

    # ---------------------------------------------------------------- trash
    def restore_trash_item(self, item_id):
        item = trash_store.get_item(item_id)
        if not item:
            raise NotionManagerError("回收站条目不存在或已过期。")
        kind = item.get("kind")
        if kind == "aesthetic":
            image_file = item.get("image_file", "")
            path = trash_store.image_path(image_file)
            if not path:
                raise NotionManagerError("回收站里的图片文件已丢失，无法恢复。")
            extra = item.get("extra") or {}
            ext = os.path.splitext(image_file)[1] or ".jpg"
            added = aesthetic_store.add_item_from_file(
                title=item.get("title", "审美积累"),
                source_page_id=extra.get("source_page_id", ""),
                source_url=extra.get("source_url", ""),
                source_path=path,
                ext=ext,
                note=extra.get("note", ""),
            )
            trash_store.remove_item(item_id)
            return {
                "ok": True,
                "kind": "aesthetic",
                "title": added.get("title", ""),
                "message": f"已恢复到审美积累《{added.get('title', '')}》。",
            }
        if kind == "tag":
            tag = (item.get("extra") or {}).get("tag") or item.get("title", "")
            self.manager.update_note_tags(item.get("page_id", ""), "add", tag)
            trash_store.remove_item(item_id)
            return {"ok": True, "kind": "tag", "title": tag,
                    "message": f"已恢复标签：{tag}"}
        if kind in {"note", "material"}:
            self.manager.restore_page(item.get("page_id", ""))
            trash_store.remove_item(item_id)
            return {"ok": True, "kind": kind, "title": item.get("title", ""),
                    "message": f"已恢复《{item.get('title', '')}》。"}
        # 拆图临时图片：数据交回前端塞进拆图列表
        trash_store.remove_item(item_id)
        return {"ok": True, "kind": "picker_image", "item": item,
                "message": "已恢复到拆图列表。"}

    def delete_trash_item(self, item_id):
        removed = trash_store.remove_item(item_id)
        if not removed:
            raise NotionManagerError("回收站条目不存在或已过期。")
        return {"ok": True, "message": "已从回收站彻底移除。"}

    def record_picker_trash(self, body):
        entry = trash_store.add_entry(
            "picker_image",
            body.get("title") or "拆图图片",
            note_page_id=body.get("note_page_id", ""),
            subtitle="拆图临时图片",
            image_url=body.get("source_url", ""),
            source_url=body.get("source_url", ""),
            image_index=body.get("index"),
            extra={"key": body.get("key", "")},
        )
        return {"ok": True, "item": entry}

    def serve_trash_image(self, path):
        filename = path.removeprefix("/trash-images/")
        file_path = trash_store.image_path(filename)
        if not file_path:
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        content_type = mimetypes.guess_type(file_path)[0] or "application/octet-stream"
        try:
            body = Path(file_path).read_bytes()
        except OSError:
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", content_type)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def is_authorized(self, path):
        auth = self.auth_config
        if path in AUTH_EXEMPT_PATHS or path.startswith("/covers/") or path.startswith("/trash-images/") or path.startswith("/aesthetic-images/") or path.startswith("/videos/") or path.startswith("/video-frames/"):
            return True
        if not auth.get("enabled"):
            if auth.get("allow_public_without_auth"):
                return True
            return self.is_local_request()

        header = self.headers.get("Authorization", "")
        scheme, _, credentials = header.partition(" ")
        if scheme.lower() != "basic" or not credentials:
            return False

        try:
            decoded = base64.b64decode(credentials, validate=True).decode("utf-8")
        except (ValueError, UnicodeDecodeError):
            return False
        username, separator, password = decoded.partition(":")
        if not separator:
            return False

        return (
            hmac.compare_digest(username, auth.get("username", ""))
            and hmac.compare_digest(password, auth.get("password", ""))
        )

    def is_local_request(self):
        host = self.headers.get("Host", "").split(":", 1)[0].strip().lower()
        return host in {"127.0.0.1", "localhost", "::1"} or host.endswith(".localhost")

    def request_auth(self):
        auth_enabled = self.auth_config.get("enabled")
        status = HTTPStatus.UNAUTHORIZED if auth_enabled else HTTPStatus.FORBIDDEN
        error = (
            "需要登录后访问管理台。"
            if auth_enabled
            else "公网或局域网访问前必须先设置 ADMIN_PASSWORD。"
        )
        body = json.dumps(
            {"ok": False, "error": error},
            ensure_ascii=False,
        ).encode("utf-8")
        self.send_response(status)
        if auth_enabled:
            self.send_header("WWW-Authenticate", f'Basic realm="{AUTH_REALM}", charset="UTF-8"')
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Vary", "Authorization")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def handle_api(self, callback):
        try:
            self.write_json(callback())
        except NotionConfigError as exc:
            self.write_json({"ok": False, "error": str(exc)}, status=HTTPStatus.BAD_REQUEST)
        except NotionAPIError as exc:
            self.write_json({"ok": False, "error": str(exc)}, status=HTTPStatus.INTERNAL_SERVER_ERROR)
        except NotionManagerError as exc:
            self.write_json({"ok": False, "error": str(exc)}, status=HTTPStatus.BAD_REQUEST)
        except Exception as exc:
            self.write_json({"ok": False, "error": f"服务异常: {exc}"}, status=HTTPStatus.INTERNAL_SERVER_ERROR)

    def read_json_body(self):
        length = int(self.headers.get("Content-Length", "0") or 0)
        raw = self.rfile.read(length).decode("utf-8") if length else "{}"
        try:
            data = json.loads(raw)
        except json.JSONDecodeError as exc:
            raise NotionManagerError(f"请求 JSON 格式错误: {exc}") from exc
        if not isinstance(data, dict):
            raise NotionManagerError("请求体必须是 JSON 对象。")
        return data

    def write_json(self, payload, status=HTTPStatus.OK):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def serve_static(self, path):
        if path in {"", "/"}:
            path = "/index.html"

        requested = (WEB_DIR / path.lstrip("/")).resolve()
        try:
            requested.relative_to(WEB_DIR.resolve())
        except ValueError:
            self.send_error(HTTPStatus.FORBIDDEN)
            return

        if not requested.exists() or not requested.is_file():
            self.send_error(HTTPStatus.NOT_FOUND)
            return

        content_type = mimetypes.guess_type(str(requested))[0] or "application/octet-stream"
        body = requested.read_bytes()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", content_type)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def serve_cover(self, path):
        store = CoverAssetStore()
        cover_root = store.cover_dir.resolve()
        requested = (cover_root / path.removeprefix("/covers/")).resolve()
        try:
            requested.relative_to(cover_root)
        except ValueError:
            self.send_error(HTTPStatus.FORBIDDEN)
            return

        if not requested.exists() or not requested.is_file():
            self.send_error(HTTPStatus.NOT_FOUND)
            return

        content_type = mimetypes.guess_type(str(requested))[0] or "application/octet-stream"
        body = requested.read_bytes()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", content_type)
        self.send_header("Cache-Control", "public, max-age=31536000, immutable")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


class ManagementConsoleServer(ThreadingHTTPServer):
    def __init__(self, server_address, request_handler_class):
        super().__init__(server_address, request_handler_class)
        self.auth_config = load_auth_config()
        self.manager = NotionNoteManager()


def main():
    parser = argparse.ArgumentParser(description="启动小红书 Notion 收藏管理台")
    parser.add_argument("--host", default=HOST, help="监听地址，默认只监听 127.0.0.1")
    parser.add_argument("--port", type=int, default=PORT, help="监听端口，默认 8765")
    args = parser.parse_args()
    apply_runtime_config()

    if args.host != HOST:
        print("[WARN] 当前服务将不只限本机访问。公网部署前请先增加认证。")

    server = ManagementConsoleServer((args.host, args.port), ManagementConsoleHandler)
    url = f"http://{args.host}:{args.port}"
    if server.auth_config.get("enabled"):
        print(f"[OK] 管理台访问保护已启用，登录用户：{server.auth_config.get('username')}")
    else:
        print("[WARN] 管理台未启用访问保护。公网部署前请设置 ADMIN_PASSWORD。")
    print(f"[OK] 小红书收藏管理台已启动: {url}")
    print("[INFO] 在 Notion 页面中使用 /embed 嵌入该地址；停止服务请按 Ctrl+C。")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n[INFO] 正在停止服务...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()

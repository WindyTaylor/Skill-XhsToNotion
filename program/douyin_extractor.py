"""抖音提取器：短链解析 + headless 浏览器渲染 + DOM 解析。

为什么不用纯 HTTP：抖音分享页（iesdouyin / douyin.com/note）返回的是空壳，
旧接口 /web/api/v2/aweme/iteminfo 返回空，/aweme/v1/web/aweme/detail 需要
a_bogus 签名并返回 403（ArgusSecurityPlugin）。目前免登录可行的路径是让本地
浏览器执行 JS 后从渲染结果里读数据。

返回结构与 local_extractor.XiaohongshuExtractor 保持一致，供 CLI 统一处理：
    {title, author, tags, content, note_url, cover_url, image_urls, success}
"""

import html as htmlmod
import json
import os
import re
import shutil
import subprocess
import tempfile
import time

import requests

MOBILE_UA = (
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) "
    "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
)
DESKTOP_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)

BROWSER_CANDIDATES = [
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
]

NOTE_ID_PATTERNS = [
    r"/(?:note|video|share/note|share/video)/(\d{10,25})",
    r"[?&](?:aweme_id|item_id|vid)=(\d{10,25})",
]

IMAGE_HOST_RE = re.compile(r"https://p\d+-sign\.douyinpic\.com/[^\"'\\\s]+")
TITLE_RE = re.compile(r"<title>(.*?)</title>", re.DOTALL | re.IGNORECASE)
PACE_PATTERN = re.compile(r'self\.__pace_f\.push\(\[1,"(.*?)"\]\)', re.DOTALL)


def find_browser():
    """定位本地 Chromium 系浏览器；可用 DOUYIN_BROWSER_PATH 覆盖。"""
    override = os.environ.get("DOUYIN_BROWSER_PATH", "").strip()
    if override and os.path.exists(override):
        return override
    for path in BROWSER_CANDIDATES:
        if os.path.exists(path):
            return path
    for name in ("msedge", "chrome", "chromium"):
        found = shutil.which(name)
        if found:
            return found
    return ""


def extract_note_id(*urls):
    """从抖音链接/跳转链接里取 19 位数字笔记 ID。"""
    for url in urls:
        text = str(url or "")
        for pattern in NOTE_ID_PATTERNS:
            match = re.search(pattern, text)
            if match:
                return match.group(1)
    return None


def _decode_json_string(value):
    """把 JSON 里的转义字符串还原成普通文本。"""
    try:
        return json.loads('"' + value + '"')
    except Exception:
        return value.replace('\\"', '"').replace("\\/", "/")


def _clean_title(raw):
    title = htmlmod.unescape((raw or "").strip())
    title = re.sub(r"\s*-\s*抖音\s*$", "", title)
    return title.strip()


def _parse_tag_list(*texts):
    tags = []
    for text in texts:
        for match in re.finditer(r"[#＃]([^#＃\s]{1,20})", str(text or "")):
            tag = match.group(1).strip()
            if tag and tag not in tags:
                tags.append(tag)
    return tags


class DouyinExtractor:
    def __init__(self, browser_path=None, timeout=25, render_budget_ms=10000, cache_dir=None):
        self.browser_path = browser_path or find_browser()
        self.timeout = timeout
        self.render_budget_ms = render_budget_ms
        self.cache_dir = cache_dir or os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "douyin_cache")

    # ------------------------------------------------------------------ cache
    def _cache_path(self, note_id):
        return os.path.join(self.cache_dir, f"{note_id}.json") if note_id else ""

    def _read_cache(self, note_id, ttl_seconds=7 * 24 * 3600):
        path = self._cache_path(note_id)
        if not path or not os.path.exists(path):
            return None
        try:
            if time.time() - os.path.getmtime(path) > ttl_seconds:
                return None
            with open(path, encoding="utf-8") as fh:
                return json.load(fh).get("result")
        except Exception:
            return None

    def _write_cache(self, note_id, result):
        path = self._cache_path(note_id)
        if not path:
            return
        try:
            os.makedirs(self.cache_dir, exist_ok=True)
            with open(path, "w", encoding="utf-8") as fh:
                json.dump({"cached_at": time.time(), "result": result}, fh, ensure_ascii=False)
        except Exception:
            pass

    # ---------------------------------------------------------------- network
    def resolve(self, url):
        """跟随短链跳转，返回 (最终URL, 笔记ID)。"""
        session = requests.Session()
        session.headers.update({"User-Agent": MOBILE_UA, "Accept-Language": "zh-CN,zh;q=0.9"})
        try:
            response = session.get(url, timeout=self.timeout, allow_redirects=True, verify=False)
            final_url = response.url or url
        except requests.exceptions.RequestException as exc:
            print(f"抖音链接解析失败: {exc}")
            final_url = url
        return final_url, extract_note_id(final_url, url)

    def render(self, url):
        """用本地浏览器执行 JS 并取回渲染后的 DOM。"""
        if not self.browser_path:
            raise RuntimeError(
                "找不到可用的 Chromium 浏览器（Edge/Chrome）。"
                "请安装 Edge 或用 DOUYIN_BROWSER_PATH 指定浏览器路径。"
            )
        profile_dir = tempfile.mkdtemp(prefix="douyin-render-")
        args = [
            self.browser_path,
            "--headless=new",
            "--disable-gpu",
            "--no-sandbox",
            "--hide-scrollbars",
            "--mute-audio",
            f"--user-data-dir={profile_dir}",
            f"--virtual-time-budget={self.render_budget_ms}",
            "--user-agent=" + DESKTOP_UA,
            "--dump-dom",
            url,
        ]
        try:
            completed = subprocess.run(
                args, capture_output=True, timeout=max(30, self.render_budget_ms / 1000 + 30)
            )
            return completed.stdout.decode("utf-8", "replace")
        finally:
            shutil.rmtree(profile_dir, ignore_errors=True)

    # ------------------------------------------------------------------ parse
    @staticmethod
    def _find_aweme_node(node, note_id=None):
        """在 React Flight 负载里找到带 awemeId + aweme.detail 的节点。"""
        fallback = None
        stack = [node]
        while stack:
            current = stack.pop()
            if isinstance(current, dict):
                if "awemeId" in current and isinstance(current.get("aweme"), dict):
                    detail = current["aweme"].get("detail")
                    if isinstance(detail, dict):
                        if note_id and str(current.get("awemeId")) == str(note_id):
                            return detail
                        if fallback is None:
                            fallback = detail
                stack.extend(v for v in current.values() if isinstance(v, (dict, list)))
            elif isinstance(current, list):
                stack.extend(v for v in current if isinstance(v, (dict, list)))
        return fallback

    def _extract_aweme_detail(self, html_text, note_id=None):
        """从渲染后的 DOM 里还原抖音自带的结构化数据（比正则抓图可靠）。"""
        for match in PACE_PATTERN.finditer(html_text):
            payload = match.group(1)
            try:
                text = json.loads('"' + payload + '"')
            except Exception:
                continue
            if '"awemeId"' not in text:
                continue
            start = text.find("[")
            if start < 0:
                continue
            try:
                parsed = json.loads(text[start:])
            except Exception:
                continue
            detail = self._find_aweme_node(parsed, note_id)
            if detail:
                return detail
        return None

    def extract_from_html(self, html_text, note_url="", note_id=None):
        result = {
            "title": "",
            "author": "",
            "author_url": "",
            "tags": [],
            "content": "",
            "note_url": note_url,
            "cover_url": "",
            "image_urls": [],
            "note_id": note_id or "",
            "success": False,
        }
        if not html_text:
            return result

        detail = self._extract_aweme_detail(html_text, note_id)
        if detail:
            desc = str(detail.get("desc") or detail.get("caption") or "").strip()
            author_obj = detail.get("author") if isinstance(detail.get("author"), dict) else {}
            author_info = detail.get("authorInfo") if isinstance(detail.get("authorInfo"), dict) else {}
            author = str(author_info.get("nickname") or
                         author_obj.get("nickname") or "").strip()
            sec_uid = str(
                author_obj.get("sec_uid")
                or author_obj.get("secUid")
                or author_info.get("secUid")
                or author_info.get("sec_uid")
                or ""
            ).strip()
            author_url = f"https://www.douyin.com/user/{sec_uid}" if sec_uid else ""
            images = []
            seen = set()
            for item in detail.get("images") or []:
                urls = item.get("urlList") or item.get("url_list") or []
                if not urls:
                    continue
                key = item.get("uri") or urls[0].split("?", 1)[0]
                if key in seen:
                    continue
                seen.add(key)
                images.append(urls[0])
            video = detail.get("video") if isinstance(detail.get("video"), dict) else {}
            cover = video.get("cover") if isinstance(video.get("cover"), str) else ""
            if not cover and images:
                cover = images[0]
            title = desc.splitlines()[0].strip() if desc else ""
            result.update({
                "title": title[:120],
                "author": author,
                "author_url": author_url,
                "content": desc,
                "tags": _parse_tag_list(desc),
                "cover_url": cover,
                "image_urls": images,
                "success": bool(title or images),
                "source": "structured",
            })
            return result

        # 兜底：结构化数据缺失时，退回 DOM 文本/图片正则
        normalized = html_text.replace('\\"', '"')

        title_match = TITLE_RE.search(html_text)
        title = _clean_title(title_match.group(1)) if title_match else ""

        desc = ""
        for match in re.finditer(r'"desc":"((?:[^"\\]|\\.)*)"', normalized):
            candidate = _decode_json_string(match.group(1)).strip()
            if len(candidate) > len(desc):
                desc = candidate

        author = ""
        for match in re.finditer(r'"nickname":"((?:[^"\\]|\\.)*)"', normalized):
            candidate = _decode_json_string(match.group(1)).strip()
            if candidate:
                author = candidate
                break

        images = []
        seen_objects = set()
        for match in IMAGE_HOST_RE.finditer(normalized):
            url = htmlmod.unescape(match.group(0))
            if any(skip in url for skip in ("aweme-poi", "avatarUri", "/aweme/")):
                continue
            # 同一张图会带不同的签名参数，按对象路径去重
            object_key = url.split("?", 1)[0]
            if object_key in seen_objects:
                continue
            seen_objects.add(object_key)
            images.append(url)

        if not title and desc:
            title = desc.splitlines()[0][:60]

        result.update({
            "title": title,
            "author": author,
            "content": desc,
            "tags": _parse_tag_list(title, desc),
            "cover_url": images[0] if images else "",
            "image_urls": images,
            "success": bool(title or desc),
            "source": "dom-fallback",
        })
        return result

    def extract_from_url(self, url):
        final_url, note_id = self.resolve(url)
        cached = self._read_cache(note_id)
        if cached:
            cached = dict(cached)
            cached["note_url"] = self.canonical_url(final_url, note_id)
            cached["cached"] = True
            return cached
        try:
            html_text = self.render(final_url)
        except Exception as exc:  # noqa: BLE001
            return {
                "title": "",
                "author": "",
                "tags": [],
                "content": "",
                "note_url": self.canonical_url(final_url, note_id),
                "cover_url": "",
                "image_urls": [],
                "note_id": note_id or "",
                "success": False,
                "error": str(exc),
            }
        result = self.extract_from_html(html_text, final_url, note_id)
        result["note_url"] = self.canonical_url(final_url, note_id)
        if not result["success"]:
            result["error"] = "页面渲染后没有解析到笔记内容（可能需要登录或被风控拦截）。"
        else:
            self._write_cache(note_id, result)
        return result

    @staticmethod
    def canonical_url(final_url, note_id):
        """把带一堆分享参数的长链接收敛成可读的规范链接。"""
        if not note_id:
            return final_url
        kind = "note" if "/note/" in str(final_url or "") else "video"
        return f"https://www.douyin.com/{kind}/{note_id}"

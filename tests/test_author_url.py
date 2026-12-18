"""作者主页链接提取的离线测试（不联网、不起浏览器）。"""

import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "program"))

from douyin_extractor import DouyinExtractor  # noqa: E402
from local_extractor import XiaohongshuExtractor  # noqa: E402


def build_douyin_dom(sec_uid="MS4wLjABAAAAtest-sec-uid"):
    detail = {
        "desc": "示例标题 #示例标签",
        "authorInfo": {"nickname": "示例作者", "secUid": sec_uid},
        "images": [{"uri": "img-1", "urlList": ["https://p3.douyinpic.com/img1.jpeg"]}],
    }
    node = [None, None, None, {"awemeId": "7000000000000000001", "aweme": {"detail": detail}}]
    payload = "7:" + json.dumps(node, ensure_ascii=False)
    escaped = json.dumps(payload, ensure_ascii=False)
    return f"<html><body><script>self.__pace_f.push([1,{escaped}])</script></body></html>"


def build_xhs_html(user_id="500000000000000000000001"):
    note_obj = {
        "noteId": "600000000000000000000001",
        "title": "示例笔记",
        "desc": "正文 #摄影",
        "user": {"nickname": "示例作者", "userId": user_id},
        "tagList": [{"name": "摄影"}],
        "imageList": [{"urlDefault": "https://sns-img.xhscdn.com/a.jpg"}],
    }
    # 提取器会在 __INITIAL_STATE__ 的顶层字典里找 'note' 键
    payload = json.dumps({"note": {"note": note_obj}}, ensure_ascii=False)
    return (
        "<html><head></head><body><script>"
        f"window.__INITIAL_STATE__={payload}"
        "</script></body></html>"
    )


class DouyinAuthorUrlTest(unittest.TestCase):
    def test_author_url_from_sec_uid(self):
        extractor = DouyinExtractor()
        result = extractor.extract_from_html(
            build_douyin_dom(), "https://www.douyin.com/note/7000000000000000001", "7000000000000000001"
        )
        self.assertTrue(result["success"])
        self.assertEqual(result["author"], "示例作者")
        self.assertEqual(
            result["author_url"],
            "https://www.douyin.com/user/MS4wLjABAAAAtest-sec-uid",
        )


class XiaohongshuAuthorUrlTest(unittest.TestCase):
    def test_author_url_from_user_id(self):
        extractor = XiaohongshuExtractor()
        html = build_xhs_html()
        result = extractor.extract_from_html(html)
        self.assertEqual(result["author"], "示例作者")
        self.assertEqual(
            result["author_url"],
            "https://www.xiaohongshu.com/user/profile/500000000000000000000001",
        )


if __name__ == "__main__":
    unittest.main()

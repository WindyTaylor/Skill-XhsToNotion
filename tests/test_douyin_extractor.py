"""抖音提取器的离线解析测试（不联网、不起浏览器）。"""

import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "program"))

from douyin_extractor import DouyinExtractor, extract_note_id  # noqa: E402


def build_structured_dom(note_id="7000000000000000001"):
    """模拟抖音渲染后的 React Flight 负载（结构化数据路径）。"""
    detail = {
        "desc": "示例标题 #示例标签 #测试",
        "authorInfo": {"nickname": "示例作者", "avatarUri": "https://p3.douyinpic.com/avatar.jpeg"},
        "images": [
            {"uri": "img-1", "urlList": ["https://p3-pc-sign.douyinpic.com/tos-cn-i-0813/img1~noop.jpeg"]},
            {"uri": "img-2", "urlList": ["https://p3-pc-sign.douyinpic.com/tos-cn-i-0813/img2~noop.jpeg"]},
        ],
        "video": {"cover": "https://p3-pc-sign.douyinpic.com/tos-cn-i-0813/cover~noop.jpeg"},
    }
    node = [None, None, None, {"awemeId": note_id, "aweme": {"detail": detail}}]
    payload = "7:" + json.dumps(node, ensure_ascii=False)
    escaped = json.dumps(payload, ensure_ascii=False)
    return f"<html><body><script>self.__pace_f.push([1,{escaped}])</script></body></html>"


SAMPLE_DOM = r"""
<!DOCTYPE html><html><head>
<title>示例标题 #示例标签 #测试 - 抖音</title></head>
<body>
<script>self.__next_f.push([1,"{\"desc\":\"示例标题 #示例标签 #测试\",\"author\":{\"nickname\":\"示例作者\"}}"])</script>
<img src="https://p11-sign.douyinpic.com/obj/tos-cn-o-0812/coverAAA?lk3s=1">
<img src="https://p11-sign.douyinpic.com/obj/tos-cn-o-0812/coverAAA?lk3s=2">
<img src="https://p3-sign.douyinpic.com/obj/tos-cn-o-0812/secondBBB?lk3s=3">
<img src="https://p3-sign.douyinpic.com/obj/aweme-poi/poi_loc/anchor_icon_loc.png">
</body></html>
"""


class DouyinExtractorTest(unittest.TestCase):
    def setUp(self):
        self.extractor = DouyinExtractor(browser_path="", render_budget_ms=1000)

    def test_structured_data_wins_over_dom_heuristics(self):
        result = self.extractor.extract_from_html(
            build_structured_dom(), "https://www.douyin.com/note/7000000000000000001", "7000000000000000001")
        self.assertTrue(result["success"])
        self.assertEqual(result["source"], "structured")
        self.assertEqual(result["author"], "示例作者")
        self.assertEqual(len(result["image_urls"]), 2)
        self.assertIn("img1", result["image_urls"][0])
        self.assertIn("cover~noop", result["cover_url"])
        self.assertNotIn("avatar", result["cover_url"])

    def test_extracts_title_author_tags_from_dom_fallback(self):
        result = self.extractor.extract_from_html(SAMPLE_DOM, "https://www.douyin.com/note/7000000000000000001")
        self.assertTrue(result["success"])
        self.assertEqual(result["title"], "示例标题 #示例标签 #测试")
        self.assertEqual(result["author"], "示例作者")
        self.assertEqual(result["tags"], ["示例标签", "测试"])
        self.assertEqual(result["source"], "dom-fallback")

    def test_deduplicates_images_by_object_path(self):
        result = self.extractor.extract_from_html(SAMPLE_DOM, "https://www.douyin.com/note/7000000000000000001")
        self.assertEqual(len(result["image_urls"]), 2)
        self.assertIn("coverAAA", result["image_urls"][0])
        self.assertIn("secondBBB", result["image_urls"][1])
        self.assertEqual(result["cover_url"], result["image_urls"][0])

    def test_ignores_poi_and_avatar_images(self):
        result = self.extractor.extract_from_html(SAMPLE_DOM, "")
        self.assertFalse(any("aweme-poi" in url for url in result["image_urls"]))

    def test_note_id_patterns(self):
        self.assertEqual(extract_note_id("https://www.douyin.com/note/7000000000000000001"), "7000000000000000001")
        self.assertEqual(extract_note_id("https://www.iesdouyin.com/share/video/7000000000000000002/?a=1"), "7000000000000000002")
        self.assertIsNone(extract_note_id("https://v.douyin.com/example/"))

    def test_short_link_resolution_returns_no_id(self):
        self.assertIsNone(extract_note_id("https://v.douyin.com/example2/"))


if __name__ == "__main__":
    unittest.main()

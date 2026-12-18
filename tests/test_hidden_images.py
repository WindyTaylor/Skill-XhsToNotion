"""拆图隐藏图片记录的单元测试（本地 JSON，不联网）。"""

import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "program"))

import hidden_images  # noqa: E402


class HiddenImagesTest(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self._saved = (hidden_images.DATA_DIR, hidden_images.INDEX_FILE)
        root = Path(self._tmp.name)
        hidden_images.DATA_DIR = str(root)
        hidden_images.INDEX_FILE = str(root / "hidden_images.json")

    def tearDown(self):
        hidden_images.DATA_DIR, hidden_images.INDEX_FILE = self._saved
        self._tmp.cleanup()

    def test_hide_and_unhide(self):
        self.assertTrue(hidden_images.hide("page-1", "asset-a"))
        self.assertEqual(hidden_images.keys_for("page-1"), ["asset-a"])

        hidden_images.hide("page-1", "asset-a")
        self.assertEqual(hidden_images.keys_for("page-1"), ["asset-a"])

        self.assertTrue(hidden_images.unhide("page-1", "asset-a"))
        self.assertEqual(hidden_images.keys_for("page-1"), [])
        self.assertFalse(hidden_images.unhide("page-1", "asset-a"))

    def test_filter_images(self):
        hidden_images.hide("page-1", "asset-a")
        images = [
            {"asset_id": "asset-a", "source_url": "http://x/a.jpg"},
            {"asset_id": "asset-b", "source_url": "http://x/b.jpg"},
            {"source_url": "http://x/c.jpg"},
        ]
        visible = hidden_images.filter_images("page-1", images)
        self.assertEqual([item.get("asset_id") for item in visible], ["asset-b", None])

    def test_other_notes_unaffected(self):
        hidden_images.hide("page-1", "asset-a")
        images = [{"asset_id": "asset-a"}]
        self.assertEqual(len(hidden_images.filter_images("page-2", images)), 1)

    def test_matching_by_source_url(self):
        url = "http://x/a.jpg"
        hidden_images.hide("page-1", url)
        self.assertEqual(hidden_images.filter_images("page-1", [{"source_url": url}]), [])


if __name__ == "__main__":
    unittest.main()

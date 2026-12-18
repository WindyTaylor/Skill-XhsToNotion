"""回收站存储的单元测试（本地文件，不联网）。"""

import base64
import importlib
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "program"))

import trash_store  # noqa: E402

PNG_BYTES = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
)


class TrashStoreTest(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        root = Path(self._tmp.name)
        self._saved = (trash_store.TRASH_DIR, trash_store.IMAGE_DIR, trash_store.INDEX_FILE)
        trash_store.TRASH_DIR = str(root / "trash")
        trash_store.IMAGE_DIR = str(root / "trash" / "images")
        trash_store.INDEX_FILE = str(root / "trash" / "index.json")

    def tearDown(self):
        trash_store.TRASH_DIR, trash_store.IMAGE_DIR, trash_store.INDEX_FILE = self._saved
        self._tmp.cleanup()

    def test_add_list_remove(self):
        entry = trash_store.add_entry("note", "测试笔记", page_id="page-1", subtitle="笔记")
        items = trash_store.list_items()
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["kind"], "note")
        self.assertEqual(items[0]["title"], "测试笔记")
        self.assertIn(items[0]["days_left"], (29, 30))

        self.assertTrue(trash_store.remove_item(entry["id"]))
        self.assertEqual(trash_store.list_items(), [])
        self.assertFalse(trash_store.remove_item("missing"))

    def test_picker_image_data_url_is_stored_as_file(self):
        data_url = "data:image/png;base64," + base64.b64encode(PNG_BYTES).decode()
        entry = trash_store.add_entry(
            "picker_image", "拆图图片 #1", note_page_id="note-1", source_url=data_url, image_index=1
        )
        self.assertTrue(entry["image_file"].endswith(".png"))
        self.assertEqual(entry["source_url"], f"/trash-images/{entry['image_file']}")
        served = trash_store.image_path(entry["image_file"])
        self.assertTrue(served and Path(served).exists())
        self.assertEqual(Path(served).read_bytes(), PNG_BYTES)

    def test_entries_expire_after_30_days(self):
        entry = trash_store.add_entry("material", "过期素材", page_id="page-2")
        items = trash_store.list_items()
        items[0]["deleted_at"] = items[0]["deleted_at"] - 31 * 86400
        trash_store._save(items)  # 直接写回过期时间

        self.assertEqual(trash_store.list_items(), [])
        self.assertIsNone(trash_store.get_item(entry["id"]))

    def test_clear_all_removes_image_files(self):
        data_url = "data:image/png;base64," + base64.b64encode(PNG_BYTES).decode()
        entry = trash_store.add_entry("picker_image", "图片", source_url=data_url)
        path = trash_store.image_path(entry["image_file"])
        self.assertTrue(Path(path).exists())
        self.assertEqual(trash_store.clear_all(), 1)
        self.assertFalse(Path(path).exists())
        self.assertEqual(trash_store.list_items(), [])


if __name__ == "__main__":
    unittest.main()

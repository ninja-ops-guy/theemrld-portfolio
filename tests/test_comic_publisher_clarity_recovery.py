"""Keep a publisher recovery byte-for-byte pinned to the approved Clarity release."""
import copy
import importlib.util
import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
module_spec = importlib.util.spec_from_file_location("comic_publisher", ROOT / "scripts/comic-publisher.py")
publisher = importlib.util.module_from_spec(module_spec)
module_spec.loader.exec_module(publisher)


class RecoveryContract(unittest.TestCase):
    def setUp(self):
        manifest = ROOT / "publishing/releases" / f"{publisher.CLARITY_RELEASE}.json"
        self.original = json.loads(manifest.read_text())
        self.candidate = copy.deepcopy(self.original)
        self.candidate["id"] += "-recovery"
        self.candidate["target"] = {"pr": 2147483647, "branch": "release/clarity-r2-test-fixture"}

    def test_preserves_valid_approved_content(self):
        publisher.validate_v2(self.original)
        publisher.validate_v2(self.candidate)

    def test_source_and_visual_drift_are_rejected(self):
        for name, mutate in [
            ("old PR", lambda m: m["target"].update(pr=self.original["target"]["pr"])),
            ("old branch", lambda m: m["target"].update(branch=self.original["target"]["branch"])),
            ("PDF", lambda m: m["pdf"].update(sha256="0" * 64)),
            ("ZIP", lambda m: m["source"].update(sha256="0" * 64)),
            ("art", lambda m: m["images"][8].update(sha256="0" * 64)),
            ("page order", lambda m: m["pagination"]["pages"].reverse()),
            ("policy", lambda m: m.update(publication_policy="legacy")),
            ("bookmark revision", lambda m: m.update(compatibility_revision="wrong")),
        ]:
            with self.subTest(name=name), self.assertRaises(publisher.GateError):
                candidate = copy.deepcopy(self.candidate)
                mutate(candidate)
                publisher.validate_v2(candidate)


if __name__ == "__main__":
    unittest.main()

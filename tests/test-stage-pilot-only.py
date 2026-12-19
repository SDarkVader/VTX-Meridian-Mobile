import hashlib
import importlib.util
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

SCRIPT = Path(__file__).resolve().parents[1] / "scripts/stage-pilot-only.py"
SPEC = importlib.util.spec_from_file_location("stage_pilot_only", SCRIPT)
STAGER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(STAGER)


class PilotPackage(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.source = self.root / "src"
        for rel in ("src/plant.py", STAGER.VISUAL, "public/app.js", "evidence/private.json"):
            p = self.source / rel
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(rel)
        self.lock = self.root / "pilot-only-r10.json"
        self.lock.write_text(json.dumps({"files": {
            p: {"sha256": hashlib.sha256((self.source / p).read_bytes()).hexdigest(),
                "bytes": (self.source / p).stat().st_size}
            for p in ("src/plant.py", STAGER.VISUAL)
        }}))
        p = patch.object(STAGER, "LOCK", self.lock)
        p.start()
        self.addCleanup(p.stop)

    def test_only_pinned_files_and_deterministic(self):
        a, b = self.root / "a", self.root / "b"
        STAGER.stage(self.source, a)
        STAGER.stage(self.source, b)
        manifest = lambda root: {p.relative_to(root): p.read_bytes()
                                 for p in root.rglob("*") if p.is_file()}
        self.assertEqual(manifest(a), manifest(b))
        self.assertEqual([p for p in (a / "public").rglob("*") if p.is_file()],
                         [a / STAGER.VISUAL])
        self.assertFalse((a / "evidence").exists())

    def test_bad_or_missing_pin_does_not_leave_output(self):
        out = self.root / "out"
        path = self.source / STAGER.VISUAL
        path.write_text("wrong build")
        with self.assertRaisesRegex(ValueError, "Pinned input changed"):
            STAGER.stage(self.source, out)
        self.assertFalse(out.exists())
        path.unlink()
        with self.assertRaisesRegex(ValueError, "Missing pinned input"):
            STAGER.stage(self.source, out)
        self.assertFalse(out.exists())

    def test_rejects_existing_output(self):
        with self.assertRaisesRegex(ValueError, "fresh output"):
            STAGER.stage(self.source, self.root)

if __name__ == "__main__":
    unittest.main()

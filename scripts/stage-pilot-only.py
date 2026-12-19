#!/usr/bin/env python3
"""Stage the pinned Meridian solver without any browser application."""
import argparse
import hashlib
import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LOCK = ROOT / "runtime/pilot-only-r10.json"
VISUAL = "public/assets/phantom-a10b-visual.glb"
RUNTIME = ("pocket_fleet_candidate.py", "pocket_http_mcp.py", "pocket_mcp.py")


def stage(source: Path, out: Path, visual: Path | None = None) -> None:
    source, out = source.resolve(strict=True), out.resolve()
    if not source.is_dir() or out.exists() or out.is_relative_to(source):
        raise ValueError("Use a fresh output directory outside the source checkout")
    lock = json.loads(LOCK.read_text())
    checked = {}
    for name, pin in lock["files"].items():
        rel = Path(name)
        if rel.is_absolute() or ".." in rel.parts:
            raise ValueError(f"Invalid manifest path: {name}")
        original = (source / rel).resolve()
        if not original.is_relative_to(source):
            raise ValueError(f"Asset escapes source checkout: {name}")
        if name == VISUAL and visual is not None:
            original = visual.resolve(strict=True)
        if not original.is_file():
            raise ValueError(f"Missing pinned input: {name}")
        with original.open("rb") as stream:
            digest = hashlib.file_digest(stream, "sha256").hexdigest()
        if digest != pin["sha256"] or original.stat().st_size != pin["bytes"]:
            raise ValueError(f"Pinned input changed: {name}")
        checked[name] = original
    out.mkdir(parents=True)
    try:
        for name, original in checked.items():
            target = out / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(original, target)
            with target.open("rb") as stream:
                if hashlib.file_digest(stream, "sha256").hexdigest() != lock["files"][name]["sha256"]:
                    raise ValueError(f"Source changed during staging: {name}")
        for name in RUNTIME:
            shutil.copyfile(ROOT / "runtime" / name, out / name)
        shutil.copyfile(LOCK, out / LOCK.name)
    except BaseException:
        shutil.rmtree(out)
        raise
    print(f"Staged {len(checked)} pinned files ({sum(x['bytes'] for x in lock['files'].values()):,} bytes before launchers). No browser UI.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Pinned native source checkout")
    parser.add_argument("out", type=Path)
    parser.add_argument("--identity-asset", type=Path, help="Optional exact copy of the canonical Phantom GLB; hash is still checked")
    args = parser.parse_args()
    stage(args.source, args.out, args.identity_asset)

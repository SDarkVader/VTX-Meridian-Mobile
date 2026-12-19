#!/usr/bin/env python3
"""Release-preflight gate for the actual staged Pilot Only directory."""
import argparse
import hashlib
import json
from pathlib import Path

LOCK = Path(__file__).resolve().parents[1] / "runtime/pilot-only-r10.json"
LAUNCHERS = {"pocket_fleet_candidate.py", "pocket_http_mcp.py", "pocket_mcp.py", LOCK.name}
# Verified staging was 39,995,007 source bytes. This is our local package budget,
# not a Vercel quota and not a claim about installed wheel or hosted function size.
MAX_SOURCE_BYTES = 45_000_000


def verify(root: Path) -> None:
    root = root.resolve(strict=True)
    lock = json.loads(LOCK.read_bytes())["files"]
    expected = set(lock) | LAUNCHERS
    files = {}
    for path in root.rglob("*"):
        key = path.relative_to(root).as_posix()
        if path.is_symlink():
            raise ValueError(f"Staged artifact must not use symlinks: {key}")
        if path.is_file():
            files[key] = path
        elif not path.is_dir():
            raise ValueError(f"Unexpected artifact entry: {key}")
    if "inputs/vercel_frontend.zip" in files:
        raise ValueError("Legacy full frontend archive must not enter Pilot Only")
    if set(files) != expected:
        raise ValueError(f"Artifact file set differs from manifest. Extra: {sorted(set(files)-expected)}; missing: {sorted(expected-set(files))}")
    total = sum(path.stat().st_size for path in files.values())
    if total > MAX_SOURCE_BYTES:
        raise ValueError(f"Pilot Only source exceeds budget: {total:,} > {MAX_SOURCE_BYTES:,} bytes")
    if files[LOCK.name].read_bytes() != LOCK.read_bytes():
        raise ValueError("Staged manifest differs from the repository pin")
    for name in LAUNCHERS - {LOCK.name}:
        if files[name].read_bytes() != LOCK.with_name(name).read_bytes():
            raise ValueError(f"Staged launcher differs from the repository: {name}")
    for name, pin in lock.items():
        with files[name].open("rb") as stream:
            digest = hashlib.file_digest(stream,"sha256").hexdigest()
        if digest != pin["sha256"] or files[name].stat().st_size != pin["bytes"]:
            raise ValueError(f"Staged artifact fails its content pin: {name}")
    print(f"PASS: {len(files)} files, {total:,} source bytes; no browser UI or legacy frontend archive")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("artifact",type=Path)
    verify(parser.parse_args().artifact)

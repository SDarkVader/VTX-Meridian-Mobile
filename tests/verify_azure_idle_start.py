#!/usr/bin/env python3
"""Read-only strict Azure boot gate. Does not select or spawn a vehicle."""
import argparse
import json
from pathlib import Path
import urllib.request


def verify_view(view, expected_world):
    if (view.get("mode") != "inspection" or view.get("active") is not False
            or view.get("authority") != "manual" or "run_id" not in view
            or view["run_id"] is not None or view.get("recent_decisions") != []
            or view.get("environment", {}).get("displayed_world_sha256") != expected_world):
        raise ValueError("Not the pinned, idle Manual inspection baseline")


def check(session, host, opener=urllib.request.urlopen):
    ready = json.loads((session / "ready.json").read_text())
    if ready.get("pilot_token") is not None or ready.get("mcp_token") is not None:
        raise ValueError("Strict preview exposed a legacy pilot credential")
    p = int(ready["port"])
    request = urllib.request.Request(
        f"http://127.0.0.1:{p}/api/view", method="GET",
        headers={"Host": host, "Authorization": "Bearer " + ready["access_token"]},
    )
    with opener(request, timeout=8) as response:
        verify_view(json.load(response), ready["world_hash"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("session", type=Path)
    parser.add_argument("host")
    args = parser.parse_args()
    check(args.session, args.host)
    print("PASS: pinned inspection baseline, Manual, no mission or control input")

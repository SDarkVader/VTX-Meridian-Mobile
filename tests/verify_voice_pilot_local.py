"""Integration: disposable loopback simulator only; no cloud or provider connection."""
import argparse
import json
import os
from pathlib import Path
import sys
import urllib.error
import urllib.request

p = argparse.ArgumentParser()
p.add_argument("session", type=Path, help="Fresh local --strict-voice simulator directory")
p.add_argument("--azure-origin", help="Approved Azure Host header while testing the loopback socket")
a = p.parse_args()
owner_ready = json.loads((a.session / "ready.json").read_text())
host_ready = json.loads((a.session / "voice-host.json").read_text())
assert owner_ready["token"] is None and owner_ready["mcp_token"] is None
for name in ("ready.json", "voice-host.json"):
    assert (a.session / name).stat().st_mode & 0o077 == 0
assert owner_ready["access_token"] != host_ready["voice_host_token"]
assert owner_ready["port"] == host_ready["port"]
base = "http://127.0.0.1:" + str(owner_ready["port"])
owner = owner_ready["access_token"]
host = host_ready["voice_host_token"]
prefix = "/api/voice-seat"


def request(token, path, body=None, expect=200):
    data = json.dumps(body).encode() if body is not None else None
    headers = {"Content-Type": "application/json"}
    if a.azure_origin:
        headers["Host"] = a.azure_origin.removeprefix("https://").rstrip("/")
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(base + path, headers=headers, data=data)
    try:
        r = urllib.request.urlopen(req, timeout=30)
    except urllib.error.HTTPError as error:
        assert error.code == expect, (path, expect, error.code, error.read(180))
        return None
    with r:
        assert r.status == expect, (path, expect, r.status)
        return json.load(r)


for path in ("/api/world", "/api/view", "/api/observe", "/api/pilot/status", "/api/runs", "/mcp"):
    request(host, path, expect=403)
request(host, "/api/operator", {"authority": "manual"}, expect=403)
request(host, "/api/action", {"authority": "colin", "yaw": 0}, expect=403)
request(host, "/api/pilot/command", {"source": "voice", "text": "take off", "confirm": True}, expect=403)
request(owner, "/api/pilot/command", {"source": "voice", "text": "take off", "confirm": True}, expect=403)
request(owner, "/api/world")
request(host, prefix + "/arm", {}, expect=403)
request(None, prefix + "/turn", {"voice_transcript": "hello"}, expect=403)
print("PASS: real HTTP boundary denies world, owner controls, old voice macros and MCP", flush=True)
mission = {"authority": "manual", "time_scale": .1, "environment": "vaderland-33-meridian",
           "airframe_variant": "phantom-a10d", "departure": [-700, 0], "destination": [-50, 20],
           "engineering_recording": False, "phantom": {"engines_running": False, "start_configuration": "vtol"},
           "label": "Local strict voice boundary verification"}
request(owner, "/api/mission", mission)
request(host, prefix + "/instruments", {}, expect=409)
request(owner, prefix + "/observe-grant", {})
instrument_reading = request(host, prefix + "/instruments", {})
assert set(instrument_reading) == {"instruments"} and "attitude_deg" in instrument_reading["instruments"]
assert "gnss_xy_m" not in instrument_reading["instruments"]
assert request(owner, "/api/view")["authority"] == "manual"
request(host, prefix + "/turn", {"voice_transcript": "Centre yaw."}, expect=409)
request(owner, prefix + "/arm", {}, expect=409)
print("PASS: owner granted instruments only while still in Manual; no action accepted", flush=True)
view = request(owner, "/api/view")
run = view["run_id"]
if a.azure_origin:
    prior = request(owner, prefix + "/ui-status", {})
    assert prior["authority"] == "manual" and prior["linked"] is True
    arm_body = {"run_id":run,"epoch":prior["epoch"],"authority":"colin"}
    request(host, prefix + "/toggle", arm_body, expect=403)
    armed = request(owner, prefix + "/toggle", arm_body)
    assert armed["ai_armed"] is True and armed["authority"] == "colin" and not armed["paused"]
    assert not request(owner, "/api/view")["recent_decisions"]
    print("PASS: one owner toggle gives the verified AI seat without commanding the aircraft", flush=True)
else:
    request(owner, "/api/operator", {"run_id": run, "paused": True, "authority": "colin"})
    request(owner, prefix + "/arm", {})
    request(host, prefix + "/turn", {"voice_transcript": "Centre yaw."}, expect=409)
    request(owner, "/api/operator", {"run_id": run, "paused": False})
turn = request(host, prefix + "/turn", {"voice_transcript": "Centre yaw."})
data = turn["model_input"]
assert set(data) == {"instruments", "voice_transcript"}
assert data["voice_transcript"] == "Centre yaw."
assert "attitude_deg" in data["instruments"] and "t_s" in data["instruments"]
for key in ("gnss_xy_m", "mission", "run_id", "observation_id", "objective", "configuration", "world", "rendering_truth"):
    assert key not in data["instruments"], key
proposal = request(host, prefix + "/proposal", {"ticket": turn["ticket"], "controls": {"yaw": 0}})
body = {"approval_ticket": proposal["approval_ticket"], "controls": proposal["proposal"]}
request(host, prefix + "/approve", body, expect=403)
assert not request(owner, "/api/view")["recent_decisions"]
assert request(owner, prefix + "/approve", body)["accepted"] is True
request(owner, prefix + "/approve", body, expect=409)
view = request(owner, "/api/view")
decisions = view["recent_decisions"]
assert len(decisions) == 1 and decisions[0]["issued"]["yaw"] == 0
assert decisions[0]["issued"]["reason"] == "Owner-approved voice setpoint"
print("PASS: real R10 accepted exactly one owner-approved yaw-neutral setpoint; voice host could not apply it", flush=True)
t2 = request(host, prefix + "/turn", {"voice_transcript": "Centre yaw again."})
p2 = request(host, prefix + "/proposal", {"ticket": t2["ticket"], "controls": {"yaw": 0}})
if a.azure_origin:
    seated = request(owner, prefix + "/ui-status", {})
    returned = request(owner,prefix+"/toggle",{"run_id":run,"epoch":seated["epoch"],"authority":"manual"})
    assert returned["paused"] and not returned["ai_armed"]
else:
    request(owner, "/api/operator", {"run_id": run, "authority": "manual", "paused": True})
request(owner, prefix + "/approve", {"approval_ticket": p2["approval_ticket"], "controls": p2["proposal"]}, expect=409)
request(host, prefix + "/turn", {"voice_transcript": "Centre yaw."}, expect=409)
assert request(owner, "/api/view")["authority"] == "manual"
print("PASS: Manual takeover revoked the outstanding proposal and denied subsequent voice turns", flush=True)

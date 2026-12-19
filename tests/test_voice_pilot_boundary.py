import copy
import json
from pathlib import Path
import sys
import unittest

import httpx
from fastapi.responses import JSONResponse

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "runtime"))
from voice_pilot_boundary import MeridianAdapter, VoiceBoundary  # noqa: E402

OWNER = {"Authorization": "Bearer cockpit-test"}
HOST = {"Authorization": "Bearer voice-host-test"}


class FakeBackend:
    def __init__(self):
        self.live = {"authority": "manual", "active": True, "paused": True, "phantom": True,
                     "run_id": "private-run", "epoch": 1, "owner": None, "pending": None,
                     "clock_epoch": 0, "action_sequence": 0}
        self.actions = []
        self.sample = {"observation_id": 44, "t_s": 3.2, "velocity_body_m_s": [1, 2, 3],
                       "attitude_deg": {"roll": 1, "pitch": 2, "yaw": 3, "map": "SECRET"},
                       "fan_rpm": [0, 0, 0, 0], "weight_on_wheels": True,
                       "warning_lamps": ["IMPACT", "PRIVATE STRING", {"SECRET": True}],
                       "stability_mode": "attitude", "gnss_xy_m": [1, 2],
                       "world": "MAP", "objective": {"text": "SECRET OBJECTIVE"},
                       "configuration": {"token": "SECRET TOKEN"},
                       "mission": {"destination": [1, 2]}, "rendering_truth": "SECRET POSE",
                       "events": ["SECRET SCRIPT"], "scripts": ["SECRET"], "other_players": [111],
                       "debug": {"secret": True}}

    def state(self):
        return dict(self.live)

    async def arm(self, run, epoch, name):
        assert (run, epoch) == (self.live["run_id"], self.live["epoch"])
        self.live.update(owner=name, epoch=epoch+1)

    async def manual(self, run):
        assert self.live["run_id"] == run
        self.live.update(authority="manual", owner=None, paused=True, epoch=self.live["epoch"]+1)

    def observe(self):
        return copy.deepcopy(self.sample)

    def submit(self, seat, observation_id, controls):
        assert seat == (self.live["run_id"], self.live["epoch"], self.live["owner"])
        assert observation_id == self.sample["observation_id"]
        self.actions.append(dict(controls))
        self.live["action_sequence"] += 1


class Wire(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        inner_calls = self.inner_calls = []

        async def inner(scope, receive, send):
            inner_calls.append(scope.get("path"))
            await JSONResponse({"world": "protected test fixture"})(scope, receive, send)

        self.backend = FakeBackend()
        self.now = 10.0
        self.boundary = VoiceBoundary(self.backend, "cockpit-test", "voice-host-test", clock=lambda: self.now)
        self.client = httpx.AsyncClient(transport=httpx.ASGITransport(app=self.boundary.wrap(inner)), base_url="http://localhost")

    async def asyncTearDown(self):
        await self.client.aclose()

    async def post(self, suffix, body, auth=HOST):
        return await self.client.post("/api/voice-seat/" + suffix, json=body, headers=auth)

    async def armed(self):
        self.backend.live["authority"] = "colin"
        r = await self.post("arm", {}, OWNER)
        self.assertEqual(r.status_code, 200, r.text)
        self.backend.live.update(paused=False, clock_epoch=1)

    async def turn(self):
        r = await self.post("turn", {"voice_transcript": "Set yaw to centre."})
        self.assertEqual(r.status_code, 200, r.text)
        return r.json()

    async def propose(self):
        t = await self.turn()
        r = await self.post("proposal", {"ticket": t["ticket"], "controls": {"yaw": 0}})
        self.assertEqual(r.status_code, 200, r.text)
        return r.json()

    async def test_default_deny_and_commands_are_owner_only(self):
        targets = ("/", "/login", "/api/view", "/api/observe", "/api/world", "/api/memory", "/api/runs",
                   "/api/action", "/api/operator", "/api/mission", "/api/objective", "/api/pilot/status",
                   "/api/pilot/command", "/api/pilot/handover", "/api/pilot/openai-decision",
                   "/mcp", "/mcp/", "/api/native/permissions", "/api/harbour/action",
                   "/api/voice-seat/unknown", "/api/voice-seat/turn/", "/api/voice-seat/turn?x=1",
                   "/api/voice-seat/arm", "/api/voice-seat/approve", "/api/voice-seat/disarm")
        for path in targets:
            for method in ("GET", "POST"):
                with self.subTest(path=path, method=method):
                    r = await self.client.request(method, path, headers=HOST)
                    self.assertEqual(r.status_code, 403, r.text)
        r = await self.client.get("/api/view", headers=[*HOST.items(), *OWNER.items(), ("cookie", "owner=true")])
        self.assertEqual(r.status_code, 403)
        self.assertEqual(self.inner_calls, [])
        for path in ("/mcp", "/api/pilot/command", "/api/pilot/handover", "/api/pilot/openai-decision"):
            self.assertEqual((await self.client.post(path, json={}, headers=OWNER)).status_code, 403)
        r = await self.client.get("/api/world", headers=OWNER)
        self.assertEqual(r.status_code, 200, "Separate human view is unchanged")

    async def test_projection_does_not_forward_top_level_nested_or_string_leaks(self):
        await self.armed()
        result = await self.turn()
        self.assertEqual(set(result), {"ticket", "model_input"})
        self.assertEqual(result["model_input"], {"voice_transcript": "Set yaw to centre.", "instruments": {
            "t_s": 3.2, "velocity_body_m_s": [1, 2, 3], "fan_rpm": [0, 0, 0, 0], "weight_on_wheels": True,
            "attitude_deg": {"roll": 1, "pitch": 2, "yaw": 3}, "stability_mode": "attitude", "warning_lamps": ["IMPACT"]}})
        self.assertEqual(self.inner_calls, [])

    async def test_owner_approves_exact_one_and_ticket_is_single_use(self):
        await self.armed()
        p = await self.propose()
        self.assertEqual(self.backend.actions, [])
        body = {"approval_ticket": p["approval_ticket"], "controls": p["proposal"]}
        self.assertEqual((await self.post("approve", body)).status_code, 403)
        self.assertEqual((await self.post("approve", body, OWNER)).status_code, 200)
        self.assertEqual((await self.post("approve", body, OWNER)).status_code, 409)
        self.assertEqual(self.backend.actions, [{"yaw": 0.0}])

    async def test_approval_must_match_exact_proposal_and_never_retry(self):
        await self.armed()
        p = await self.propose()
        approval = {"approval_ticket": p["approval_ticket"], "controls": {"yaw": .1}}
        self.assertEqual((await self.post("approve", approval, OWNER)).status_code, 409)
        approval["controls"] = p["proposal"]
        self.assertEqual((await self.post("approve", approval, OWNER)).status_code, 409)
        self.assertEqual(self.backend.actions, [])

    async def test_authority_changes_revoke_queued_proposal(self):
        for key, val in (("authority", "manual"), ("epoch", 500), ("run_id", "another-flight"),
                         ("paused", True), ("clock_epoch", 50), ("action_sequence", 50), ("active", False)):
            with self.subTest(change=key):
                baseline = dict(self.backend.live)
                await self.armed()
                p = await self.propose()
                self.backend.live[key] = val
                self.assertEqual((await self.post("approve", {"approval_ticket": p["approval_ticket"], "controls": p["proposal"]}, OWNER)).status_code, 409)
                self.assertEqual(self.backend.actions, [])
                self.backend.live = baseline

    async def test_old_or_executable_or_non_numeric_or_scope_widening_payloads_refused(self):
        await self.armed()
        for controls in ({"script": "move"}, {"stability_mode": "off"}, {"waypoint": [1, 2]},
                         {"yaw": True}, {"pitch": 1.00001}, {"roll": "0"}, {"collective": -0.1},
                         {"engine": 1}, {"pti": {"duration_s": 4}}, {"boost": 1}, ["yaw", 0]):
            with self.subTest(controls=controls):
                t = await self.turn()
                self.assertEqual((await self.post("proposal", {"ticket": t["ticket"], "controls": controls})).status_code, 409)
        for value in ("NaN", "Infinity", "0,\"yaw\":1", '"'+("a"*5000)+'"'):
            t = await self.turn()
            raw = '{"ticket":' + json.dumps(t["ticket"]) + ',"controls":{"yaw":' + value + '}}'
            r = await self.client.post("/api/voice-seat/proposal", content=raw, headers=HOST)
            self.assertEqual(r.status_code, 409)
        p = await self.propose()
        self.now += 12
        self.assertEqual((await self.post("approve", {"approval_ticket": p["approval_ticket"], "controls": p["proposal"]}, OWNER)).status_code, 409)
        self.assertEqual(self.backend.actions, [])

    async def test_manual_on_start_and_explicit_disarm_revokes(self):
        self.assertEqual((await self.post("arm", {}, OWNER)).status_code, 409)
        self.assertEqual((await self.post("turn", {"voice_transcript": "begin"})).status_code, 409)
        await self.armed()
        p = await self.propose()
        r = await self.post("disarm", {}, OWNER)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(self.backend.live["authority"], "manual")
        self.assertTrue(self.backend.live["paused"])
        r = await self.post("approve", {"approval_ticket": p["approval_ticket"], "controls": p["proposal"]}, OWNER)
        self.assertEqual(r.status_code, 409)
        self.assertEqual(self.backend.actions, [])


if __name__ == "__main__":
    unittest.main()

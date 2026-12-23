import copy
import hashlib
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

    async def prepare(self,run):
        assert run==self.live["run_id"]
        self.live.update(authority="colin",paused=True,epoch=self.live["epoch"]+1)
        self.live["clock_epoch"]+=1

    async def resume(self,run):
        assert run==self.live["run_id"]
        self.live.update(paused=False,clock_epoch=self.live["clock_epoch"]+1)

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

    async def command_body(self, controls=None):
        t = await self.turn()
        return {"ticket": t["ticket"], "controls": {"yaw": 0} if controls is None else controls}

    async def test_default_deny_and_commands_are_owner_only(self):
        targets = ("/", "/login", "/api/view", "/api/observe", "/api/world", "/api/memory", "/api/runs",
                   "/api/action", "/api/operator", "/api/mission", "/api/objective", "/api/pilot/status",
                   "/api/pilot/command", "/api/pilot/handover", "/api/pilot/openai-decision",
                   "/mcp", "/mcp/", "/api/native/permissions", "/api/harbour/action",
                   "/api/voice-seat/unknown", "/api/voice-seat/turn/", "/api/voice-seat/turn?x=1",
                   "/api/voice-seat/arm", "/api/voice-seat/proposal", "/api/voice-seat/approve", "/api/voice-seat/disarm")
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

    async def test_parked_host_can_neither_claim_the_seat_nor_send_flight_controls(self):
        origin="https://pilot-test.ukwest.cloudapp.azure.com"
        separate={"Authorization":"Bearer parked-control-fixture"}
        b=VoiceBoundary(self.backend,"cockpit-test","voice-host-test", public_origin=origin,
                        parked_host_sha256=hashlib.sha256(separate["Authorization"].encode()).hexdigest())
        async def inner(*_): self.fail("parked host escaped boundary")
        self.backend.sample["airspeed_m_s"] = 0.04
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=b.wrap(inner)),base_url=origin) as c:
            async def post(path,body,headers=separate):
                return await c.post("/api/voice-seat/"+path,json=body,headers=headers)
            self.backend.live.update(paused=False)
            self.assertEqual((await post("toggle",{})).status_code,403)
            self.assertEqual((await post("turn",{"voice_transcript":"Deploy wings"})).status_code,409)
            self.assertEqual((await post("observe-grant",{},OWNER)).status_code,200)
            self.assertEqual((await post("instruments",{})).status_code,200)
            grant={"run_id":"private-run","epoch":1,"authority":"colin"}
            self.assertEqual((await post("toggle",grant,OWNER)).status_code,200)
            for ctl, expected in (({"collective":0.8},409),({"wing":"deploy"},200)):
                r=await post("turn",{"voice_transcript":"Deploy wings"})
                self.assertEqual(r.status_code,200)
                self.assertEqual((await post("execute",{"ticket":r.json()["ticket"],"controls":ctl})).status_code,expected)
            r=await post("turn",{"voice_transcript":"Stow wings"})
            takeback={"run_id":"private-run","epoch":self.backend.live["epoch"],"authority":"manual"}
            self.assertEqual((await post("toggle",takeback,OWNER)).status_code,200)
            self.assertEqual((await post("execute",{"ticket":r.json()["ticket"],"controls":{"wing":"stow"}})).status_code,409)
        self.assertEqual(self.backend.actions,[{"wing":"deploy"}])

    async def test_wings_parked_only_with_explicit_seat_and_one_fresh_turn(self):
        self.backend.sample.update(airspeed_m_s=0.04, wing_state={"left": "stowed", "right": "locked", "debug": "SECRET"})
        self.assertEqual((await self.post("turn", {"voice_transcript": "Deploy wings."})).status_code,409)
        await self.armed()
        r = await self.post("turn", {"voice_transcript": "Deploy wings."})
        self.assertEqual(r.status_code,200)
        self.assertEqual(r.json()["model_input"]["instruments"]["wing_state"],{"left": "stowed", "right": "locked"})
        body={"ticket":r.json()["ticket"],"controls":{"wing":"deploy"}}
        self.assertEqual((await self.post("execute",body)).status_code,200)
        self.assertEqual((await self.post("execute",body)).status_code,409)
        for bad in ({"wing":"drop"}, {"wing":"deploy","collective":0.5}):
            self.assertEqual((await self.post("execute",await self.command_body(bad))).status_code,409)
        self.backend.sample["weight_on_wheels"]=False
        self.assertEqual((await self.post("execute",await self.command_body({"wing":"stow"}))).status_code,409)
        self.assertEqual(self.backend.actions,[{"wing":"deploy"}])

    async def test_two_spoken_commands_execute_once_without_another_owner_tap(self):
        await self.armed()
        for controls in ({"pitch": .02, "yaw": 0}, {"pitch": 0, "roll": -.02}):
            body = await self.command_body(controls)
            before = len(self.backend.actions)
            self.assertEqual((await self.post("execute", body, OWNER)).status_code, 403)
            self.assertEqual(len(self.backend.actions), before)
            self.assertEqual((await self.post("execute", body)).status_code, 200)
            self.assertEqual((await self.post("execute", body)).status_code, 409)
            self.assertEqual(self.backend.actions[-1], controls)
            self.backend.sample["observation_id"] += 1
        self.assertEqual(len(self.backend.actions), 2)

    async def test_blank_or_empty_command_never_writes(self):
        await self.armed()
        self.assertEqual((await self.post("turn", {"voice_transcript": "   "})).status_code, 409)
        self.assertEqual((await self.post("execute", {"controls": {"yaw": 0}})).status_code, 409)
        r = await self.post("execute", await self.command_body({}))
        self.assertEqual(r.status_code, 200)
        self.assertFalse(r.json()["accepted"])
        self.assertEqual(self.backend.actions, [])

    async def test_authority_changes_revoke_in_flight_command(self):
        for key, val in (("authority", "manual"), ("epoch", 500), ("run_id", "another-flight"),
                         ("paused", True), ("clock_epoch", 50), ("action_sequence", 50), ("active", False)):
            with self.subTest(change=key):
                baseline = dict(self.backend.live)
                await self.armed()
                p = await self.command_body()
                self.backend.live[key] = val
                self.assertEqual((await self.post("execute", p)).status_code, 409)
                self.assertEqual(self.backend.actions, [])
                self.backend.live = baseline

    async def test_old_or_executable_or_non_numeric_or_scope_widening_payloads_refused(self):
        await self.armed()
        for controls in ({"script": "move"}, {"stability_mode": "off"}, {"waypoint": [1, 2]},
                         {"yaw": True}, {"pitch": 1.00001}, {"roll": "0"}, {"collective": -0.1},
                         {"engine": 1}, {"pti": {"duration_s": 4}}, {"boost": 1}, ["yaw", 0]):
            with self.subTest(controls=controls):
                t = await self.turn()
                self.assertEqual((await self.post("execute", {"ticket": t["ticket"], "controls": controls})).status_code, 409)
        for value in ("NaN", "Infinity", "0,\"yaw\":1", '"'+("a"*5000)+'"'):
            t = await self.turn()
            raw = '{"ticket":' + json.dumps(t["ticket"]) + ',"controls":{"yaw":' + value + '}}'
            r = await self.client.post("/api/voice-seat/execute", content=raw, headers=HOST)
            self.assertEqual(r.status_code, 409)
        p = await self.command_body()
        self.now += 12
        self.assertEqual((await self.post("execute", p)).status_code, 409)
        self.assertEqual(self.backend.actions, [])

    async def test_owner_can_grant_only_instruments_in_manual(self):
        self.assertEqual((await self.post("instruments", {})).status_code, 409)
        self.assertEqual((await self.post("observe-grant", {})).status_code, 403)
        self.assertEqual((await self.post("observe-grant", {}, OWNER)).status_code, 200)
        info = await self.post("instruments", {})
        self.assertEqual(info.status_code, 200)
        self.assertEqual(set(info.json()), {"instruments"})
        self.assertEqual(info.json()["instruments"]["t_s"], 3.2)
        self.assertNotIn("gnss_xy_m", info.json()["instruments"])
        self.assertEqual((await self.post("turn", {"voice_transcript": "Centre yaw."})).status_code, 409)
        self.now += 90.
        self.assertEqual((await self.post("instruments", {})).status_code, 409)
        self.assertEqual((await self.post("observe-grant", {}, OWNER)).status_code, 200)
        self.backend.live["run_id"] = "different-run"
        self.assertEqual((await self.post("instruments", {})).status_code, 409)
        self.assertEqual(self.backend.actions, [])

    async def test_retry_and_clock_change_drop_waiting_immediately(self):
        for field, value in (("run_id", "retry"), ("epoch", 2), ("clock_epoch", 3)):
            with self.subTest(field=field):
                self.assertEqual((await self.post("observe-grant", {}, OWNER)).status_code, 200)
                self.assertEqual((await self.post("instruments", {})).status_code, 200)
                self.backend.live[field] = value
                status = (await self.post("ui-status", {}, OWNER)).json()
                self.assertFalse(status["reading"])
                self.assertFalse(status["linked"])
                self.assertEqual((await self.post("instruments", {})).status_code, 409)
        self.assertFalse(self.backend.actions)

    async def test_new_share_requires_new_read_and_link_lapse_allows_reshare(self):
        async def ui():
            return (await self.post("ui-status", {}, OWNER)).json()
        status = await ui()
        binding = {k: status[k] for k in ("run_id", "epoch", "clock_epoch")}
        offer = dict(run_id=status["run_id"], epoch=status["epoch"], authority="colin")
        self.assertEqual((await self.post("observe-grant", binding, OWNER)).status_code, 200)
        self.assertFalse((await ui())["can_reshare"])
        self.now += 15
        self.assertTrue((await ui())["can_reshare"])
        self.assertEqual((await self.post("instruments", {})).status_code, 200)
        self.assertTrue((await ui())["linked"])
        self.assertEqual((await self.post("observe-grant", binding, OWNER)).status_code, 200)
        self.assertFalse((await ui())["linked"])
        self.assertEqual((await self.post("toggle", offer, OWNER)).status_code, 409)
        self.assertEqual((await self.post("instruments", {})).status_code, 200)
        self.now += 15
        self.assertTrue((await ui())["can_reshare"])
        self.assertEqual((await self.post("toggle", offer, OWNER)).status_code, 409)
        self.now += 74
        self.assertEqual((await self.post("instruments", {})).status_code, 200)
        self.now += 1
        self.assertFalse((await ui())["linked"])
        self.assertFalse((await ui())["reading"])
        self.assertEqual((await self.post("toggle", offer, OWNER)).status_code, 409)
        for field in binding:
            stale = {**binding, field: "previous" if field == "run_id" else 40}
            self.assertEqual((await self.post("observe-grant", stale, OWNER)).status_code, 409)
        self.assertFalse((await ui())["reading"])

    async def test_pending_transition_suspends_grant_without_clearing_it(self):
        self.assertEqual((await self.post("observe-grant", {}, OWNER)).status_code, 200)
        self.assertEqual((await self.post("instruments", {})).status_code, 200)
        grant = self.boundary.read_grant
        read = self.boundary.last_read
        self.backend.live["pending"] = "fixture-transition"

        status = (await self.post("ui-status", {}, OWNER)).json()
        self.assertFalse(status["reading"] or status["linked"] or status["can_reshare"])
        self.assertEqual((await self.post("observe-grant", {}, OWNER)).status_code, 409)
        self.assertEqual((await self.post("instruments", {})).status_code, 409)
        offer = dict(run_id="private-run", epoch=1, authority="colin")
        self.assertEqual((await self.post("toggle", offer, OWNER)).status_code, 409)
        self.assertIs(self.boundary.read_grant, grant)
        self.assertIs(self.boundary.last_read, read)

        self.backend.live["pending"] = None
        self.assertTrue((await self.post("ui-status", {}, OWNER)).json()["linked"])
        self.assertTrue((await self.post("toggle", offer, OWNER)).json()["ai_armed"])

    async def test_pending_transition_cannot_extend_grant_or_link(self):
        self.assertEqual((await self.post("observe-grant", {}, OWNER)).status_code, 200)
        self.assertEqual((await self.post("instruments", {})).status_code, 200)
        self.backend.live["pending"] = "fixture-transition"
        self.now += 15
        self.assertFalse((await self.post("ui-status", {}, OWNER)).json()["linked"])
        self.backend.live["pending"] = None
        status = (await self.post("ui-status", {}, OWNER)).json()
        self.assertTrue(status["reading"] and status["can_reshare"])
        self.assertFalse(status["linked"])

        self.backend.live["pending"] = "fixture-transition"
        self.now += 75
        self.assertFalse((await self.post("ui-status", {}, OWNER)).json()["reading"])
        self.backend.live["pending"] = None
        self.assertEqual((await self.post("instruments", {})).status_code, 409)
        self.assertIsNone(self.boundary.read_grant)

    async def test_run_changes_while_host_reads_cannot_link_next_flight(self):
        await self.post("observe-grant", {}, OWNER)
        observe = self.backend.observe
        def changing():
            sample = observe()
            self.backend.live["run_id"] = "next"
            return sample
        self.backend.observe = changing
        self.assertEqual((await self.post("instruments", {})).status_code, 409)
        status = (await self.post("ui-status", {}, OWNER)).json()
        self.assertFalse(status["linked"] or status["reading"])

    async def test_repeated_owner_handover_and_retry_reject_old_work(self):
        previous_offer = None
        for run in ("first", "first", "retry"):
            if self.backend.live["run_id"] != run:
                self.backend.live.update(run_id=run, epoch=1, clock_epoch=0)
            self.backend.live["paused"] = False
            self.assertEqual((await self.post("instruments", {})).status_code, 409)
            self.assertEqual((await self.post("observe-grant", {}, OWNER)).status_code, 200)
            offer = dict(run_id=run, epoch=self.backend.live["epoch"], authority="colin")
            self.assertEqual((await self.post("toggle", offer, OWNER)).status_code, 409)
            self.assertEqual((await self.post("instruments", {})).status_code, 200)
            if previous_offer:
                self.assertEqual((await self.post("toggle", previous_offer, OWNER)).status_code, 409)
            granted = (await self.post("toggle", offer, OWNER)).json()
            self.assertTrue(granted["ai_armed"])
            self.assertFalse(granted["paused"])
            ticket = await self.command_body()
            self.now += 1
            back = dict(run_id=run, epoch=granted["epoch"], authority="manual")
            taken = (await self.post("toggle", back, OWNER)).json()
            self.assertTrue(taken["paused"])
            self.assertEqual(taken["authority"], "manual")
            self.assertFalse(taken["reading"] or taken["linked"] or taken["ai_armed"])
            self.assertEqual((await self.post("execute", ticket)).status_code, 409)
            self.assertFalse(self.backend.actions)
            previous_offer = offer

    async def test_azure_uses_direct_host_and_exact_origin(self):
        origin = "https://pilot-test.ukwest.cloudapp.azure.com"
        async def inner(*_):
            self.fail("boundary request escaped into the cockpit")
        wrapper = VoiceBoundary(self.backend, "cockpit-test", "voice-host-test", public_origin=origin).wrap(inner)
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=wrapper), base_url=origin) as azure:
            path = "/api/voice-seat/observe-grant"
            for headers in ({"Host":"wrong.ukwest.cloudapp.azure.com","X-Forwarded-Host":origin[8:]},
                            {"Origin":"https://wrong.ukwest.cloudapp.azure.com"},
                            {"Origin":"null"}):
                self.assertEqual((await azure.post(path,json={},headers={**OWNER,**headers})).status_code,403)
            self.assertEqual((await azure.post(path,json={},headers={**OWNER,"Origin":origin})).status_code,200)
            self.assertEqual((await azure.post("/api/voice-seat/instruments",json={},headers=HOST)).status_code,200)
            self.assertEqual((await azure.get("/api/world",headers=HOST)).status_code,403)
            self.assertEqual((await azure.post("/api/voice-seat/arm",json={},headers=HOST)).status_code,403)

    async def test_third_button_takes_real_authority_and_takeback_needs_no_link(self):
        self.backend.live["paused"]=False
        offer={"run_id":"private-run","epoch":1,"authority":"colin"}
        self.assertEqual((await self.post("toggle",offer,OWNER)).status_code,409)
        self.assertEqual((await self.post("observe-grant",{},OWNER)).status_code,200)
        self.assertEqual((await self.post("instruments",{},HOST)).status_code,200)
        self.assertEqual((await self.post("toggle",offer,HOST)).status_code,403)
        granted=await self.post("toggle",offer,OWNER)
        self.assertEqual(granted.status_code,200,granted.text)
        self.assertTrue(granted.json()["ai_armed"])
        self.assertFalse(granted.json()["paused"],"Originally running sim resumes only after seat assigned")
        self.assertEqual(self.backend.actions,[])
        p=await self.command_body()
        self.now+=2  # Take back before the command ticket expires.
        back={"run_id":"private-run","epoch":granted.json()["epoch"],"authority":"manual"}
        taken=await self.post("toggle",back,OWNER)
        self.assertEqual(taken.status_code,200,taken.text)
        self.assertEqual(taken.json()["authority"],"manual")
        self.assertTrue(taken.json()["paused"])
        self.assertEqual((await self.post("execute", p)).status_code,409)
        self.assertFalse(self.backend.actions)

    async def test_paired_reader_is_external_read_only_and_one_use(self):
        origin = "https://pilot-test.ukwest.cloudapp.azure.com"
        key = "Bearer test-reader-separate-from-host-and-owner"
        digest = hashlib.sha256(key.encode()).hexdigest()
        read = {"Authorization": key}
        async def inner(*_):
            self.fail("paired reader escaped its own boundary")
        boundary = VoiceBoundary(self.backend, "cockpit-test", "voice-host-test",
                                 public_origin=origin, clock=lambda:self.now,
                                 instrument_reader_sha256=digest)
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=boundary.wrap(inner)),base_url=origin) as client:
            base = "/api/voice-seat/"
            self.assertEqual((await client.post(base+"paired-instruments",json={},headers=read)).status_code,409)
            self.assertEqual((await client.post(base+"observe-grant",json={},headers=OWNER)).status_code,200)
            for path in ("/api/world","/api/view","/api/action",base+"instruments",base+"turn",base+"execute",base+"toggle",base+"observe-grant"):
                self.assertEqual((await client.post(path,json={},headers=read)).status_code,403)
            self.assertEqual((await client.post(base+"paired-instruments",json={},headers={**read,"Host":"bad.example"})).status_code,403)
            self.assertEqual((await client.post(base+"paired-instruments",json={},headers=HOST)).status_code,403)
            payload = await client.post(base+"paired-instruments",json={},headers=read)
            self.assertEqual(payload.status_code,200,payload.text)
            self.assertEqual(set(payload.json()),{"instruments"})
            self.assertNotIn("gnss_xy_m",payload.json()["instruments"])
            self.assertEqual((await client.post(base+"paired-instruments",json={},headers=read)).status_code,409)
            ui = (await client.post(base+"ui-status",json={},headers=OWNER)).json()
            self.assertFalse(ui["linked"])
            self.assertTrue(ui["instrument_delivered"])
            self.backend.live["clock_epoch"] += 1
            ui = (await client.post(base+"ui-status",json={},headers=OWNER)).json()
            self.assertFalse(ui["instrument_delivered"])
            self.assertEqual((await client.post(base+"paired-instruments",json={},headers=read)).status_code,409)
            self.assertEqual(self.backend.live["authority"],"manual")
            self.assertEqual(self.backend.actions,[])

    async def test_browser_cookie_requires_exact_azure_origin_and_no_bearer(self):
        origin="https://pilot-test.ukwest.cloudapp.azure.com"
        async def inner(*_):
            self.fail("boundary request escaped into the cockpit")
        wrap=VoiceBoundary(self.backend,"cockpit-test","voice-host-test",public_origin=origin,
                           browser_authorized=lambda h,c:c.get("vtx_session")=="own").wrap(inner)
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=wrap),base_url=origin) as c:
            path="/api/voice-seat/observe-grant"
            cookie={"Cookie":"vtx_session=own"}
            self.assertEqual((await c.post(path,json={},headers=cookie)).status_code,403)
            self.assertEqual((await c.post(path,json={},headers={**cookie,"Origin":origin})).status_code,200)
            self.assertEqual((await c.post(path,json={},headers={**cookie,"Origin":origin,**HOST})).status_code,403)

    async def test_manual_on_start_and_explicit_disarm_revokes(self):
        self.assertEqual((await self.post("arm", {}, OWNER)).status_code, 409)
        self.assertEqual((await self.post("turn", {"voice_transcript": "begin"})).status_code, 409)
        await self.armed()
        p = await self.command_body()
        r = await self.post("disarm", {}, OWNER)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(self.backend.live["authority"], "manual")
        self.assertTrue(self.backend.live["paused"])
        r = await self.post("execute", p)
        self.assertEqual(r.status_code, 409)
        self.assertEqual(self.backend.actions, [])


if __name__ == "__main__":
    unittest.main()

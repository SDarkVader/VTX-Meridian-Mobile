"""Offline gate for Mobile Manual control admission and pinned R10 lift."""
import json, math, sys, tempfile
from vtx.live_server import Laboratory, Mission, parse_action

plan = json.loads(sys.stdin.read())

def gate(cold):
    with tempfile.TemporaryDirectory(prefix="vtx-vtol-test-") as folder:
        lab = Laboratory(data_root=folder)
        assert not lab.active and not lab.action_log and lab.authority == "manual"
        dep = list(lab.world.default_departure)
        lab.start(Mission(**(plan["start"] if cold else plan["sortie"]),
                          departure=dep, destination=[dep[0]+60,dep[1]]))
        a = lab.aircraft
        assert lab.active and lab.authority == "manual" and not lab.action_log
        assert a.fcc.cmd["engine"] == (0 if cold else 1)
        assert all(a.fcc.cmd[k]==0 for k in ("pitch","roll","yaw","collective"))
        z0=float(a.data.qpos[2])
        def ticks(n):
            for _ in range(n):
                lab.integrate()
                assert not a.crashed, "Phantom crashed"
                assert not lab.pilot_owner and lab.authority == "manual"
                assert abs(a.R()[2,0]) < math.sin(math.radians(20)), "Pitch departure"
        def issue(patch):
            receipt=lab.accept_action(parse_action(dict(schema="phantom-fbw-1",authority="manual",
                   expected_run_id=lab.run_id, observation_id=lab.sensor_observation()["observation_id"],
                   reason="offline Mobile VTOL acceptance", **patch)))
            assert receipt["accepted"]
            row=lab.action_log[-1]
            for _ in range(40):
                if row.get("applied"): break
                ticks(1)
            assert row.get("applied"), "Action accepted but never applied"
            return receipt["sequence"]
        ticks(400)
        if cold:
            engine=issue(plan["engine"])
            assert a.fcc.cmd["engine"]==1 and a.fcc.cmd["collective"]==0
        ticks(40)
        lift=issue(plan["lift"])
        assert not cold or engine < lift
        ticks(1600)
        delta=float(a.data.qpos[2])-z0
        assert a.fcc.last["collective_applied"]==plan["lift"]["collective"]
        assert a.fcc.cmd["engine"]==1 and a.airborne and delta>1.5, f"No sustained lift: {delta:.3f} m"
        print(f"PASS {'cold + Engine On' if cold else 'powered reference'}: Manual, applied Collective, climb {delta:.3f} m")
        lab.active=False

gate(False)
gate(True)

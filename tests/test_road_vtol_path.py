"""Regression for actually sequenced Mobile Road → VTOL in the offline R10 lab."""
import math
import tempfile
from vtx.live_server import Laboratory, Mission, parse_action
from pocket_propulsion_interlock import install_mobile_propulsion_interlock

def check(engine_before_geometry):
    with tempfile.TemporaryDirectory(prefix="vtx-mobile-road-gate-") as data:
        lab=Laboratory(data_root=data)
        dep=list(lab.world.default_departure)
        lab.start(Mission(authority="manual",airframe_variant="phantom-a10d",
            departure=dep,destination=[dep[0]+60,dep[1]],
            phantom={"start_configuration":"road","engines_running":False}))
        a=lab.aircraft
        def step(seconds):
            for _ in range(round(seconds*400)):
                lab.integrate()
                assert not a.crashed, a.events[-3:]
                assert lab.authority == "manual" and not lab.pilot_owner
        def send(**patch):
            obs=lab.sensor_observation()
            assert lab.accept_action(parse_action(dict(schema="phantom-fbw-1",authority="manual",
                expected_run_id=lab.run_id,observation_id=obs["observation_id"],
                reason="offline exact-order regression",**patch)))["accepted"]
            step(.06)
            assert lab.action_log[-1]["applied"]
        step(2)
        assert not lab.action_log and a.fcc.cmd["engine"]==0
        send(collective=.73,wheel_drive=[1.]*4,booster_throttle=[1.]*2)
        assert a.fcc.cmd["collective"]==0 and not any(a.fcc.cmd["wheel_drive"]+a.fcc.cmd["booster_throttle"])
        assert sum(s["thrust_n"] for s in a.fan_state)<1 and not a.airborne
        if engine_before_geometry:
            send(engine=1)
            assert a.fcc.cmd["engine"]==1 and a.fcc.cmd["collective"]==0
        send(leg_extension_m=[.52]*4,pod_tilt_deg=[90.]*4,collective=.73)
        assert a.fcc.cmd["pod_tilt_deg"]==[0.]*4 and a.fcc.cmd["collective"]==0
        step(2)
        assert a.fcc.cmd["pod_tilt_deg"]==[0.]*4 and a.fcc.cmd["collective"]==0
        send(pod_tilt_deg=[90.]*4)
        send(collective=.73)
        assert a.fcc.cmd["collective"]==0
        step(2)
        assert min(abs(a.joint("pod_"+k)[0]) for k in ("FL","FR","RL","RR"))>=math.radians(85)
        assert a.fcc.cmd["collective"]==0
        if not engine_before_geometry:
            assert a.fcc.cmd["engine"]==0 and sum(s["thrust_n"] for s in a.fan_state)<1
            send(engine=1)
            assert a.fcc.cmd["engine"]==1 and a.fcc.cmd["collective"]==0
        z0=float(a.data.qpos[2])
        send(collective=.84)
        step(4)
        dz=float(a.data.qpos[2])-z0
        assert a.fcc.last["collective_applied"]==.84 and a.airborne and dz>1.5, dz
        assert abs(a.R()[2,0])<math.sin(math.radians(20))
        print(f"PASS Manual Road → VTOL (Engine On {'before' if engine_before_geometry else 'after'} configuration): early inputs discarded, climb {dz:.3f} m")
        assert a.fcc.cmd["engine"]==1
        send(roll=.20)
        row = lab.action_log[-1]
        assert row["issued"]["roll"]==.20 and "engine" not in row["issued"], row
        assert a.fcc.cmd["roll"]==.20 and a.fcc.cmd["engine"]==1
        step(.20)
        send(roll=0.)
        assert a.fcc.cmd["engine"]==1 and a.fcc.cmd["roll"]==0.0
        print("PASS Manual Roll spans scheduled plant application without an Engine write")
        lab.active=False

if __name__=="__main__":
    install_mobile_propulsion_interlock()
    check(False)
    check(True)

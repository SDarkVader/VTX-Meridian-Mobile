import json
import tempfile
from fastapi import HTTPException
from vtx.live_server import Laboratory, Mission, parse_action
from pocket_propulsion_interlock import install_mobile_propulsion_interlock

def main():
    install_mobile_propulsion_interlock()
    import sys
    clock=json.load(sys.stdin)
    assert clock=={"start":1,"retry":1},clock
    records=[]
    with tempfile.TemporaryDirectory(prefix="vtx-retry-matrix-") as d:
        lab=Laboratory(data_root=d)
        x,y=lab.world.default_departure
        seen=set()

        def step(n=36):
            for _ in range(n): lab.integrate()
            assert lab.active and not lab.aircraft.crashed and not lab.paused
            assert lab.authority=="manual" and not lab.pilot_owner

        def payload(fields, run=None):
            return parse_action(dict(schema="phantom-fbw-1",authority="manual",
              expected_run_id=run or lab.run_id,observation_id=lab.sensor_observation()["observation_id"],
              reason="isolated repeated Retry controls",**fields))

        def send(**fields):
            assert lab.accept_action(payload(fields))["accepted"]
            step()
            assert lab.action_log[-1]["applied"]
            return lab.aircraft.fcc.cmd

        for mode in ("road","vtol"):
            previous=None
            for k in range(4):
                if not k:
                    lab.start(Mission(authority="manual",airframe_variant="phantom-a10d",
                        departure=[x,y], destination=[x+(60 if mode=="road" else 85),y],
                        time_scale=clock["start"], phantom={"start_configuration":mode,"engines_running":False}))
                else:
                    lab.retry(dict(expected_previous_run_id=previous,authority="manual",time_scale=clock["retry"],stability_assist=0.))
                step()
                a=lab.aircraft
                assert lab.run_id not in seen
                seen.add(lab.run_id)
                assert a.start_configuration==mode and lab.time_scale==1.0
                assert not lab.action_log
                assert all(a.fcc.cmd[f]==0 for f in ("engine","collective","roll","pitch","yaw"))
                if previous:
                    try: lab.accept_action(payload(dict(engine=1,roll=.66),previous))
                    except HTTPException as e: assert e.status_code==409 and "Flight changed" in e.detail
                    else: raise AssertionError("Previous sortie input was accepted")
                    assert not lab.action_log
                cold=send(roll=.2, collective=.3, booster_throttle=[.1,.1],canard_fold="deployed")
                assert cold["roll"]==cold["collective"]==0 and cold["booster_throttle"]==[0,0]
                assert cold["canard_fold"]=="deployed"
                if k%2:
                    assert send(wing="deploy")["wing"]=="deploy"
                    assert send(wing="stow")["wing"]=="stow"
                else:
                    assert send(brake=[.6]*4)["brake"]==[.6]*4
                    assert send(brake=[1.]*4)["brake"]==[1.]*4
                assert send(canard_fold="folded")["canard_fold"]=="folded"
                if mode=="road":
                    assert send(pod_tilt_deg=[90.]*4)["pod_tilt_deg"]==[0.]*4
                    assert send(leg_extension_m=[.52]*4)["leg_extension_m"]==[.52]*4
                    step(960)
                    assert send(pod_tilt_deg=[90.]*4)["pod_tilt_deg"]==[90.]*4
                    step(960)
                assert send(engine=1)["engine"]==1
                axis=("roll","pitch","yaw")[k%3]
                assert send(**{axis:.17})[axis]==.17
                assert send(**{axis:0.})[axis]==0
                assert send(collective=.21)["collective"]==.21
                assert send(collective=0.)["engine"]==1
                assert send(engine=0)["engine"]==0
                assert send(roll=.4)["roll"]==0
                record=dict(start=mode,route="Retry" if k else "Start",number=k,axis=axis,speed=lab.time_scale,
                            switch="wing" if k%2 else "brake",applied_rows=sum(row["applied"] for row in lab.action_log))
                records.append(record)
                print(json.dumps(record),flush=True)
                previous=lab.run_id
                lab.stop("Isolated matrix: operator ended sortie")
    print(json.dumps({"sorties":len(records),"retries":sum(r["route"]=="Retry" for r in records),"applied_rows":sum(r["applied_rows"] for r in records)}))

if __name__=="__main__":
    main()

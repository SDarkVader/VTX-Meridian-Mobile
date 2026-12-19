"""Disposable R10 flight-simulator check, no live host or game controls."""
import math
from vtx.world import TestWorld
from pocket_propulsion_interlock import MobilePreviewPhantom, propulsion_action

def check():
    assert propulsion_action({"collective":.8,"wheel_drive":[1]*4,"booster_throttle":[1]*2,
                              "airbrake":"on","stability_mode":"attitude_vs"},0)=={}
    world=TestWorld()
    vehicle=MobilePreviewPhantom(world,"phantom-a10d",start_configuration="vtol",engines_running=False)
    vehicle.spawn(0,0,world.surface_z(0,0))
    def tick(n):
        for _ in range(n):
            vehicle.step()
            assert not vehicle.crashed
    def neutral():
        c=vehicle.fcc.cmd
        return c["collective"]==0 and all(v==0 for v in c["wheel_drive"]+c["booster_throttle"])
    demand=dict(collective=.84,wheel_drive=[1.]*4,booster_throttle=[1.,1.])
    tick(400)
    vehicle.set_command(demand)
    tick(400)
    assert vehicle.fcc.cmd["engine"]==0 and neutral() and not vehicle.airborne
    assert sum(x["thrust_n"] for x in vehicle.fan_state)<1
    vehicle.set_command(dict(engine=1,**demand))
    tick(40)
    assert neutral() and not vehicle.airborne
    vehicle.set_command(dict(collective=.4))
    tick(100)
    assert vehicle.fcc.last["collective_applied"]==.4
    vehicle.set_command(dict(engine=0,**demand))
    tick(100)
    assert vehicle.fcc.cmd["engine"]==0 and neutral()
    assert vehicle.fcc.last["collective_applied"]==0
    vehicle.set_command(demand)
    vehicle.set_command(dict(engine=1))
    tick(100)
    assert neutral() and vehicle.fcc.last["collective_applied"]==0
    print("PASS cold VTOL, command suppression, explicit start, shutdown, and restart without replay")
    road=MobilePreviewPhantom(world,"phantom-a10d",start_configuration="road",engines_running=False)
    road.spawn(0,0,world.surface_z(0,0))
    road.set_command(demand)
    for _ in range(400):
        road.step()
        assert not road.crashed
    assert road.fcc.cmd["engine"]==road.fcc.cmd["collective"]==0
    assert not any(road.fcc.cmd["wheel_drive"]+road.fcc.cmd["booster_throttle"])
    assert sum(x["thrust_n"] for x in road.fan_state)<1
    print("PASS cold Road, no fan thrust or held movement inputs")

if __name__=="__main__":
    check()

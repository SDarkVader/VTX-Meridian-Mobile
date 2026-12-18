"""Opt-in, read-only Nevaldi lift telemetry; no additional solver step."""
from functools import wraps
import math


def project(vehicle):
    if getattr(vehicle,"family",None)!="nevaldi-nv001" or vehicle.report is None:
        return None
    e=vehicle.owner.env
    p=e.profile
    command=[float(x) for x in e.data.ctrl[e.act_lifts]]
    measured=[float(x) for x in e.data.actuator_force[e.act_lifts]]
    if len(command)!=4 or len(measured)!=4:
        return None
    maximum=float(p.max_station_thrust_n)
    if not math.isfinite(maximum) or maximum<=0 or not all(
        math.isfinite(x) and 0<=x<=maximum+.1 for x in command+measured):
        return None
    return dict(schema="nv001-lift-display-v1",mode=str(vehicle.report.mode),
        sampled_t_s=round(float(e.data.time),4),
        station_cmd_n=[round(x,1) for x in command],
        station_out_n=[round(x,1) for x in measured],
        station_position_xyz_m=[list(map(float,s)) for s in p.lift_stations_xyz_m],
        station_max_n=maximum)


def install(module):
    original=module.Session.exchange
    if getattr(original,"_nv_hover_display",False):
        return
    @wraps(original)
    def exchange(self,world,body,**options):
        result=original(self,world,body,**options)
        if body.get("hover_display") is True and result.get("vehicle_family")=="nevaldi-nv001":
            current=self.vehicle
            if current and result.get("generation")==current.generation and not result.get("run_fault"):
                measurement=project(current)
                # Generation and exact stepped time must describe the same returned snapshot.
                t=result.get("observation",{}).get("t_s")
                if measurement and isinstance(t,(int,float)) and abs(t-measurement["sampled_t_s"])<.00011:
                    return dict(result,nv_hover_details=measurement)
        return result
    exchange._nv_hover_display=True
    module.Session.exchange=exchange

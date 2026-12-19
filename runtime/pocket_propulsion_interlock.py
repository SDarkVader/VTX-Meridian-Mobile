"""Opt-in propulsion admission for the isolated Mobile A10-D game preview."""
import math
from vtx.phantom.plant import PhantomAircraft

# Configuration controls and brakes remain available; none of these power the vehicle.
_MOTION = frozenset(("collective", "vertical_speed_m_s", "pitch", "roll", "yaw",
                     "booster_throttle", "wheel_drive", "airbrake", "stability_mode", "pti"))

def propulsion_action(action, engine_before):
    action = dict(action)
    engine = action.get("engine")
    on_before = engine_before > 0
    on_after = on_before if engine is None else engine > 0
    if on_before and on_after:
        return action
    # Throw away, rather than queue, demand while Off and on either transition.
    kept = {name: value for name, value in action.items() if name not in _MOTION}
    if engine is not None and on_before != on_after:
        kept.update(collective=0., vertical_speed_m_s=0., pitch=0., roll=0., yaw=0.,
                    booster_throttle=[0.,0.], wheel_drive=[0.,0.,0.,0.],
                    airbrake="off", stability_mode="attitude")
    return kept


class MobilePreviewPhantom(PhantomAircraft):
    """Pass actual controls untouched when running; no force or power-law changes."""
    def set_command(self, action):
        if self.airframe_variant != "phantom-a10d":
            return super().set_command(action)
        safe = propulsion_action(action, self.fcc.cmd["engine"])
        pods = safe.get("pod_tilt_deg")
        # In a Road-start sortie on the ground, don't rotate up out of the
        # road configuration until the four landing legs actually support it.
        # Reject only the early pod command; never queue or auto-rotate it.
        if (self.start_configuration == "road" and self.support_count() > 0 and
            pods is not None and max(pods) > 45 and
            any(abs(self.joint("pod_"+k)[0]) < math.pi/4 for k in ("FL","FR","RL","RR"))):
            commanded_legs = safe.get("leg_extension_m", self.fcc.cmd["leg_extension_m"])
            actual_legs = [-float(self.joint("leg_"+k)[0]) for k in ("FL","FR","RL","RR")]
            if min(commanded_legs) < .49 or min(actual_legs) < .49:
                safe.pop("pod_tilt_deg")
                self.events.append(dict(event="road_vtol_pods_blocked",
                    t_s=float(self.data.time), reason="Extend and settle landing legs before tilting pods"))
        if (self.start_configuration == "road" and self.support_count() > 0 and
            (safe.get("collective") or 0.) > 0 and
            any(abs(self.joint("pod_"+k)[0]) < math.radians(85) for k in ("FL","FR","RL","RR"))):
            safe.pop("collective")
            self.events.append(dict(event="road_vtol_collective_blocked",
                t_s=float(self.data.time), reason="Settle pods at VTOL angle before applying Collective"))
        if safe:
            return super().set_command(safe)
        return None

def install_mobile_propulsion_interlock():
    # Stock factory resolves this class for new sorties; native and other hosts
    # never invoke this function. No active object or checked-in R10 file edited.
    from vtx.phantom import live
    if live.PhantomAircraft is not PhantomAircraft:
        raise RuntimeError("Unexpected Phantom factory; refusing Mobile interlock")
    live.PhantomAircraft = MobilePreviewPhantom

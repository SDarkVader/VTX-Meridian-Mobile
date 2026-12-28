"""Create an offline 5 ms pose fixture for compare_pocket_motion.mjs.

Run with the pinned simulator src and Mobile runtime on PYTHONPATH.
No live server, AI session, account or network access is involved.
"""

import json
from pathlib import Path
import sys

from vtx.world import TestWorld
from pocket_propulsion_interlock import MobilePreviewPhantom


def sample():
    world = TestWorld()
    aircraft = MobilePreviewPhantom(
        world, "phantom-a10d", start_configuration="road", engines_running=True
    )
    aircraft.spawn(-2600, 0, world.surface_z(-2600, 0))
    aircraft.set_command(dict(engine=1, brake=[0.0] * 4, booster_throttle=[1.0] * 2))
    for step in range(42 * 400 + 1):
        if step:
            aircraft.step()
        if aircraft.crashed:
            raise RuntimeError("Road fixture stopped before the end of the pass")
        if step % 2 == 0:
            f = aircraft.physical_snapshot()
            yield dict(
                t_s=f["t_s"],
                phantom={},
                body_poses={k: f["body_poses"][k] for k in ("airframe", "cabin")},
                mass={"cg_world_m": f["mass"]["cg_world_m"]},
            )


if __name__ == "__main__":
    with Path(sys.argv[1]).open("x", encoding="utf-8") as out:
        json.dump(list(sample()), out)

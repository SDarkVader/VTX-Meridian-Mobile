# Build, fleet and flight gallery

## Run evidence

The [front-page gallery](../README.md) compares the six vehicles in a consistent 16:9 frame. The mobile Phantom is an original live phone capture. The other mobile images are cockpit or exterior inspection captures. Harpie and Ricochet use their Windows selector portraits on the PC side; the other PC images are native captures. Old radio panels are not shown.

| PC image | Original source |
| --- | --- |
| Phantom A10-D | [Native R10 skyline capture](https://github.com/SDarkVader/-vtx-flight-sim/blob/main/docs/media/meridian/r10/phantom-skyline.jpg) |
| Argon R6 | [Native R02 west stand](https://github.com/SDarkVader/-vtx-flight-sim/blob/main/docs/media/meridian/r02-argon.png) |
| Nevaldi NV-001 | [Native R09 Meridian rider view](https://github.com/SDarkVader/-vtx-flight-sim/blob/main/docs/media/meridian/r09/nv-city.jpg) |
| JS-Habilis | [Native R10 submerged view](https://github.com/SDarkVader/-vtx-flight-sim/blob/main/docs/media/meridian/r10/habilis-deep.png) |
| Harpie | [Windows selector portrait](https://github.com/SDarkVader/-vtx-flight-sim/blob/main/native/ui/vehicle_portraits/harpie.png) |
| Ricochet RC-01H-1 | [Windows H1 selector portrait](https://github.com/SDarkVader/-vtx-flight-sim/blob/main/native/ui/vehicle_portraits/ricochet-h1.png) |

## Fleet

| Vehicle | What the mobile UI uses | Evidence |
| --- | --- | --- |
| **Phantom A10-D** | Its own cockpit, flight instruments and verified wing/airframe state | Flew on the joint preview. |
| **Argon R6** | Current R6 rig and original seat view. No Phantom deck or substituted airspeed. | Layout reviewed. |
| **Harpie** | Its own camera, airspeed, clearance and attitude | Layout reviewed. |
| **Ricochet RC-01H-1** | Current hull and helm camera, with trim and heel beside the main readings | Moored browser check. No under-keel value shown when the feed does not provide one. |
| **JS-Nevaldi NV-001** | Chassis-mounted rider eye; speed, clearance, wheel power, stand and four thrust stations | Inspection/replay only in this import. Collision and sensitivity work remains separate. |
| **JS-Habilis R0.1** | Its moving cockpit cradle; depth, shaft power, boost and attitude | Inspection/replay only in this import. |

See the [shared cockpit rules](MOBILE-COCKPIT-DEFAULTS.md), [Nevaldi stopping and steering notes](NEVALDI-STOP-AND-STEERING.md), [Ricochet review](RICOCHET-REVIEW.md) and [Habilis review](HABILIS-MOBILE-REVIEW.md).

## Run it locally

For the protected phone cockpit on either Vercel or Azure, use the [pinned ECU-only viewer](MOBILE-ECU-VIEW.md) and [hosting instructions](HOSTING-AND-MODEL-CONNECTIONS.md). The two commands below build the earlier baseline viewer, not the current ECU-only candidate.


Use Python 3 and a current Node.js release. Start with a clean, disposable checkout of [VTX flight-sim at 21a5d683](https://github.com/SDarkVader/-vtx-flight-sim/tree/21a5d683df6851835d1ffb3f19b076997356b563) and its normal dependencies and assets. No asset bundle, Windows installer, keys or flight logs are included here.

```sh
python3 scripts/stage-pocket.py /path/to/vtx-flight-sim/public /tmp/vtx-pocket-base
node scripts/stage-mobile.mjs /tmp/vtx-pocket-base /tmp/vtx-meridian-mobile
```

Use fresh output paths. The build checks the staged upstream file hashes and stops if they differ; it never modifies that source tree. Run the built web tree with the matching private simulator session on the same origin. Serving the static files alone does not run MuJoCo. The optional adapter under `runtime/` is for a disposable solver checkout and a new session directory, not the installed Windows game. This repo does not deploy anything automatically.

For a hosted test, use an owner-protected preview and a separate pilot credential. Keep that credential out of the browser, GitHub, URLs and captions. Do not use the phone display's last frame as permission to send controls when the pilot connection or telemetry is stale. Engineering recording is separate from live observation.


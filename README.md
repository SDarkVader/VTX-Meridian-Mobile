# VTX Meridian Mobile

**The phone cockpit for Vaderland's Meridian simulator.** Watch the same simulated vehicle from a phone while an authorised pilot operates it separately. This is a private development build, not a standalone aircraft simulator or a shipped mobile game. The [native Windows game and MuJoCo solver](https://github.com/SDarkVader/-vtx-flight-sim) remain the source of truth for vehicles, terrain and physics.

[How it started](#how-it-started) · [Run evidence](#run-evidence) · [Fleet](#fleet) · [Run it locally](#run-it-locally)

## How it started

Meridian started with a working Windows game. The mobile question was whether we could put a lighter cockpit in a private browser preview without moving the whole Windows build into Vercel or asking the phone to run the physics. The earlier browser experiments supplied the working pattern: one headless MuJoCo session, with the phone and pilot connected to the same simulation. GitHub supplies source and evidence; it does not carry the live control loop.

1. **Get the connection back.** Put the phone view and the pilot on one private Meridian session, with the same world, vehicle and instruments.
2. **Fly in the private preview.** Steve watched from the phone while Reggie took the simulator’s pilot seat. The Phantom A10-D got airborne, climbed and turned left. The follow-up sortie used a runway departure. The live captures are below.
3. **Make the phone useful.** Keep each vehicle's own camera and instruments. Move the camera buttons out of the windscreen, keep the radio playing when its panel is closed, and put Vehicle, Mission, View and Radio in a single row. Keep frame timing separate from telemetry arrivals so stutter can be investigated rather than blamed on the graphics by default.
4. **Split the applications, not the physics.** This repo owns the phone interface and staging scripts. The Windows repository still owns the original assets, solver and native installer. The two are joined by a pinned upstream release and the simulator's telemetry and commands.

## Run evidence

<table>
<tr>
<td width="50%"><a href="docs/screenshots/phantom-first-live-flight.png"><img src="docs/screenshots/phantom-first-live-flight.png" width="390" alt="Original phone capture of the airborne Phantom A10-D during the first joint Meridian preview"></a></td>
<td width="50%"><a href="docs/screenshots/phantom-runway-sortie.png"><img src="docs/screenshots/phantom-runway-sortie.png" width="390" alt="Original phone capture of the Phantom A10-D in exterior view during the follow-up runway sortie"></a></td>
</tr>
<tr>
<td><strong>First joint Phantom flight.</strong> Original 920 × 2048 phone capture from the private preview.</td>
<td><strong>Follow-up runway sortie.</strong> Original 920 × 2048 phone capture. The two shots show earlier layouts, not the current top bar.</td>
</tr>
</table>

<table>
<tr>
<td width="50%"><a href="docs/screenshots/nevaldi-compact-hover.png"><img src="docs/screenshots/nevaldi-compact-hover.png" width="390" alt="Nevaldi rider view with compact header and four vertical thrust gauges"></a></td>
<td width="50%"><a href="docs/screenshots/habilis-cradle.png"><img src="docs/screenshots/habilis-cradle.png" width="390" alt="Habilis measured cradle view with depth and shaft power in the lower strip"></a></td>
</tr>
<tr><td><strong>Nevaldi hover.</strong> Offline browser capture from a recorded solver frame, not a live ride. Bar fill is measured thrust; a thin tick marks the command.</td>
<td><strong>Habilis cradle.</strong> Offline stationary harbour sample at 2.6 m depth. This checks camera and instruments, not underwater graphics or piloting.</td></tr>
</table>

## Fleet

| Vehicle | What the mobile UI uses | Evidence |
| --- | --- | --- |
| **Phantom A10-D** | Its own cockpit, flight instruments and verified wing/airframe state | Flew on the joint preview. |
| **Argon R6** | Current R6 rig and original seat view. No Phantom deck or substituted airspeed. | Layout reviewed. |
| **Harpie** | Its own camera, airspeed, clearance and attitude | Layout reviewed. |
| **Ricochet RC-01H-1** | Current hull and helm camera, with trim and heel beside the main readings | Moored browser check. No under-keel value shown when the feed does not provide one. |
| **JS-Nevaldi NV-001** | Chassis-mounted rider eye; speed, clearance, wheel power, stand and four thrust stations | Inspection/replay only in this import. Collision and sensitivity work remains separate. |
| **JS-Habilis R0.1** | Its moving cockpit cradle; depth, shaft power, boost and attitude | Inspection/replay only in this import. |

See the [shared cockpit rules](docs/MOBILE-COCKPIT-DEFAULTS.md), [Nevaldi stopping and steering notes](docs/NEVALDI-STOP-AND-STEERING.md), [Ricochet review](docs/RICOCHET-REVIEW.md) and [Habilis review](docs/HABILIS-MOBILE-REVIEW.md).

## Run it locally

Use Python 3 and a current Node.js release. Start with a clean, disposable checkout of [VTX flight-sim at 21a5d683](https://github.com/SDarkVader/-vtx-flight-sim/tree/21a5d683df6851835d1ffb3f19b076997356b563) and its normal dependencies and assets. No asset bundle, Windows installer, keys or flight logs are included here.

```sh
python3 scripts/stage-pocket.py /path/to/vtx-flight-sim/public /tmp/vtx-pocket-base
node scripts/stage-mobile.mjs /tmp/vtx-pocket-base /tmp/vtx-meridian-mobile
```

Use fresh output paths. The build checks the staged upstream file hashes and stops if they differ; it never modifies that source tree. Run the built web tree with the matching private simulator session on the same origin. Serving the static files alone does not run MuJoCo. The optional adapter under `runtime/` is for a disposable solver checkout and a new session directory, not the installed Windows game. This repo does not deploy anything automatically.

For a hosted test, use an owner-protected preview and a separate pilot credential. Keep that credential out of the browser, GitHub, URLs and captions. Do not use the phone display's last frame as permission to send controls when the pilot connection or telemetry is stale. Engineering recording is separate from live observation.

## More detail

The [run notes and test checklist](docs/RUN-NOTES-AND-TESTS.md) have the measurements and next checks. They’re deliberately off the front page.

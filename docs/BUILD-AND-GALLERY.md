# Build, fleet and flight gallery

## Run evidence

<table>
<tr>
<td width="50%"><a href="screenshots/phantom-first-live-flight.png"><img src="screenshots/phantom-first-live-flight.png" width="390" alt="Original phone capture of the airborne Phantom A10-D during the first joint Meridian preview"></a></td>
<td width="50%"><a href="screenshots/phantom-runway-sortie.png"><img src="screenshots/phantom-runway-sortie.png" width="390" alt="Original phone capture of the Phantom A10-D in exterior view during the follow-up runway sortie"></a></td>
</tr>
<tr>
<td><strong>First joint Phantom flight.</strong> Original 920 × 2048 phone capture from the private preview.</td>
<td><strong>Follow-up runway sortie.</strong> Original 920 × 2048 phone capture. The two shots show earlier layouts, not the current top bar.</td>
</tr>
</table>

<table>
<tr>
<td width="50%"><a href="screenshots/nevaldi-compact-hover.png"><img src="screenshots/nevaldi-compact-hover.png" width="390" alt="Nevaldi rider view with compact header and four vertical thrust gauges"></a></td>
<td width="50%"><a href="screenshots/habilis-cradle.png"><img src="screenshots/habilis-cradle.png" width="390" alt="Habilis measured cradle view with depth and shaft power in the lower strip"></a></td>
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

See the [shared cockpit rules](MOBILE-COCKPIT-DEFAULTS.md), [Nevaldi stopping and steering notes](NEVALDI-STOP-AND-STEERING.md), [Ricochet review](RICOCHET-REVIEW.md) and [Habilis review](HABILIS-MOBILE-REVIEW.md).

## Run it locally

Use Python 3 and a current Node.js release. Start with a clean, disposable checkout of [VTX flight-sim at 21a5d683](https://github.com/SDarkVader/-vtx-flight-sim/tree/21a5d683df6851835d1ffb3f19b076997356b563) and its normal dependencies and assets. No asset bundle, Windows installer, keys or flight logs are included here.

```sh
python3 scripts/stage-pocket.py /path/to/vtx-flight-sim/public /tmp/vtx-pocket-base
node scripts/stage-mobile.mjs /tmp/vtx-pocket-base /tmp/vtx-meridian-mobile
```

Use fresh output paths. The build checks the staged upstream file hashes and stops if they differ; it never modifies that source tree. Run the built web tree with the matching private simulator session on the same origin. Serving the static files alone does not run MuJoCo. The optional adapter under `runtime/` is for a disposable solver checkout and a new session directory, not the installed Windows game. This repo does not deploy anything automatically.

For a hosted test, use an owner-protected preview and a separate pilot credential. Keep that credential out of the browser, GitHub, URLs and captions. Do not use the phone display's last frame as permission to send controls when the pilot connection or telemetry is stale. Engineering recording is separate from live observation.


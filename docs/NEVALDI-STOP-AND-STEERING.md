# Nevaldi NV-001: rider review and separate road-control checks
Pinned Windows R10 source 21a5d683df6851835d1ffb3f19b076997356b563; Meridian r9 world cf2d1224884f4222fb01713d0e73e8cb81709f92f4e4e11555be089bccb2b8bd; original 400 Hz MuJoCo plant. Bench starts set speed and wheel spin to permit matching, not user driving sessions. No installed physics or preview changed.

## Stopping and contact
Same supported start at 6 m/s, power and lift zero, stand stowed:
- Coast: after 6 s, 3.885 m/s and 29.59 m travelled, zero brake torque and no hull contact.
- Full brake: first below 0.25 m/s at 0.5375 s and 1.6833 m, no hull contact at that point; later tipped and temporarily moved again. Upper hull touched at 3.215 s. The first speed crossing is not a stable stop.
- Deliberate 30° initial lean, no brake: ground against upper hull at 0.440 s with speed still 4.109 m/s; the run continued to 6 s.
- Matched parked pose: nose collider about 2.9 mm beyond the visual chassis in +X and 11.7 mm in +Z; tail about 2.7 mm in +Z; belly, upper hull and tyres within the corresponding overall bounds. All six collision shapes permit ground contact and have zero geom margin. This does not exclude a local surface gap.

## Steering baseline
Identical road mode, stand stowed, zero throttle/brake and one second of steering, no stability assist added.
| Seed speed | Absolute lean at 1 s, 0% input | Absolute lean at 1 s, 5% input | First hull contact at 20% input |
|---|---|---|---|
| 2 m/s | 0.01° | 6.34° | None in 1 s |
| 6 m/s | 0.05° | 24.32° | 0.7975 s |
| 18 m/s | 0.76° | 38.27° | 0.535 s |

The 28° road servo command limit does not depend on speed. Fine Steering changes centre sensitivity but preserves full command and has no speed term. Lean grows before contact at 5%. A speed-dependent road command envelope, isolated from hover and braking, is the first calibration candidate. Hover braking, high-speed world collision and gamepad actuation remain untested.

## Rider view
Pinned NV-001 mesh, real chassis and release rider-eye datum (0.345, 0, 1.18 m; 74° FOV). Main readouts bottom left; pitch and lean bottom right; View and Radio in the existing header. Actual parked inspection data, with missing telemetry unavailable. No hosted preview updated.

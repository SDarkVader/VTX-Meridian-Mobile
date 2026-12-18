# VTX Meridian Mobile

**400 Hz MuJoCo physics. Absurd routes. AI pilots in the seat. Meridian on your phone.**

A hoop between city towers. A mountain road that dives into the rock. A marina you can explore from below. VTX puts experimental machines in a world built for ridiculous routes, then lets the physics decide what happens. On mobile, ride along in the cockpit or switch outside and watch an AI pilot make the turn.

Your phone shows the real Meridian world, the vehicle and its live instruments. The 400 Hz solver runs separately and feeds both the phone and the pilot. It’s the same simulation, not a scripted flyby.

[Setup](docs/BUILD-AND-GALLERY.md#run-it-locally) · [Full screenshot gallery](docs/BUILD-AND-GALLERY.md#run-evidence) · [Windows game](https://github.com/SDarkVader/-vtx-flight-sim)

## How the phone and the pilot share a flight

**One world, one solver, two connections.** For the live test, a private Vercel preview connected to a headless MuJoCo session running the actual Meridian terrain and Phantom model, with Steve’s PC out of the loop. The mobile client uses a pinned VTX revision so the terrain, vehicle and instruments it draws match what the solver is stepping at **400 Hz**. The separate mobile repo doesn’t have to ship the Windows installer or a second physics engine.

| Phone | AI pilot |
| --- | --- |
| Draws the world from live simulator snapshots. It can switch cameras and show the selected vehicle’s instruments without driving the physics. It keeps one telemetry request in flight at a time, so slow replies don’t pile up. | Takes a separately authorised seat and works from the instruments and command feedback. Inputs go back to the same solver; the pilot has to read the resulting attitude and speed before deciding what to do next. |

**Making the connection wasn’t the same as making it fly.** Some early commands reached the solver about seven seconds after their instrument read, outside the five-second freshness window, and were correctly rejected. In the joint test, Steve coached the turn from the phone while Reggie made the simulator inputs. The bank Steve saw wasn’t an animation cue; it was the vehicle’s response to those inputs. The 400 Hz figure is the physics step rate, not the phone’s refresh rate or the AI’s decision rate.

## Phantom A10-D over Meridian

Steve watched from his phone while Reggie took the pilot seat. The Phantom lifted off, climbed and banked left. We went back for a second sortie, this time using the runway.

| First live flight | Follow-up runway sortie |
| --- | --- |
| [<img src="docs/screenshots/phantom-first-live-flight.png" alt="Phantom A10-D airborne over Meridian in the first private preview" width="260">](docs/screenshots/phantom-first-live-flight.png) | [<img src="docs/screenshots/phantom-runway-sortie.png" alt="Phantom A10-D in exterior view beside the runway during the follow-up sortie" width="260">](docs/screenshots/phantom-runway-sortie.png) |

*Original phone captures from the private preview. The current cockpit layout is shown below.*

## Built for the phone

**Vehicle, Mission, View and Radio** sit in one row. Camera options tuck under View, and the radio keeps playing when you close its panel. Each cockpit shows the instruments that belong to that vehicle: airspeed and attitude in the Phantom, lift at each corner of the Nevaldi, depth and shaft power in the Habilis.

| Nevaldi NV-001 · rider view | JS-Habilis · cradle view |
| --- | --- |
| [<img src="docs/screenshots/nevaldi-compact-hover.png" alt="Nevaldi rider view with the compact top bar and four vertical thrust gauges" width="260">](docs/screenshots/nevaldi-compact-hover.png) | [<img src="docs/screenshots/habilis-cradle.png" alt="Habilis cradle view with depth and power in the instrument strip" width="260">](docs/screenshots/habilis-cradle.png) |

*Offline cockpit captures from recorded simulator readings.*

The [mobile fleet](docs/BUILD-AND-GALLERY.md#fleet) also includes Argon R6, Harpie and Ricochet RC-01H-1. This repo holds the mobile interface; the [Windows project](https://github.com/SDarkVader/-vtx-flight-sim) owns the world, vehicles and physics. [Run notes and test checklist](docs/RUN-NOTES-AND-TESTS.md).

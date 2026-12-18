# VTX Meridian Mobile

**Ride along in Vaderland. Watch a pilot fly Meridian from your phone.**

Follow the Phantom down the runway, switch to the outside camera for the turn, then come back inside to check the instruments. The phone and the pilot share one live MuJoCo session. The simulator runs separately; your phone shows the world, the vehicle and its readings.

[Setup](docs/BUILD-AND-GALLERY.md#run-it-locally) · [Full screenshot gallery](docs/BUILD-AND-GALLERY.md#run-evidence) · [Windows game](https://github.com/SDarkVader/-vtx-flight-sim)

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

# VTX Meridian Mobile

**400 Hz MuJoCo physics. Absurd routes. AI pilots in the seat. Meridian on your phone.**

Ride along as an AI pilot takes the Phantom past Meridian’s towers, or switch outside and watch the turn. Your phone draws the real world and instruments while the headless solver runs separately, without Steve’s PC.

<table>
<tr><th>Phantom A10-D · Mobile</th><th>Phantom A10-D · PC</th></tr>
<tr><td><a href="docs/media/phantom-mobile.png"><img src="docs/media/phantom-mobile.png" width="480" alt="Phantom A10-D, mobile simulator view"></a></td><td><a href="docs/media/phantom-pc.png"><img src="docs/media/phantom-pc.png" width="480" alt="Phantom A10-D, native Windows reference"></a></td></tr>
<tr><td colspan="2">Live phone view of Reggie’s bank by the runway; native R10 capture of Steve flying over central Meridian.</td></tr>
</table>

**Android tablet update:** [Meridian gallery and next checks](docs/ANDROID-TABLET-GALLERY.md) · [Ricochet pilot debrief](docs/training/001-ricochet-tablet-helm.md)

## How it works

- **One world, one solver, two connections.** The private preview runs the same Meridian world and MuJoCo vehicle models as the native game.
- **Phone:** draws from live snapshots, with one telemetry request in flight at a time.
- **AI pilot:** takes a separately authorised seat and flies from instruments and command feedback.

## The fleet

<table>
<tr><th>Argon R6 · Mobile</th><th>Argon R6 · PC</th></tr>
<tr><td><a href="docs/media/argon-mobile.png"><img src="docs/media/argon-mobile.png" width="480" alt="Argon R6, mobile simulator view"></a></td><td><a href="docs/media/argon-pc.png"><img src="docs/media/argon-pc.png" width="480" alt="Argon R6, native Windows reference"></a></td></tr>
<tr><td colspan="2">Mobile exterior check on the runway; native R6 parked on the west stand.</td></tr>
</table>

<table>
<tr><th>Nevaldi NV-001 · Mobile</th><th>Nevaldi NV-001 · PC</th></tr>
<tr><td><a href="docs/media/nevaldi-mobile.png"><img src="docs/media/nevaldi-mobile.png" width="480" alt="Nevaldi NV-001, mobile simulator view"></a></td><td><a href="docs/media/nevaldi-pc.png"><img src="docs/media/nevaldi-pc.png" width="480" alt="Nevaldi NV-001, native Windows reference"></a></td></tr>
<tr><td colspan="2">Mobile rider view with four measured lift gauges; native rider view down Meridian Avenue.</td></tr>
</table>

<table>
<tr><th>JS-Habilis · Mobile</th><th>JS-Habilis · PC</th></tr>
<tr><td><a href="docs/media/habilis-mobile.png"><img src="docs/media/habilis-mobile.png" width="480" alt="JS-Habilis, mobile simulator view"></a></td><td><a href="docs/media/habilis-pc.png"><img src="docs/media/habilis-pc.png" width="480" alt="JS-Habilis, native Windows reference"></a></td></tr>
<tr><td colspan="2">Mobile cradle with recorded depth and shaft power; native R10 view below the waterline.</td></tr>
</table>

<table>
<tr><th>Harpie · Mobile</th><th>Harpie · PC</th></tr>
<tr><td><a href="docs/media/harpie-mobile.png"><img src="docs/media/harpie-mobile.png" width="480" alt="Harpie, mobile simulator view"></a></td><td><a href="docs/media/harpie-pc.png"><img src="docs/media/harpie-pc.png" width="480" alt="Harpie, native Windows reference"></a></td></tr>
<tr><td colspan="2">Mobile launch view and flight instruments; native vehicle-selector portrait.</td></tr>
</table>

<table>
<tr><th>Ricochet RC-01H-1 · Mobile</th><th>Ricochet RC-01H-1 · PC</th></tr>
<tr><td><a href="docs/media/ricochet-mobile.png"><img src="docs/media/ricochet-mobile.png" width="480" alt="Ricochet RC-01H-1, mobile simulator view"></a></td><td><a href="docs/media/ricochet-pc.png"><img src="docs/media/ricochet-pc.png" width="480" alt="Ricochet RC-01H-1, native Windows reference"></a></td></tr>
<tr><td colspan="2">Mobile helm at Lantern Marina; native selector portrait of the H1 hydrofoil.</td></tr>
</table>

## Built for the phone

- **Vehicle, Mission, View and Radio** share one top row.
- Each vehicle shows its own instruments.
- Radio keeps playing when its panel is closed.

**Connected is not airborne.** Inputs arriving about seven seconds after their readings were rejected by the five-second freshness check. **400 Hz** is the physics step rate, not the phone refresh or AI decision rate.  
**The joint flight:** Steve coached the turn from his phone. Reggie sent the inputs, and the bank came from the solver.

[Windows project](https://github.com/SDarkVader/-vtx-flight-sim) · [Mobile fleet and setup](docs/BUILD-AND-GALLERY.md#fleet) · [Run notes and test checklist](docs/RUN-NOTES-AND-TESTS.md)

**Known limits:** Private preview; live checks are one vehicle at a time. Nevaldi and Habilis are inspection-only in this build.

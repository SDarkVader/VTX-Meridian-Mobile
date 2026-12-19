# VTX Meridian Mobile

**Meridian on an Android phone or tablet. The physics runs remotely; you choose who takes the controls.**

Pick a vehicle and fly it yourself from the cockpit or chase camera. Earlier previews demonstrated voice-guided AI piloting; the stricter voice path described below is not connected end to end yet. The browser draws the world and shows the instruments. The remote MuJoCo solver steps at **400 Hz** without Steve’s PC running; that’s the physics rate, not the device’s frame rate.

[VTX Flight Sim · native Windows](https://github.com/SDarkVader/-vtx-flight-sim) · [Live piloting results](#live-piloting) · [Strict AI pilot test](#strict-ai-pilot-first-test) · [Fleet comparisons](#mobile-and-windows-side-by-side) · [Engineering references](#engineering-references)

## Android tablet: what Meridian looks like now

Original captures from 18 December. The tablet could still explore scenery after the temporary solver expired, so the stale readouts in these shots aren’t live telemetry. Click any image for its original.

### Meridian in daylight, dusk and night

<table>
<tr><td><a href="docs/media/tablet-2026-12-18/meridian-day-skyline.jpg"><img src="docs/media/tablet-2026-12-18/meridian-day-skyline.jpg" width="320" alt="Daylight skyline"></a><br>Daylight skyline</td><td><a href="docs/media/tablet-2026-12-18/meridian-dusk-skyline.jpg"><img src="docs/media/tablet-2026-12-18/meridian-dusk-skyline.jpg" width="320" alt="Dusk skyline"></a><br>Dusk skyline</td><td><a href="docs/media/tablet-2026-12-18/meridian-night-skyline.jpg"><img src="docs/media/tablet-2026-12-18/meridian-night-skyline.jpg" width="320" alt="Night skyline"></a><br>Night skyline</td></tr>
</table>

### Tablet free-roam, from the skyline to the engineering bay

<table>
<tr><td><a href="docs/media/tablet-2026-12-18/avenue-at-night.jpg"><img src="docs/media/tablet-2026-12-18/avenue-at-night.jpg" width="480" alt="Looking along the lit avenue"></a><br>Looking along the lit avenue</td><td><a href="docs/media/tablet-2026-12-18/tower-district-close.jpg"><img src="docs/media/tablet-2026-12-18/tower-district-close.jpg" width="480" alt="Between the towers"></a><br>Between the towers</td></tr>
<tr><td><a href="docs/media/tablet-2026-12-18/meridian-night-panorama.jpg"><img src="docs/media/tablet-2026-12-18/meridian-night-panorama.jpg" width="480" alt="City grid at night"></a><br>City grid at night</td><td><a href="docs/media/tablet-2026-12-18/scenic-cockpit.jpg"><img src="docs/media/tablet-2026-12-18/scenic-cockpit.jpg" width="480" alt="Scenic passenger view over Meridian"></a><br>Scenic passenger view over Meridian</td></tr>
<tr><td><a href="docs/media/tablet-2026-12-18/engineering-bay.jpg"><img src="docs/media/tablet-2026-12-18/engineering-bay.jpg" width="480" alt="Inside the Engineering bay"></a><br>Inside the Engineering bay</td><td><a href="docs/media/tablet-2026-12-18/engineering-to-city.jpg"><img src="docs/media/tablet-2026-12-18/engineering-to-city.jpg" width="480" alt="From Engineering towards the city"></a><br>From Engineering towards the city</td></tr>
<tr><td><a href="docs/media/tablet-2026-12-18/terminal-at-night.jpg"><img src="docs/media/tablet-2026-12-18/terminal-at-night.jpg" width="480" alt="Terminal entrance at night"></a><br>Terminal entrance at night</td><td><a href="docs/media/tablet-2026-12-18/terminal-to-city.jpg"><img src="docs/media/tablet-2026-12-18/terminal-to-city.jpg" width="480" alt="Terminal, runway and skyline"></a><br>Terminal, runway and skyline</td></tr>
<tr><td><a href="docs/media/tablet-2026-12-18/airport-and-coast.jpg"><img src="docs/media/tablet-2026-12-18/airport-and-coast.jpg" width="480" alt="Runway and coastal water"></a><br>Runway and coastal water</td><td><a href="docs/media/tablet-2026-12-18/meridian-map.jpg"><img src="docs/media/tablet-2026-12-18/meridian-map.jpg" width="480" alt="Expanded Meridian map"></a><br>Expanded Meridian map</td></tr>
</table>

## Live piloting

Choose [Vercel Sandbox or an Azure VM](docs/HOSTING-AND-MODEL-CONNECTIONS.md) for the solver and protected Mobile viewer. The **OpenAI API is a separate model-provider option**, not a hosting choice or a source of pilot authority. The strict pilot boundary is currently an isolated, loopback-only test profile.

**Verified on 19 December:** Steve flew the Phantom A10-D manually in the Azure phone preview. The live HUD showed 2,345.77 m clearance and 34.86 m/s ground speed over Meridian. That was a manual flight, not a strict voice-pilot pass. The earlier tests below used a different pilot connection.

- **Phantom A10-D:** An earlier AI pilot took off, climbed and banked while Steve watched the live phone view and called manoeuvres. A later parked check separately verified canard movement at zero thrust.
- **Ricochet RC-01 with Hydrofoil Skis:** Steve watched the tablet and guided the AI pilot by voice through Lantern Marina. The simulator confirmed the handover, rudder movement, forward thrust and reverse. The hosting window expired before the full-throttle open-water test. The moored Ricochet image below is from a separate inspection, not a still from that run.

### Strict AI pilot: first test

The model receives only **its own aircraft’s instruments and the operator’s current voice instruction**. No map, world coordinates, other-player state, mission data, scripts, old pilot tools, or credentials. The human keeps the cockpit and the world view. A voice turn can produce one bounded setpoint proposal; only the owner can arm the seat and approve the exact values. The R10 ECU remains responsible for actuator control.

- **Passed locally against R10:** the voice host was denied world and owner routes; exactly one owner-approved yaw-neutral input was accepted; taking manual control cancelled an outstanding proposal and denied subsequent voice turns.
- **Not yet verified end to end:** microphone capture, OpenAI model response through this boundary, and strict voice flight on an actual phone. Earlier AI flights do not count as passes for this profile.

For the first live test, start with a **parked Phantom**. Verify that the model reads fresh instruments but cannot act in manual. Then explicitly offer it the seat, speak one neutral yaw command, and verify that **nothing is sent before owner approval**. Confirm the solver’s readback, then take manual control and verify that an unapproved proposal can no longer apply. No takeoff, scripts, or world access in this first test.

[Strict voice setup and checks](docs/STRICT-VOICE-PILOT.md) · [Hosting and model connections](docs/HOSTING-AND-MODEL-CONNECTIONS.md)

### Phantom A10-D: original phone flight captures

Original captures from the earlier live preview, before the compact layout. The runway frame is parked, the cockpit frame shows the takeoff roll, and the exterior frames show airborne views.

<table>
<tr><td><a href="docs/media/tablet-2026-12-18/phantom-runway-phone.png"><img src="docs/media/tablet-2026-12-18/phantom-runway-phone.png" width="320" alt="Phantom lined up on the runway"></a><br>Phantom lined up on the runway</td><td><a href="docs/media/tablet-2026-12-18/phantom-takeoff-roll-phone.png"><img src="docs/media/tablet-2026-12-18/phantom-takeoff-roll-phone.png" width="320" alt="Cockpit and instruments during the takeoff roll"></a><br>Cockpit and instruments during the takeoff roll</td></tr>
<tr><td><a href="docs/media/tablet-2026-12-18/phantom-climb-phone.png"><img src="docs/media/tablet-2026-12-18/phantom-climb-phone.png" width="320" alt="Chase view of the Phantom climbing"></a><br>Chase view of the Phantom climbing</td><td><a href="docs/media/tablet-2026-12-18/phantom-bank-phone.png"><img src="docs/media/tablet-2026-12-18/phantom-bank-phone.png" width="320" alt="Wider chase view during the bank"></a><br>Wider chase view during the bank</td></tr>
</table>

[Read Pilot Training Entry 001](docs/training/001-ricochet-tablet-helm.md)

## Mobile and Windows side by side

Each pair labels what the mobile capture shows and identifies its native Windows reference. A parked view or instrument check isn’t a driving or flight test.

<table>
<tr><th>Phantom A10-D · Mobile</th><th>Phantom A10-D · PC</th></tr>
<tr><td><a href="docs/media/phantom-mobile.png"><img src="docs/media/phantom-mobile.png" width="480" alt="Phantom A10-D, mobile simulator view"></a></td><td><a href="docs/media/phantom-pc.png"><img src="docs/media/phantom-pc.png" width="480" alt="Phantom A10-D, native Windows reference"></a></td></tr>
<tr><td colspan="2">Live phone view of Reggie’s bank by the runway; native R10 capture of Steve flying over central Meridian.</td></tr>
</table>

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

## Built for the phone and tablet

- Vehicle, Mission, View and Radio share the compact top bar. Each vehicle has its own instruments.
- The human keeps the map, scenery and takeover controls. The current strict voice profile does not expose world coordinates or waypoints.
- Closing the Radio panel is separate from switching playback off. The preview is private and runs one live vehicle at a time.

On older tablets, dense city scenes and pinch zoom still need tuning. The spectator side panels need slimming down, and the native Ricochet helm needs visible Resume and End controls. Nevaldi and Habilis remain inspection-only in this mobile build.

## Engineering references

- [Mobile fleet and setup](docs/BUILD-AND-GALLERY.md#fleet) · [Run notes and test checklist](docs/RUN-NOTES-AND-TESTS.md)
- [ECU-only Mobile viewer](docs/MOBILE-ECU-VIEW.md) · [Strict voice boundary](docs/STRICT-VOICE-PILOT.md)
- [Android gallery and open checks](docs/ANDROID-TABLET-GALLERY.md) · [Tablet preview checkpoint](docs/checkpoints/2026-12-18-tablet-preview.md)
- [Pilot Training Catalog · Entry 001](docs/training/001-ricochet-tablet-helm.md) · [Native Windows project](https://github.com/SDarkVader/-vtx-flight-sim)

## License

VTX Meridian Mobile and its original project materials are proprietary. Copyright © 2026 Steven Dark. All rights reserved. Third-party components remain under their respective licences. [Project license](LICENSE)

# Meridian on an Android tablet · 18 December 2026

Steve’s original captures from the private tablet preview. The city and free camera were still usable after the live simulator expired. These photos show **rendered scenery**, not a live Ricochet run or a frame-rate measurement. The stale indicator in the screenshots is expected after expiry.

| Meridian skyline at dusk | Between the towers at night |
| --- | --- |
| [![Meridian skyline backed by mountains at dusk](media/tablet-2026-12-18/meridian-dusk-skyline.jpg)](media/tablet-2026-12-18/meridian-dusk-skyline.jpg) | [![Lit avenue framed by Meridian towers at night](media/tablet-2026-12-18/avenue-at-night.jpg)](media/tablet-2026-12-18/avenue-at-night.jpg) |

| Engineering bay | Airport and coast |
| --- | --- |
| [![Amber lighting and glazed walls in the engineering bay](media/tablet-2026-12-18/engineering-bay.jpg)](media/tablet-2026-12-18/engineering-bay.jpg) | [![Runway lights and open water from above](media/tablet-2026-12-18/airport-and-coast.jpg)](media/tablet-2026-12-18/airport-and-coast.jpg) |

**Separate live result:** Steve watched on the tablet and gave navigation calls by phone. The Phantom A10-D ground check verified canard movement. Ricochet Hydrofoil Skis verified handover, forward thrust, reverse and steering under human guidance. The 20-minute host limit ended that run before the open-water test. [Pilot debrief](training/001-ricochet-tablet-helm.md).

## Next checks

1. **Tablet spectator layout:** collapse the large Radio and desktop side panels by default. Keep radio playback independent of panel visibility; keep takeover and manual controls available in a small panel.
2. **Ricochet session controls:** expose Resume and End for the native helm; select the boat before claiming the seat. Don’t remove the ownership guard to get around the legacy picker lock.
3. **Older tablet performance:** compare identical quiet-water and dense-city camera sweeps. Separate frame timing from telemetry delay; preserve city lighting and road cues while testing cheaper rendering and pinch response.
4. **Pilot-only handover:** use a fresh scoped session. Verify it sees only its own telemetry, acknowledgements and any explicitly supplied waypoint. Keep world, Harbour and other-player data in the operator session, not the pilot session.
5. **Preview acceptance:** run with and without the timing strip; verify actual scene pixels and no desktop flash. Check mobile/native road differences against a pinned revision before changing world content.

The Android music folder picker, Windows and Nevaldi are unchanged. [Technical checkpoint](checkpoints/2026-12-18-tablet-preview.md).

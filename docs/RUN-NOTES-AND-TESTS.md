# Run notes and test checklist

This page records what was measured and what still needs a check. The front page stays focused on the project.

## Captured evidence

| Evidence | What was verified | What it does not prove |
| --- | --- | --- |
| First joint Phantom A10-D flight | Airborne, climbing and turning left. The final retained sample was **56.06 m** radar height at **87.65 m/s** before sandbox expiry. | No landing and no full replay. |
| Second joint Phantom A10-D sortie | Wheels clear at **88.72 m/s**. A subsequent sample showed **25.30° left roll**, **46.85 m** radar height and **88.45 m/s**. Terrain contact was observed later. | Not a completed route or a stability pass. |
| Grounded reconnect check | Median request **15.5 ms**, worst **33.2 ms**, median payload **25,118 bytes** in one controlled test. | Not a phone frame-rate result or proof that the in-flight file-picker stall is fixed. |
| Phone cockpit review | Compact header measured **79 CSS px** at 412 px width; row checks passed at 360 and 412 px. Recorded Nevaldi telemetry drove the instrument display. | No full fleet live-control pass. |

## Next test pass

- Test one vehicle at a time. Confirm the correct model and own camera, then cockpit → exterior → cockpit, instrument units and what blanks when telemetry goes stale.
- Check the controls in use before retuning any. Recheck the Phantom on the ground before another sortie. Do not count a layout check as a manoeuvre pass.
- Compare phone frame pacing, packet arrivals and command freshness on the same run. Test opening and closing the radio, and background/return from the music picker separately.
- For the Nevaldi, measure steering response at different speeds and separate braking, hull contact and the decision to stop a run. For Habilis, verify the same instrument values in a moving dive.
- Keep the accepted cockpit screenshots as the comparison baseline. No production deployment or Windows changes are needed for this pass.

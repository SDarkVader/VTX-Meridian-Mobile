# Run notes and test checklist

This page records what was measured and what still needs a check. The front page stays focused on the project.

## Phantom A10-D · 19 December 2026

Mobile code [876a95d](https://github.com/SDarkVader/VTX-Meridian-Mobile/commit/876a95d5a7e7e361021c6e51de430017d5c514e7) was tested against stock R10 `21a5d683df6851835d1ffb3f19b076997356b563`. The documentation update adds the [two viewport captures](../README.md#mobile-build-verified-offline--19-december-2026). Azure and physical Android acceptance of this build are pending.

### Verified offline

- The first runnable switch build `9bf5f3c` dimmed the switch during pending Roll. With cold starts in `e825186`, the power slider could still show zero after Engine started. The staged browser regression failed on `673ef9b` and passed with `f6d7c1d`. Confirmed power now updates during unrelated inputs. The switch remains locked while waiting and keeps its On indication visible.
- In the mounted control panel, 22 parked and eight airborne Roll commands produced no Engine write. The original Android incident still lacks synchronized switch and held-command history. Its final snapshot cannot establish the timing or cause of Engine zero.
- Both Road-to-VTOL start orders, shutdown and restart, paired read-only telemetry, camera framing and slider readback passed offline. The browser regression uses Playwright and the staged viewer. See [test setup](../tests/check_staged_engine_readback.py).
- The header now reads `observation.fan_rpm` from the timestamped sensor sample. All 16 displayed readings matched after rounding. Missing fan data shows a dash. The 360-pixel viewport fit all four values.

| Sensor time (s) | Front left | Front right | Rear left | Rear right | Header RPM |
|---|---:|---:|---:|---:|---|
| 11.695 | 4180.7 | 4185.8 | 4618.5 | 4624.6 | 4181/4186/4619/4625 |
| 13.690 | 4212.3 | 4217.6 | 4653.8 | 4657.4 | 4212/4218/4654/4657 |
| 15.737 | 4272.0 | 4270.8 | 4662.5 | 4661.8 | 4272/4271/4663/4662 |
| 17.700 | 4263.7 | 4262.2 | 4719.5 | 4718.6 | 4264/4262/4720/4719 |

### Next Azure and Android check · 20 December

1. Record the exact Mobile revision. Stage the [Mobile viewer](../scripts/stage-azure-voice-view.mjs) against the pinned R10 public tree. Confirm the served bundle includes `pocket-rpm.mjs`.
2. Start from idle Manual inspection. Configure the [paired instrument reader](STRICT-VOICE-PILOT.md) independently of pilot control. An earlier Azure read succeeded in Manual, but a later launch omitted pairing. Keep credentials outside the repository.
3. Use **Share instruments** and confirm a fresh instrument response while authority stays Manual. No AI handover is needed.
4. Check parked first. Start with centred controls, verify Engine on and the power readback, then drag Roll. Compare fan RPM with the same observation timestamp. Check slider release, chase framing and Show Aircraft on Android.
5. If the flicker recurs, align touch events, outgoing fields, accepted sequence, application tick, held Engine and Roll, delivered power and switch label, checked and disabled state. Keep diagnostics isolated. Record the device and result without secrets.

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

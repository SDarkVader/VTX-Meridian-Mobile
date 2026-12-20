# Run notes and test checklist

This page records what was measured and what still needs a check. The front page stays focused on the project.

## Cockpit follow-up · 20 December 2026

[R02 cockpit camera and layout](PHANTOM-COCKPIT-R02.md) addresses the first two findings below. The previous report describes R01. The next check is on-device response and visibility. Snap to centre, pairing and power behaviour are unchanged.

<a id="flight-review"></a>

## Phantom A10-D · 20 December 2026

[Flight record 003](training/003-phantom-vtol-recovery.md) · [Earlier right-turn flight](training/002-phantom-horizontal-flight.md) · [Clips and screenshots](media/2026-12-20/)

The Azure session produced seven recorded runs and four departures. The second departure ended in a controlled VTOL landing. A later AI horizontal takeoff and a separate Manual takeoff both reached sustained flight. Both ended in impacts. The operator reported severe cockpit stutter and restricted visibility while flying manually. The outside camera looked smoother to him.

### Open issues in test order

1. **Cockpit stutter.** The staged cockpit follows sampled cabin transforms. [Exterior smoothing](../voice-ui/pocket-exterior-pose.mjs) applies to chase and free views. The viewer schedules its next poll 200 ms after the previous request completes and caps rendering at 30 fps. At 80 m/s the aircraft travels at least 16 m between poll starts. This could explain visible steps even when frames render regularly. Repeat the same runway pass on one phone with `?timing=1` in cockpit and chase. Record p95 frame intervals, request duration, fresh-sample gaps and missed samples alongside camera pose. Compare the same flight segment before changing physics or camera code.
2. **Forward visibility and pitch.** In [75093](media/2026-12-20/cockpit-manual-start.jpg) the app occupies about 1,297 vertical pixels of the original portrait capture. The world occupies about 565 px (44%). Only about 371 px (29%) lie above the main instruments, before the temporary notice. The pitch angle is small and easy to miss. Try a compact instrument strip, remove repeated readings and move notices clear of the horizon. Keep pitch in degrees, radar, vertical speed, power warnings and Take back legible. Test with controls open on phone and tablet. Restore the requested downward view for landing checks.
3. **Snap to centre.** Pitch, roll and yaw use normalised 0.02 steps with a central snap through ±0.04. The pilot finds fine corrections difficult. Sweep both ways in 0.02 steps and compare touch, submitted and held values around zero. Compare a narrower snap range with the current one and measure unintended releases before changing it.
4. **Waiting for AI and Retry.** The observer saw waits of roughly a minute, a repeated token prompt and interruption during voice use. Reconnection succeeded. Timings for the prompt and voice transport are incomplete. Record sign-in state, read grant, first valid instrument read, seat assignment, pause state, ticket and applied receipt separately on Retry, refresh and voice interruption. Preserve valid pairing where possible. Always require a fresh grant for a new run and discard stale commands. Test takeover with the link absent. A moving aircraft can be following held inputs.
5. **Power and control loss.** On the first flight the power limit preceded the brake by 59.120 s. At 10% buffer charge, 600 kW of generation left 722.1 kW unmet. Replay the same pre-limit state with and without brake, then vary starting charge. Compare thermal limits, requested and delivered power, fan RPM and attitude. A battery fault remains unconfirmed.

### What this checkpoint contains

- Repeated Manual Start and Retry at 1×, an opt-in [full flight host](STRICT-VOICE-PILOT.md#flight-host), and a one-hour limit for each of the Azure solver and web services. The limit does not extend read grants or pilot tickets.
- [Scene loading](../scripts/scene-loader.js) separates response headers and body deadlines. World requests allow 20 s and 90 s respectively. Telemetry allows 12 s each. Up to four attempts recover from transient errors. Sign-in failures and world mismatches stop loading. The preview proxy also compressed the world from 41,150,562 to 10,364,213 bytes. Its private configuration is outside this repository.
- The staged viewer script matched the preview by SHA-256 (`7430301ab862100d3b7d3dbc76fbfcd88b986946f494349f5964c81845ecbbf8`). Verification used the relevant staging transforms and pinned R10 sources at `21a5d683df6851835d1ffb3f19b076997356b563`. The sparse checkout lacked the assets for a full packaged rebuild. No new physical Android performance test was run.

### Local regression evidence

| Check | Result |
|---|---|
| Voice, idle start and preview connection suites | 14 + 4 + 3 tests passed. Seat labels, camera, engine switch and readback checks passed. |
| [Full seat fixture](../tests/verify_full_seat.py) | R10 and MuJoCo applied a held command with 18 fields. Takeback cancelled the queued command before another physics step. Stale and fresh attempts after revocation returned 409. |
| Manual propulsion and lifecycle | Cold start and both Road-to-VTOL orders passed. Eight starts including six retries produced 100 applied rows at 1×. |
| [Scene loader](../tests/test_scene_loader.cjs) | 15 cases passed with `node tests/test_scene_loader.cjs`. In a delayed loopback test the previous loader timed out at 8.052 s and the new loader finished at 9.603 s. |

The results below are the earlier checkpoint and its original test plan.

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

# Phantom A10-D · Mobile cockpit R02

20 December 2026 · [R01 baseline](https://github.com/SDarkVader/VTX-Meridian-Mobile/commit/0ee2ebee0261a360bd194c3c46312a7274c4cff4) · [Pilot report](training/003-phantom-vtol-recovery.md)

## Why the outside view was smoother

The phone draws up to 30 frames per second. The next telemetry request starts 200 ms after the preceding response completes. The chase camera adds a measured position offset on every drawn frame. The old cockpit camera read the most recent cabin pose directly. At 80 m/s with replies 300 ms apart the eye moved 24 m in one frame, then stayed still for the next eight frames. Pitch and bank changed in steps too.

[The cockpit renderer](../voice-ui/pocket-cockpit-pose.mjs) now uses the same R10 interpolation clock for cabin position and orientation. It rotates the aircraft around the cabin origin and translates it for that draw so the dashboard stays fixed relative to the pilot. The original root transform is restored even on a rendering error. Looking around remains immediate. Joints, flight inputs, the ECU, instrumentation and recordings remain on the measured state.

**Trade-off.** At steady cadence the outside world trails simulation by about one sample interval. The interpolator retargets from the displayed position, stops at the most recent measurement and never predicts. An unusually late response can still cause a hold. The cockpit skips smoothing during pause, replay and stale display. The first packet after a gap over 650 ms resets the interpolator in cockpit view. The upstream reset on new runs, time reversal or a jump over 60 m remains in effect.

## What changed on the phone

- [The cockpit layout](../voice-ui/pocket-flight-layout.css) keeps six primary sliders, eight switches, manual control and the advanced drawer. Engine power and paired rear boost now share a row. The neutral tick and applied bars remain. Slider limits, steps and snap thresholds are unchanged.
- The compact flight display shows pitch and bank in degrees, radar, speed, vertical speed, fuel and power. The duplicate footer yields its space to the scene. The resize grip sits between fuel and power. The previously hidden warning text can now appear above the display.
- Landscape at 620 CSS pixels wide or more moves the switches and sliders to the right. The same elements remain mounted through rotation. Exterior views keep their earlier layout.

## Offline measurements

A 42-second local R10 MuJoCo road departure supplied one pose every 120 physics steps (300 ms). The comparison ran the old and new camera calculations on the same 30 Hz frame clock after 30 seconds of acceleration. The chase test measures translation with fixed viewing direction.

| Camera | Stationary intervals / 359 | Largest position step | Largest angular step |
|---|---:|---:|---:|
| R01 cockpit | 320 | 26.530 m | 3.644° |
| R02 cockpit | 0 | 2.948 m | 0.405° |
| Chase, both revisions | 0 | 2.948 m | Fixed |

A separate 80 m/s constant-speed test measured a maximum step of 2.667 m in the updated cockpit and chase at 200, 300 and 400 ms sample intervals after warm-up. The previous camera advanced 16, 24 and 32 m respectively. These are simulated frame displacements. The physical phone's frame rate and network conditions still need measuring.

In Chromium, the mounted controls and instruments were tested with a local solver sample, without the 3D world. Clear height is the distance from the top of the scene to the flight display at default sizing, excluding transient notices.

| Viewport in CSS pixels | R01 clear height | R02 clear height | R02 scene incl. instruments |
|---|---:|---:|---:|
| 450 × 846 | 243 px | 470 px | 450 × 558 |
| 360 × 740 | 133 px | 364 px | 360 × 452 |
| 844 × 390 | — | 241 px | 506 × 329 |
| 900 × 1170 | — | 794 px | 900 × 882 |

The layout test covered ten viewport sizes, rotation, a touch pitch input, warnings, advanced controls and switching back outside. The engine readback, prior manual start and retry suites and full seat cancellation fixture also passed.

## Recheck

Use the pinned R10 public tree, the Mobile solver test environment and Playwright with Chromium. Set `MOBILE_CHROMIUM` to an installed executable if required. The output directory must be fresh.

```sh
node scripts/stage-azure-voice-view.mjs /path/to/r10/public /tmp/meridian-r02
node tests/test_pocket_cockpit_pose.mjs /tmp/meridian-r02
python tests/check_cockpit_layout.py /tmp/meridian-r02
```

On the phone, compare cockpit and chase on the same departure with `?timing=1`. Record p95 frame and fresh-sample intervals, request time and missed updates. Check sightlines, roll and pitch response, the ability to trim with thumbs and whether visual lag is acceptable. Test pause, resume and Retry. The original battery and reconnection investigations remain open.

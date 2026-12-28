# VTX Mobile · Phantom rendering R03

28 December 2026 · Baseline d6cba98 · [R02 cockpit work](PHANTOM-COCKPIT-R02.md)

## What moved in steps

The old exterior offset only translated the model. A bank or turn with no translation went straight from one received attitude to the next. The cockpit already interpolated attitude, but its transition ended at the estimated mean packet interval. A late sample could leave the eye stationary for several draws. The prior uneven test stopped checking each interval at 198 ms, before the typical hold began. Free-flight camera input also integrated 80 ms per draw, or 2.4 seconds of input per second at 30 Hz.

The live Phantom now samples a short history of measured cabin and airframe poses. It advances in simulation time at the selected run speed, adjusts the presentation clock by at most 15% per step and eases over at most the final 50 ms of available motion when delivery varies. The target delay uses the last eight delivery boundaries, capped at 400 ms. This is a target, not a bound on latency during a stall. When measurements stop, the model reaches the last sample and holds. Duplicate times cannot restart a transition. The viewer resets on pauses, changes of run or speed, time reversal, a displacement over 60 m or a gap over 650 ms.

The model and camera use the same rigid rotation for each draw. Chase tracks the rotated centre of mass with its existing vertical offset. Free camera movement uses elapsed frame time. Joints, recorded samples, rotor poses, instruments and controls remain measured. There are no changes to polling, authority, prediction, simulator speed, physics, flight records or the 30 Hz cap.

## Matched offline measurements

Both versions used the same R10 assets, a 30 Hz presentation clock and a repeating sequence of 230, 370, 280, 310, 215, 400 and 250 ms between packets. These are controlled gaps. Device performance and actual network latency remain unmeasured. A hold means less than one micrometre of movement over a frame interval. The motion test exercises the render transforms, not the GPU.

| Metric | R02 | R03 |
|---|---:|---:|
| 80 m/s turning pass, held intervals out of 1,770 | 137 | 0 |
| Largest translation in one frame | 3.684 m | 3.067 m |
| Largest exterior attitude step | 4.584° | 0.439° |
| Largest cockpit attitude step | 0.528° | 0.439° |
| Median visual lag against simulated time | 306.4 ms | 321.2 ms |
| 95th percentile visual lag | 377.1 ms | 388.2 ms |
| 42 s MuJoCo road run, held intervals in final 360 | 28 | 0 |
| Road run, largest exterior attitude step | 1.320° | 0.220° |
| Road run, largest cockpit attitude step | 0.164° | 0.220° |
| Road run, largest cockpit translation | 3.566 m | 3.238 m |

At steady 300 ms delivery both versions gave 2.817 m maximum cockpit steps on this road fixture. The constant-speed checks at 200, 300 and 400 ms settled at one sample of delay with 2.667 m steps. Chase and free showed identical aircraft motion. The uneven pass traded 14.8 ms of median lag for continuous movement. The uneven road run also had a larger maximum cockpit angle step. Test the feel of both before release. A genuine disconnection can still produce a stop and resynchronisation.

## Image detail and device check

The low preset renders 0.8 pixels per CSS pixel. With the pinned Phantom model, Chromium software WebGL and a 412 × 288 CSS viewport, mean RGB error across three views fell from 10.50 to 7.52 at 1.0× against a 3× antialiased reference. The comparison measures this asset and these viewing angles only. A full CSS pixel adds about 56% more framebuffer pixels. The viewer tries it after at least 57 of 60 intervals stay within 41.7 ms. Six slow intervals in the next or a later block of 30 restore the original resolution for that continuous flight. Antialiasing and the other quality settings stay unchanged.

## Map rendering

The original mobile map submitted all 12,796 conifer crowns and trunks as two map-wide batches. The mobile stage now groups each of the two layers into 2 km squares. This gives at most eight cells per axis on the 16 km survey. Three.js can reject a whole cell outside the camera frustum. Each instance retains its original transform, geometry and colour. No distance cutoff or tree removal is involved. The stock Main Airport and dynamic objects stay on their original paths.

The offline browser test uses the actual R10 mobile survey, its default road departure and a 412 × 915 CSS viewport. It compares the original two batches and the 90 non-empty batches at the same camera pose and simulation time after shader warm-up. All 12,796 trees remained. The rendered PNG bytes matched in each pair.

| View | Original triangles | Grouped triangles | Draw calls before and after |
|---|---:|---:|---:|
| Cockpit | 5,015,758 | 2,208,782 | 427 → 451 |
| Chase | 4,652,342 | 1,975,174 | 272 → 276 |
| Free after chase | 4,672,768 | 1,995,600 | 273 → 277 |

Fewer submitted triangles require some additional draw calls. A high, wide view with most of the forest in sight will save less. The WebGL counts are specific to these views and do not establish the phone's GPU time or FPS. The separate frustum test checks 36 camera headings.

Use the staged viewer with `?timing=1` for the next device comparison. Record frame p95, request p95, fresh packet p95, missed requests, scale and how far the displayed pose trails the latest sample. This last number excludes time spent getting the latest packet to the device. Compare like-for-like cockpit, chase and free views at 1×. Keep the viewer and pilot command routes distinct when recording results.

## Reproduce

Stage the baseline and candidate separately using the same verified R10 public tree at 21a5d683df6851835d1ffb3f19b076997356b563. The approved manifest includes Windows line endings for some files. Retain the existing digest checks. Set PYTHONPATH to R10 src, R10 native/runtime and Mobile runtime, with MuJoCo 3.17.0 installed. Set MOBILE_CHROMIUM to a Chromium executable for Playwright.

```bash
node scripts/stage-azure-voice-view.mjs "$R10_PUBLIC" "$R03"
node --test tests/test_pocket_motion.mjs
node tests/test_pocket_cockpit_pose.mjs "$R03"
python tests/sample_pocket_road.py road.json
node tests/compare_pocket_motion.mjs "$R02" "$R03" road.json
python tests/check_pocket_render_scale.py "$R03"
python tests/check_cockpit_layout.py "$R03"
python tests/check_pocket_forest.py "$R03" "$R10_ROOT"
```

The road fixture starts on the ground, engine running, brakes released and both rear boosters at full demand. Two independent runs produced byte-identical 5 ms pose extracts. The synthetic pass excludes the first second. The road comparison excludes the first 30 seconds. Hosted CI exercises the self-contained motion and resolution tests. The staged tests require the separate simulator checkout.

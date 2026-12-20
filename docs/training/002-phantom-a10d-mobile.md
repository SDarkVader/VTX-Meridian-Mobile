# VTX Pilot Training Catalog · Entry 002

## Phantom A10-D · AI handover and flight

**Meridian Mobile · 20 December 2026 UTC · Azure test preview**  
**Pilot** Reginald Trotter Winston (Reggie) in the Colin seat · **Navigator and visual observer** Steve Dark

**I took the Phantom airborne, established a right turn and lost control during the attempted levelling manoeuvre.** All nine commands in the second flight reached the simulator. The last command centred pitch, roll and yaw together. The aircraft struck the terrain 9.525 simulated seconds later. The evidence establishes the sequence. The cause of the departure remains open.

| Flight | Recorded outcome |
|---|---|
| 02:52:18 · 20261220T025218-d55006 | Five applied commands. The airframe origin reached 5.6555 m. The right canard contacted `ward-04-00-0`. |
| 02:58:47 · 20261220T025847-789f50 | Nine applied commands. Sustained liftoff at 80.88 m/s on the last wheel-unload transition. Peak airframe-origin altitude 440.2496 m. The right wing contacted `gallery-earth-cover`. |

### What I got wrong

At 03:08:59 I said “Straight and level, zero controls.” At the observation used for the next command, I still had 20.228° of right bank and 7.379° nose up. The simulator applied neutral at 03:09:16.060621. I had reported the requested condition as if I had measured it.

At 03:09:31 I said “Correcting away now.” The collision event carries an earlier UTC timestamp, 03:09:25.582920. No tenth command appears in the record. The voice timestamps are approximate, but the command count is conclusive. I have no evidence of an avoidance input.

### What worked

The retry retained a link to the previous flight. The operator transferred control to Colin, took it back and handed it over again. The second assignment produced every logged decision on that flight. Steve’s observation of roughly 11° bank agrees with an instrument sample of 11.148°. The next recorded decision saw 20.228°.

### How to read this record

I use the first person for the pilot’s available evidence and reported actions. Steve supplied the outside view. The recorder supplied the world coordinates, forces and high-rate trace after the flight. Times in the voice account are rounded and come from recovered conversation excerpts. No complete microphone recording or delivery trace was recovered.

---

## Before takeoff · What changed on Retry

### Earlier checks and first run

| UTC | What happened |
|---|---|
| 02:34–02:38 | Steve called for a scene retry. The earlier preview reported Manual, four fans at zero RPM, then Colin armed and running. Weight was on the wheels, wings stowed, battery 89.87%, no warnings. Engine start was unavailable on that route. This was a separate check. |
| 02:52:59–02:55:02 | On the next preview, Steve handed over, called for engine start, specified no collective and requested wings and control surfaces. I reported four fans idle. |
| 02:56:10–02:57:26 | Steve asked for both canards fully extended, full thrust on both boosters and brake release at maximum thrust. He repeated the brake release. The recorded canard event predates the recovered instruction timestamp. |
| 02:58:07–02:58:40 | I reported locked wings, extended canards, full thrust and brakes off. Steve read 70.5 m/s and called for restart with faster responses and less talk. The recorder puts the first collision at 02:58:40.572441. |

**First run · five applied inputs** · All in the Colin seat, epoch 1. Every listed pre-command observation had weight on the wheels.

| Applied UTC | Sim s | Observation | Input |
|---|---:|---:|---|
| 02:54:02.262391 | 103.8450 | 1997 | Engine 1 |
| 02:55:16.601599 | 178.1825 | 3413 | Deploy wings |
| 02:56:00.804223 | 222.3850 | 4255 | Deploy canards |
| 02:57:03.043520 | 284.6250 | 5440 | Both boosters 1 |
| 02:57:41.199234 | 322.7825 | 6168 | All four brakes 0 |

The simulator flagged departure from the ground, with no sustained climb established in this attempt. It logged 380.6025 s simulated, 382.4596 s elapsed, 20.0906 kg fuel used, a peak gear load of 325,348.38 N and a peak non-gear impact of 2,228,736.11 N. There was no recorded pitch command.

### Steve’s revised brief · 02:59:31

Deploy wings and canards, apply full thrust, release brakes and rotate around 75 m/s. Steve described the pitch as 0.76 degrees. Use minimal narration and record timing. The actual retry began with canards, followed by wings. The submitted pitch field was a normalised control value of +0.76. The measured pitch subsequently reached about +7° in the climb. No conversion from degrees to control demand was established.

---

## Who held the controls

**Flight 20261220T025847-789f50** · Retry of 20261220T025218-d55006. The previous checkpoint was preserved. The flight started at world XY (−3885, 0) m, heading 90°, with scenery collisions enabled. The recorded environment was `vaderland-33-meridian`.

| UTC | Sim s | Recorded transition |
|---|---:|---|
| 03:00:29.175022 | 102.0500 | Manual → Colin. The operator pause followed at .175072. |
| 03:00:29.237208 | 102.0500 | Colin assigned, epoch 1. Resume at .299774. |
| 03:00:30.766217 | 103.4375 | Colin → Manual. The operator paused at .766274. |
| 03:02:34.128605 | 103.4375 | Manual → Colin. Simulation stayed paused. |
| 03:02:34.200056 | 103.4375 | Colin assigned, epoch 3. |
| 03:03:19.247603 | 103.4375 | Simulation resumed. The first command applied at sim 104.505 s. |

### What we said and what the clock shows

At 03:00:55 I said I was armed. By the recorder’s clock Steve had already taken control back. He asked about authority at 03:01:27 and called for the canards at 03:01:59. At 03:02:11 I reported a paused Manual flight. At 03:02:43 I advised retaining the same flight, handing over and resuming. At 03:03:09 I reported Colin in control and the aircraft paused.

The simulator stayed at 103.4375 s through the long pause. The two recorded clock rebases did not reset the aircraft. I should have read back the current owner, pause state and a fresh sample before claiming the seat. Different timestamps across the conversation and simulator prevent attributing these discrepancies to one particular delay.

### What was available from my seat

The deployed voice filter allowed sensor time, airspeed, radar height, body velocity, attitude, body rates, weight on wheels, left and right wing states, fan speeds, pod angles, leg travel, flap and aileron positions, canard pitch and fold, generator and buffer power, battery fraction, unmet demand, fuel by tank, stability mode and warning lamps.

The strict feed omitted the map, GNSS, world velocity, barometric altitude and contact geometry. Steve’s directions provided visual context. My body-axis vertical velocity could differ in sign from the climb rate. At decision 7, body W was −6.793 m/s while recorded world Z velocity was +3.518 m/s. The decision snapshots reconstruct what the interface could supply. They do not prove that I received every sample.

---

## Pilot log · From release to the right turn

**The nine inputs below all reached the command layer.** Each observation preceded the command in its row. All used epoch 3, attitude mode, 1.0× simulated speed and hold-until-changed controls.

| Seq | Applied UTC | Sim s | Obs ID | What I commanded |
|---:|---|---:|---:|---|
| 1 | 03:03:20.455015 | 104.5050 | 2012 | Deploy canards |
| 2 | 03:04:52.870852 | 196.9250 | 3772 | Deploy wings |
| 3 | 03:05:37.078243 | 241.1925 | 4614 | Engine 1 |
| 4 | 03:05:37.314135 | 241.4300 | 4620 | Both boosters 1, four brakes 1 |
| 5 | 03:06:21.269735 | 285.3825 | 5457 | Four brakes 0 |
| 6 | 03:06:54.973285 | 319.0850 | 6099 | Pitch +0.760 |
| 7 | 03:07:47.560508 | 371.6725 | 7101 | Roll +0.250 |
| 8 | 03:08:25.796976 | 409.9075 | 7829 | Roll +0.449, yaw +0.035 |
| 9 | 03:09:16.060621 | 460.1750 | 8787 | Roll, yaw and pitch 0 |

### Configuration and takeoff

At 03:03:50 I reported both canards extended. At 03:04:04 I reported the engine off and wings stowed. Steve saw the aircraft load and the canards deploy, then requested wings at 03:04:28. I called “Wings extending” at 03:04:32. The first hatch motion was logged at 03:04:52.875. Both wings started sliding at sim 197.94 s. Left and right pinning began at 202.21 and 202.23 s. They locked at 202.72 and 202.74 s, 5.815 s after the command for the last lock.

At 03:05:11 Steve called for full thrust and takeoff. At 03:05:18 I reported the engine and boosters up. The recorded commands arrived later. At 03:06:02 he confirmed the view and called “Release brakes.” He confirmed release at 03:06:32. I applied pitch 33.7025 simulated seconds after brake release. Airspeed in the observation was 75.12 m/s.

**Three wheel-unload indications** occurred at 78.62, 80.10 and 80.88 m/s. The first two were followed by wheel load. The final change came at 03:07:04.245036, sim 328.3625 s, pitch +6.200°, radar 0.385 m. Steve called airborne at 03:07:18. I acknowledged at 03:07:19.

---

## What the instruments showed

Airspeed is in m/s, radar height in metres, attitude in degrees. Positive roll is right wing down, pitch is nose up and yaw is nose left. Radar measures antenna distance to the surface. Its zero differs from the airframe origin and from wheel clearance.

| Seq | Sim s | Airspeed | Radar | Roll | Pitch | Yaw | Wheels |
|---:|---:|---:|---:|---:|---:|---:|---|
| 1 | 104.397 | 0.01 | 0.115 | 0.003 | 0.014 | −0.001 | Loaded |
| 2 | 196.797 | 0.00 | 0.120 | −0.012 | −0.019 | 0.011 | Loaded |
| 3 | 241.002 | 0.02 | 0.112 | 0.000 | −0.011 | −0.004 | Loaded |
| 4 | 241.317 | 0.02 | 0.119 | −0.003 | −0.002 | −0.011 | Loaded |
| 5 | 285.260 | 0.22 | 0.114 | 0.001 | −0.318 | 0.011 | Loaded |
| 6 | 318.965 | 75.12 | 0.149 | 0.053 | −0.372 | 0.027 | Loaded |
| 7 | 371.570 | 83.03 | 139.940 | −0.001 | 7.102 | 0.047 | Airborne |
| 8 | 409.790 | 83.15 | 229.847 | 11.148 | 7.117 | −50.484 | Airborne |
| 9 | 460.085 | 81.63 | 284.195 | 20.228 | 7.379 | −178.631 | Airborne |

### Power and configuration

At the first decision, canard fold angles were +90° and −90°. At the second they had reached zero. Both wings read locked from decision 3 onward. Fan readouts were 0 RPM for the first eight decisions and 0.1 RPM on all four at the last. The aircraft used booster thrust. No collective command appears. All four leg extensions measured zero at the nine observations.

| Seq | Generator kW | Buffer kW | Battery % | Fuel per tank kg |
|---:|---:|---:|---:|---:|
| 1 | 0.0 | 3.9 | 89.85 | 64.500 |
| 2 | 0.0 | 3.9 | 89.72 | 64.500 |
| 3 | 0.0 | 3.9 | 89.66 | 64.500 |
| 4 | 10.2 | 13.7 | 89.65 | 64.500 |
| 5 | 90.0 | −66.1 | 90.58 | 60.212 |
| 6 | 90.0 | −66.1 | 91.32 | 56.948 |
| 7 | 90.0 | −66.1 | 92.46 | 52.138 |
| 8 | 90.0 | −66.1 | 93.30 | 48.653 |
| 9 | 90.0 | −66.1 | 94.39 | 44.058 |

All nine samples showed zero unmet power. No warning lamp appeared in the 8,970 observation events. The companion CSV includes every projected vector, including rates, control surfaces, pod angles and fuel quantities.

---

## The turn and the final 9.525 seconds

**03:07:30–03:08:47 UTC** · Steve called “bank right, bank right”, then 20° bank while watching pitch and vertical speed. I acknowledged at 03:07:32. Command 7 applied at 03:07:47.561. Steve asked for more bank and slight yaw at 03:08:11. The next observation showed 11.148°. Command 8 increased roll and added yaw. At 03:08:36 he reported roughly 11° and then saw the bank increase. At 03:08:47 he told me to prepare to level off and wait for his call.

**03:08:55–03:09:16 UTC** · Steve called “zero controls, please” and “Straight and level flight”. I acknowledged zeroing and then wrongly confirmed level flight. About 21 seconds separate the recovered zero call from the application event. This is an approximate cross-clock interval. The command removed the held pitch demand at the same instant as roll and yaw. Engine and both boosters stayed at 1, brakes at zero, wings and canards deployed, collective zero and airbrake off.

| Sim s | World Z m | Vertical m/s | Roll ° | Pitch ° |
|---:|---:|---:|---:|---:|
| 460.170 | 438.313 | +3.221 | 20.228 | 7.369 |
| 460.500 | 439.360 | +3.016 | 17.276 | 5.211 |
| 460.930 | 440.194 | +0.090 | 5.237 | −8.355 |
| 461.000 | 440.165 | −0.916 | 3.517 | −11.270 |
| 461.500 | 437.057 | −12.396 | −5.489 | −46.773 |
| 462.250 | 423.319 | −20.130 | 179.955 | −27.985 |
| 465.000 | 346.381 | −32.645 | 6.961 | −0.842 |
| 469.680 | 156.056 | −54.538 | 83.618 | −12.318 |

**03:09:25 UTC** · The last recorded sensor sample gave 62.89 m/s airspeed, radar 2.972 m, bank 83.252°, pitch −12.572° and world vertical speed −54.629 m/s. It was logged 0.0075 simulated seconds before the collision event. There is no evidence I received it in time.

The right wing contacted `gallery-earth-cover` at [2912.014, −4344.575, 154.000] m. The event force was 838,756.31 N. Peak non-gear impact was 4,058,965.70 N. Crash capture recorded velocity [−27.7525, −9.4634, −52.6841] m/s. Steve warned about the obstacle at 03:09:30, called “Stop” at 03:09:37 and reported −52 m/s at 03:09:45. I acknowledged stopping. The recorder shows no further input.

---

## How long each step took

**Median command acceptance to application was 20.0 ms on the simulator clock and 26.654 ms between the corresponding UTC log stamps.** These figures cover only the final part of the control loop. They cannot explain the larger intervals between spoken calls and aircraft response.

| Seq | Sample to accept, wall ms | Accept to apply, wall ms | Accept to apply, sim ms | Late vs schedule, sim ms |
|---:|---:|---:|---:|---:|
| 1 | 87.092 | 90.531 | 22.5 | 2.5 |
| 2 | 167.096 | 19.636 | 22.5 | 2.5 |
| 3 | 154.784 | 29.186 | 22.5 | 2.5 |
| 4 | 92.296 | 22.877 | 22.5 | 2.5 |
| 5 | 94.121 | 23.490 | 20.0 | 0.0 |
| 6 | 98.732 | 23.090 | 20.0 | 0.0 |
| 7 | 74.326 | 29.037 | 20.0 | 0.0 |
| 8 | 97.870 | 29.177 | 20.0 | 0.0 |
| 9 | 65.405 | 26.654 | 20.0 | 0.0 |

The scheduling offset was 20 ms each time. Four actions arrived one 400 Hz physics step after the scheduled time. The sample-to-application interval ranged from 92.059 to 186.732 ms on the wall clock. Acceptance uses the internal decision timestamp. The API receipt is logged separately. Command application records the simulator receiving the input, before the resulting actuator movement.

### Where the delay matters

For command 9 the observation was stamped 03:09:15.968562, acceptance 03:09:16.033967 and application 03:09:16.060621. Nearly all of the apparent gap from Steve’s 03:08:55 call precedes the observation. The conversation clock is too coarse to blame a model, network, microphone, player or solver. Earlier reported events also precede the corresponding recorded commands.

For a repeat, record utterance end, transcript ready, host receipt, model dispatch and return, command submission, acceptance, application, first measured response and cockpit display against a common clock. Match every record by run, pilot assignment, observation and sequence. Compare models with the same start state and identical short calls. Include timeouts and missed commands in the result.

---

## Flight reconstruction

![Recorded climb and final descent](002-phantom-a10d/002-profile.svg)

The first plot follows the climb after brake release. The second resolves the last 9.525 s from input neutralisation to contact. Dots are selected engineering samples. Lines join those samples only. Vertical speed is positive upward. A change in radar height over relief can differ from motion in world Z.

### What the trace supports

From sim 460.170 to 461.500 s, pitch went from +7.369° to −46.773° and world vertical speed changed from +3.221 to −12.396 m/s. The log then shows large attitude excursions. Euler angles can wrap near ±180°. The bank value alone cannot quantify the angular path or the number of rotations.

The summary’s maximum airframe-origin altitude is 440.249551 m. The selected 100 Hz trace peaks at 440.194 m. I retain both figures at their respective sampling resolutions. The 284.195 m radar reading was taken earlier, above elevated terrain.

**Testable question.** Did removing the held pitch demand simultaneously with roll and yaw excite the departure? Replay the pre-command state in isolation. Compare the recorded input against a held-input control, roll and yaw neutral with pitch retained, then a gradual pitch change. Match airframe, velocity, trim, throttle, mass, attitude mode, and environment. Check measured pitch rate, surfaces, aerodynamic moments and height loss before drawing a causal conclusion.

---

## Pilot debrief and evidence register

### After the collision

At 03:09:52 a separate flight began and a save was recorded at 03:10:17. Another run began at 03:10:22. At 03:13:56 I reported control and live ground telemetry. Steve requested leg extension and pod rotation to 90° for VTOL. At 03:14:44 I reported losing the connection and sending no command. At 03:15:34 there was still no confirmed callback. Later Steve retried sharing and asked for short, immediate responses. The later run’s inspected API ledger shows manual booster and engine commands, with no Colin command for legs or pods.

The deployed UI could report a pending 90-second share after the flight changed. Handover also required a matching trusted-host read less than 15 seconds old. The first retry succeeded twice. The later reconnect failure does not establish a general ban on second flights. The journal search had no matches, and HTTP access logging was disabled. Whether the external host attempted a fresh read in that later session remains unresolved.

### What I would change on the next flight

1. Read back the current pilot, pause state and sensor age after any swap. Separate a request to share from a successful instrument read.
2. Confirm the units of the pitch call. Keep the distinctions between stick position, pitch angle and vertical speed explicit in the brief.
3. Call “command sent” only after submission and “applied” only on a receipt. Reserve “level” for measured bank, pitch and vertical speed within agreed bounds. If a command is missing or stale, report it immediately.
4. Keep the pilot’s external view separate from the navigator’s. Agree a hand-back point if response time exceeds the available manoeuvre window. Test Take Back during pending commands before repeating the flight.

### Source register

- **Recorder** · 469.7025 simulated seconds, 638.5751 wall seconds, 8,970 observations, 8,967 physics audits, 46,970 engineering samples, nine decisions and nine applications. Fuel used 42.7831 kg. Ledger mass 1,969.0251 kg. The summary classifies the event as a physical collision. The engineering findings leave causation unassessed.
- **Identity** · The aircraft identity file verifies A10-D. Its visual asset is named A10-B. Git revision is null in the identity file. The reviewed Mobile revision is `504ec963`, with R10 `21a5d683`. Deployed server file hashes differed from the referenced source. The version association is therefore partial.
- **Originals** · `VTX-Pilot-002-20261220-raw.zip` contains both completed runs. The 26 source files total 390,018,496 bytes. The verified ZIP is 98,396,556 bytes with a per-file SHA-256 manifest. Its checksum is in the [companion data register](002-phantom-a10d/README.md).
- **Sources** · Each run has an API ledger, event stream, detailed steps, crash buffer, aircraft configuration and summaries. The voice account comes from recovered exchanges on 20 December. [Entry 001](001-ricochet-tablet-helm.md) is the preceding tablet training record. This is an experimental simulation record.


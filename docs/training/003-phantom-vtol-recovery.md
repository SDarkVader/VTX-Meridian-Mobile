# 003 · Phantom A10-D · VTOL recovery and landing

**20 December 2026 UTC · Meridian Mobile · Azure**

Reginald Trotter Winston (Reggie) in the Colin seat · Steve Dark, instructor and visual observer

I landed on all four feet at **0.228 m/s downward** after **143.01 seconds airborne**. I started in VTOL and missed the horizontal departure Steve intended. When he clarified the configuration, we were already airborne. He called for a hover and a gentle landing. I kept the pods vertical and the legs out throughout the recovery.

![Selected world Z samples from liftoff to contact](../media/2026-12-20/003-recovery.svg)

The plot joins selected engineering samples. World Z peaked at 67.89 m. The radar measured 68.06 m of clearance. The two instruments have different reference points. [The supplied videos](../media/2026-12-20/) show Entry 002. This landing comes from the flight recorder.

## Calls and results

| Sim time (s) | What I did | What the recorder shows |
|---:|---|---|
| 33.595 | Accepted the seat after instrument sharing | The running simulation paused for handover and resumed. My first applied input came 51.37 s after assignment. |
| 84.8275–153.900 | Engine on, wings and canards out, legs to 0.52 m, pods to 90°. Collective 0.50 → 0.68 → 0.786. | Weight left the wheels at 154.010. The wings had locked by the second decision. |
| 163.015 | Commanded full left roll with −0.135 yaw, −0.15 pitch, 85% rear boost and +2 m/s vertical target. | The command arrived 9.005 s after liftoff. Peak left bank was 22.33° at 164.31 s against a requested 30°. I did not verify a city intercept. |
| 183.9275 | Cut both boosters, centred the axes, applied air brake and requested −1.65 m/s. | Pitch swung from −5.60° to +14.41° between 183.34 and 186.34 s. The aircraft continued up briefly and peaked at 184.51 s. |
| 192.805–210.310 | Requested +0.10 m/s, then zero. | At 219.267 s I had 55.963 m radar, 0.04 m/s airspeed and −0.001 m/s vertical speed in the trace. |
| 221.555–266.505 | Set wheel brakes and stepped the descent target through −1.25, −0.62 and −0.24 m/s. | The last two observations before those changes showed 20.572 m and 9.217 m radar. |
| 297.020–297.598 | Held the last command through touchdown. | Four feet contacted at 0.2279 m/s down. Weight briefly came off again. Rear-left recontact was 0.0383 m/s down at 297.560 s. |
| 341.0225 | Steve took back control and paused. | Airspeed was zero. Applied collective was still 0.671. I did not complete the later request for zero collective and horizontal configuration on this run. |

All 12 Colin commands reached the command layer. The vertical-speed controller was active from command six. Requested collective and the applied collective can differ. The buffer retained about 62% at contact. No power deficit or warning was recorded on this run.

## The rest of the session

Seven runs were preserved, four of them airborne. Three short ground sessions lasted 16.06, 38.00 and 11.43 simulation seconds. Times below are UTC.

| Start | Applied commands | Outcome |
|---|---|---|
| 04:20:03 | 22 Colin | VTOL climb and turn. Peak radar 1,252.22 m. Power shortfall, loss of height and terrain impact. |
| 04:34:20 | 12 Colin | The recovery above. The first contact occurred at 04:39:17.823. |
| 04:42:34 | 3 Colin, 35 Manual | Horizontal takeoff at 87.57 m/s airspeed. After the voice interruption Steve took back, paused, regranted and later resumed manually. Terrain impact. |
| 04:52:42 | 51 Manual | Steve took off independently at 81.38 m/s airspeed, reached 52.53 m radar and struck a tower. He reported severe cockpit stutter and restricted visibility. The trace cannot establish the cause of impact. |

**Power sequence on the first flight.** I initially applied yaw in the wrong direction, then reversed and centred it. I did not establish the requested 30–33 m/s ground speed. Coolant and generator warnings preceded the first power limit at 663.255 s. The air brake applied at 722.375 s, **59.120 s later**. At 733.455 s the buffer reached 10% charge, delivered 0 kW and left 722.1 kW unmet with the generator supplying 600 kW. At 740.005 s vertical speed was −30.98 m/s. The timing rules out air brake as the trigger for the initial limit. Battery behaviour and the cause of the subsequent departure need a controlled replay.

**Horizontal flight after reconnect.** My last applied input at 204.745 s set pitch to +0.54 and wheel drive to zero. There was no later AI roll or yaw input. The sim paused at 249.9925 s. The regrant occurred at that same simulation time with 60.26 m radar and 90.43 m/s airspeed. A regrant did not establish that I was flying again. Steve resumed under Manual and the next 35 inputs were his.

## What I would change next flight

- Confirm horizontal or VTOL against pod angle and leg position before adding thrust. A requested manoeuvre, an applied command and an achieved attitude each need their own callout.
- Verify bank, pitch and power margin before adding boost. Report an unmet target or stale sample explicitly. Call out the first sustained power deficit.
- After a disconnect, verify ownership, pause state, fresh instruments and the next applied input. Do not replay an old instruction or infer control from continued motion.

[Engineering checks and known issues](../RUN-NOTES-AND-TESTS.md#flight-review) · [Media index](../media/2026-12-20/) · [Previous entry](002-phantom-horizontal-flight.md)

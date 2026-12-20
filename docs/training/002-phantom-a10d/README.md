# Pilot record 002 · Phantom A10-D · 20 December 2026

This is the portable data extract for the Meridian Mobile flight. All wall times are UTC on 20 December 2026. Simulation time stops during a pause. Values were transcribed from bounded queries of the recorded Azure evidence. Keep this extract alongside the raw archive for full-resolution analysis.

| File | Interpretation |
|---|---|
| 002-commands.csv | All nine Colin commands on 20261220T025847-789f50. Join to instrument rows by run, sequence and observation ID. The nested JSON records the requested fields. Omitted axes retain their prior settings. |
| 002-instruments.csv | All flight instrument fields in the strict projection at each decision, reconstructed from the logged observation. The first three columns are engineering join keys. These rows do not prove message delivery. |
| 002-engineering-only.csv | Additional recorded data outside the pilot projection. GNSS, barometric altitude and world velocity. |
| 002-liftoff.csv | Three changes of weight on wheels from true to false after rotation. The last change preceded sustained flight. The times are observation event times. |
| 002-flight-samples.csv | Selected rows from the 100 Hz engineering trace, including the final descent. Time steps are irregular. Values are rounded to three decimals. The three pil_* columns read zero in this selection even through commanded manoeuvres. Use the applied-control events for the command history. |
| 002-preceding-flight.csv | Five earlier inputs on 20261220T025218-d55006. Never combine these with the nine input rows of the retry. |

Body velocity uses forward, left and up. Positive roll is right wing down, pitch nose up and yaw nose left. The three body rates follow the same signs. Angles use degrees and rates use degrees per second. The command axes are normalised. Radar height is antenna to surface along gravity. World Z is a separate coordinate. Wing and control arrays use left then right. Four-corner vectors use FL, FR, RL, RR. SOC is a fraction. A negative buffer power is the recorded sign. A blank warning list is an empty array.

The timing fields use the observation and acceptance stamps from pilot_decision.timing, the separate pilot-api.jsonl receipt, and control_applied's event UTC and applied_sim_t_s. Millisecond fields use differences on one clock only. Application indicates a command reached the simulated command layer. Actual actuator travel takes additional time. No microphone timestamps were available for a calibrated speech-latency measurement.

## Source integrity

The full private Azure archive is VTX-Pilot-002-20261220-raw.zip. It contains 26 original files in two flight folders plus SHA256SUMS. The copy was verified byte for byte. Raw file size is 98,396,556 bytes. Archive SHA-256 is f39a5a44f08c934269dd9d0acf2d9c9caa8ed51694ee98543909dc633b85be28. The smaller extract contains selected telemetry and all 14 commands. Its checksums apply only to this extract.

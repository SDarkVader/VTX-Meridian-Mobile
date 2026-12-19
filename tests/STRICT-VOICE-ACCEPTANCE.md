# Strict voice acceptance

- Manual is the default. Share instruments is read-only and does not move the vehicle.
- Only the owner can assign or revoke the voice seat. Handover alone sends no input.
- An owner voice command, while the seat is granted, can submit one combined bounded input; no second tap.
- Silence, empty or invalid inputs, expired or replayed tickets, wrong clients, world requests and legacy controls do not write.
- Take back works without the voice connection and revokes in-flight work.
- Separately verify phone microphone, live Azure instruments, command-to-applied latency and real feedback; local admission tests are not live flight evidence.

## Do not regress the known-good Manual baseline

- Keep the last verified Mobile/R10 viewer and installed solver intact. Use a separate checkout; compare the full candidate tree and reject unexpected differences.
- Start only the server and preview. Do not post a mission, select any start preset, resume, place the craft or send an actuator input during launch or readiness checks. Fresh startup must be idle Manual inspection, no active run or accepted decisions.
- Check a fresh and a returning phone tab before deliberately starting a run. Read-only network traffic may load the viewer; do not accept unsolicited mutation from stale browser state.
- Separately, with the operator's normal chosen start and no AI seat, compare the visible vehicle, submitted Collective, accepted control and delivered solver readout with the known-good baseline. Record any mismatch; do not call VTOL approved from idle or simulated fixtures.
- Azure is a final check, not the development test bench. Measure live speech and controls separately. Never report an acknowledgement as a solver application.

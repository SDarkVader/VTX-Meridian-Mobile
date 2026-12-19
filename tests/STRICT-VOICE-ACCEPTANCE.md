# Strict AI pilot acceptance

The model receives only **its own aircraft’s instruments and the operator’s current voice instruction**. No map, world coordinates, other-player state, mission data, scripts, old pilot tools, or credentials. The human keeps the cockpit and the world view. A voice turn can produce one bounded setpoint proposal; only the owner can arm the seat and approve the exact values. The R10 ECU remains responsible for actuator control.

- **Passed locally against R10:** the voice host was denied world and owner routes; exactly one owner-approved yaw-neutral input was accepted; taking manual control cancelled an outstanding proposal and denied subsequent voice turns.
- **Not yet verified end to end:** microphone capture, OpenAI model response through this boundary, and strict voice flight on an actual phone. Earlier AI flights do not count as passes for this profile.

For the first live test, start with a **parked Phantom**. Verify that the model reads fresh instruments but cannot act in manual. Then explicitly offer it the seat, speak one neutral yaw command, and verify that **nothing is sent before owner approval**. Confirm the solver’s readback, then take manual control and verify that an unapproved proposal can no longer apply. No takeoff, scripts, or world access in this first test.

See the [strict voice setup](../docs/STRICT-VOICE-PILOT.md) and the [automated regression](test_voice_pilot_boundary.py).

# Meridian Mobile: solver-authoritative Phantom view

This offline candidate layers one change over approved cockpit commit
`a9d55364e934a773c011ab366ae1ff34da1a8b26` on the same R10 source
`21a5d683df6851835d1ffb3f19b076997356b563`. It changes only the Mobile
`app.js` output, not the native game, plant, R10 flight-control law, pilot
permissions, or the approved manual controls.

- Mobile refuses scheduled scenery or passenger actors as the selected aircraft.
- The live Phantom uses the latest solver body poses and joints without
  interpolated body poses or calculated sub-frame wheel rotation. Missing
  Phantom state is not replaced with a prediction. Explicit recorded replay
  remains separate.
- The flight controller can still move a surface in manual: the pilot owns
  stick input, while the ECU computes the actuator outputs. The viewer neither
  substitutes an autonomous controller nor neutralizes the ECU's output.

```sh
node scripts/stage-ecu-view.mjs /path/to/pinned-r10/public /tmp/meridian-ecu
node tests/verify-ecu-view.mjs /tmp/meridian-ecu
node scripts/stage-ecu-view.mjs --verify /tmp/meridian-ecu
```

This stages and verifies the previous 286-file build first, then checks the
exact new `app.js` digest and runs both regression suites. The final verifier
checks all 286 files again. For comparing an
already staged candidate to the original manifest, 285 files must match and
`app.js` must match [the new digest](mobile-ecu-app.sha256).

The 19 December field report showed rudder deflection with zero yaw input on a
live Mobile HUD. Pinned R10's attitude mode routes combined pilot and
stabilization demand to the rudder. An eight-second offline run at the same
Meridian departure with zero Collective stayed within 3 mm of its start.
With the generator off and a single retained full-Collective test input,
the battery still delivered about 18 kN of peak total fan thrust, and a
contact failure reproduced with attitude assistance both on and off. Neither
test reproduced or established the cause of the original sustained runway
twist. No Azure rerun is required for these results; do not use them as
evidence of successful manual VTOL or as a reason to change the ECU.

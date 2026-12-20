# Strict voice pilot boundary (Phantom A10-D)

For the separate Vercel, Azure and OpenAI API choices, see [Hosting and model connections](HOSTING-AND-MODEL-CONNECTIONS.md).

The model receives exactly two data items: typed instruments from its own
aircraft and the operator's current voice transcript. The trusted voice
host sends only the nested `model_input` object to the model, in a fresh,
tool-free request. It must not send tickets, headers, secrets, browser
state, prior conversations, or any other application context. Do not enable
web, MCP, computer, file, shell, or function tools for that model. The
model is not an HTTP client for this service.

The allowed model output is a single JSON object with one or more of
`collective`, `pitch`, `roll`, and `yaw`, as finite normalized numbers.
An empty object abstains. No code, maneuver sequences, heading/navigation
targets, waypoints, configuration, script text, or world data are supported.
R10's ECU interprets the accepted setpoint; this layer never drives
actuators directly or changes the stability mode.

<a id="flight-host"></a>

## Optional full flight host · 20 December 2026

The default voice host keeps the four-axis contract above. An operator can opt into a separate trusted flight host on the protected Azure preview. The launcher accepts `VTX_FLIGHT_HOST_SHA256`, the lowercase SHA-256 digest of the complete flight Authorization value including its bearer prefix. Supply it through the protected host environment. Keep the bearer outside the repository, browser and model input. This mode requires an exact HTTPS origin and a credential distinct from the owner, ordinary voice host, parked host and read-only reader. It disables the ordinary and parked host routes while enabled.

1. The owner selects **Share instruments**. A read grant lasts up to 90 s. A successful host read at `/api/voice-seat/instruments` makes the link current for 15 s on that run, authority epoch and clock. Only the owner can select **Give AI control**. If the simulation was paused, it stays paused until the operator resumes.
2. Under `/api/voice-seat`, use `/turn` for one seat-bound ticket and `/execute` for one nonempty change to R10 `COMMAND_FIELDS` or `airbrake`. R10 validates types and limits. Tickets last at most 12 s. The full host can request configuration and stability mode changes. Omitted fields may stay active.
3. Execution returns the sequence and scheduled simulation time. POST the same ticket to `/receipt` for the latest submitted sequence while the seat is usable. An accepted command alone cannot confirm attitude, actuator travel or continued operator contact.
4. **Take back control** returns to Manual, pauses, revokes the seat and cancels pending work. Reconnect does not authorise replay. Check the held controls before resuming.

See the [offline full-seat fixture](../tests/verify_full_seat.py) and [live handover observations](training/003-phantom-vtol-recovery.md). The host instructions below describe the default profile unless specified.

## Start a separate test session

In an already staged, disposable Meridian checkout, copy the updated
`runtime/pocket_fleet_candidate.py` and `runtime/voice_pilot_boundary.py`
into the simulator root. For the phone handover button, use
`node scripts/stage-azure-voice-view.mjs /path/to/pinned-r10/public /tmp/voice-view`
to build the verified ECU-only viewer plus the owner control. Do not enable this for an active mission or reuse production credentials.

```sh
python /path/to/staged/pocket_fleet_candidate.py --root /path/to/staged \
  --session /tmp/meridian-strict-voice --fleet-preview --strict-voice
```

For Azure, add `--azure-preview-origin "https://<vm-name>.<region>.cloudapp.azure.com"`
and use the existing protected HTTPS reverse proxy. The solver still binds only
to loopback. The proxy must preserve the configured Host, and browser Origins
must match it exactly on voice-boundary routes. Do not open the solver port.
The strict profile refuses legacy MCP and Vercel Sandbox in this mode,
does not issue a raw pilot credential, and blocks the old voice macro,
decision and handover endpoints. Host support is not a voice-client deployment.

## Trusted host and explicit owner

On the protected Azure phone cockpit, the first row still has four controls.
The second row holds the two existing controls and the AI seat control.
**Share instruments** keeps you in Manual; once the trusted host reads a
fresh sample, press **Give AI control**. The server pauses, assigns the
seat, and resumes only if you were running before. **Take back control**
works without a voice connection and returns the sim to Manual, paused.
The manual-controls drawer is unchanged. Only the owner can hand over the seat. While it is granted, a deliberate spoken command authorizes one bounded input, without a second tap.


For the first readback, keep the aircraft in Manual. The owner grants a
90-second window with `POST /api/voice-seat/observe-grant` and an empty
JSON object using the owner bearer. The trusted voice host reads
`POST /api/voice-seat/instruments` with its separate host bearer and an
empty JSON object. This is instruments only: it creates no turn, never
claims the seat, and cannot send controls. The grant expires on a
run, authority/epoch, or pause/clock change and is cleared on arm/disarm.


- Give the trusted voice host only the token from `voice-host.json`. The
  owner keeps `ready.json` private. Neither file belongs in the model prompt.
- The owner pauses the run and explicitly selects AI pilot authority in the
  cockpit, then calls `POST /api/voice-seat/arm` with the owner bearer and
  an empty JSON object. Nobody can take the seat from the model/host side.
  The owner resumes. Existing Manual takeback, pause, or changing the run
  prevents a pending voice action from being accepted.
- The trusted host sends only the owner's final deliberate instruction to
  `/api/voice-seat/turn`, holding the one-use ticket outside the model prompt.
  It sends the bounded result to `/api/voice-seat/execute` as
  `{"ticket":"…","controls":{…}}`. Empty controls do nothing.
- The ticket expires after 12 seconds or on changes to authority, run, clock
  or action sequence. Take back cancels in-flight work and returns the sim to
  Manual, paused. No scripts, retries, automatic fallbacks or old control paths.

The trusted bridge is responsible for delivering the owner's real voice
transcript and keeping provider requests stateless and tool-free. This repo
does not yet provide microphone capture, a model-provider client, or a
direct connection to a ChatGPT voice call. The host cannot claim the seat or send inputs without a valid seat-bound ticket.

```sh
python tests/test_voice_pilot_boundary.py
python tests/verify_voice_pilot_local.py /tmp/meridian-strict-voice
```

The first suite uses an isolated HTTP application and fake backend. The
second requires a fresh local simulator, is unrelated to a live player session,
and checks admission of two combined neutral setpoints (not a flight script).

### One-use external instrument proof

The optional startup argument is the SHA-256 digest of the full randomly
generated reader Authorization header, not the reader secret. Keep the
header outside chat, logs and GitHub. While still in Manual the owner uses
**Share instruments**. A trusted client may then POST an empty JSON object to
`/api/voice-seat/paired-instruments` over the pinned HTTPS origin. The pending
owner grant expires after 90 seconds and is tied to the current run and clock.
The reader returns only the same projected instrument fields, once per
preview launch. It cannot arm, propose, execute, read world data or mark the
full AI pilot as connected. This proves remote telemetry, not voice control.

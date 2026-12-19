# Strict voice pilot boundary (local, Phantom A10-D)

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

## Start a separate local test

In an already staged, disposable Meridian checkout, copy the updated
`runtime/pocket_fleet_candidate.py` and `runtime/voice_pilot_boundary.py`
into the simulator root. Use the normal pinned runtime dependencies and
viewer. Do not enable this for an active mission or reuse production credentials.

```sh
python /path/to/staged/pocket_fleet_candidate.py --root /path/to/staged \
  --session /tmp/meridian-strict-voice --fleet-preview --strict-voice
```

This profile binds to loopback. It refuses legacy MCP and remote sandbox
configuration (Vercel or Azure), does not issue a raw pilot credential, and blocks the old
voice macro, decision, and handover endpoints. The normal hand-flown
Mobile cockpit remains separate. Don't expose this service through a
reverse proxy in this stage. No Azure or provider changes are included.

## Trusted host and explicit owner

- Give the trusted voice host only the token from `voice-host.json`. The
  owner keeps `ready.json` private. Neither file belongs in the model prompt.
- The owner pauses the run and explicitly selects AI pilot authority in the
  cockpit, then calls `POST /api/voice-seat/arm` with the owner bearer and
  an empty JSON object. Nobody can take the seat from the model/host side.
  The owner resumes. Existing Manual takeback, pause, or changing the run
  prevents a pending voice action from being accepted.
- The trusted host posts the current transcript as `{"voice_transcript":"…"}`
  to `/api/voice-seat/turn`. It holds the one-use `ticket` out of band.
  After a model reply, it posts `{"ticket":"…","controls":{…}}` to
  `/api/voice-seat/proposal`. This does **not** send anything to the aircraft.
- Show the exact proposed controls to the owner. The owner must approve those
  exact numbers separately with their bearer at `/api/voice-seat/approve`,
  providing `approval_ticket` and `controls`. The proposal expires 12 seconds
  after the original observation or on any change of authority, run, clock
  revision, or action sequence. A refused or expired ticket cannot be replayed.
- `POST /api/voice-seat/disarm` with the owner bearer clears the pending
  proposal and returns the owned seat to manual, paused. There is no
  autonomous continuation, command queue, retry, failure fallback, or mode
  switch added by this gateway. A setpoint already accepted by R10 is still
  governed by the stock ECU and authority handback.

The trusted bridge is responsible for delivering the owner's real voice
transcript and keeping provider requests stateless and tool-free. This repo
does not yet provide microphone capture, a model-provider client, or the
approval panel. The host credential alone can neither arm nor actuate.

```sh
python tests/test_voice_pilot_boundary.py
python tests/verify_voice_pilot_local.py /tmp/meridian-strict-voice
```

The first suite uses an isolated HTTP application and fake backend. The
second requires a fresh local simulator, is unrelated to a live player session,
and checks admission of one yaw-neutral setpoint (not a flight script).

# Meridian Mobile: one viewer, one world

The Mobile build still uses the same viewer, cockpit, radio, vehicle assets and
authoritative Meridian world. It checks the world identity in the live view
before drawing a scene. It no longer ships or falls back to the desktop/offline
ride snapshot. If the solver is down or its world does not match the preview,
Mobile reports the failure rather than flashing a different world.

A **Pilot Only** session does not start the browser viewer. It runs the pinned
R10 Phantom A10-D simulator with the existing role boundary. No terrain JSON,
browser application, WebSocket viewer, or public assets are served. The one
canonical Phantom GLB in the staged filesystem is required by the simulator's
aircraft identity check; it is not another rendered vehicle or a second world.
The solver still loads the original collision world and uses the same physics.
The stock fleet viewer remains a separate launch mode, not a different world.

## Run locally, without a deployment

Use disposable output and session locations; never use installed game data.
Start with native source at `21a5d683df6851835d1ffb3f19b076997356b563`.
The stager checks an explicit runtime manifest against the source bytes and
rejects missing or modified inputs. It does not clone the game's public tree.

```sh
python3 scripts/stage-pilot-only.py /path/to/pinned-native /tmp/meridian-pilot
python3 /tmp/meridian-pilot/pocket_fleet_candidate.py \
  --pilot-only --root /tmp/meridian-pilot --session /tmp/meridian-pilot-session \
  --serve-mcp
# In a second terminal, to exercise the parked run:
python3 tests/verify-pilot-only.py /tmp/meridian-pilot-session
```

Use the native runtime dependencies (MuJoCo 3.17.0, NumPy, SciPy, FastAPI and
Uvicorn); add MCP for Streamable HTTP and the integration check. The reference
test used Python 3.12, NumPy 2.3.5, SciPy 1.17.0, FastAPI 0.141.1, Uvicorn
0.52.1 and MCP 1.29.0. This source manifest is not a transitive dependency lock.

The owner uses a separate, temporary operator credential to select the pinned
Phantom mission and pause, take over, or end it. The pilot has only its scoped
instruments and current pilot commands. Do not pass the local readiness file
to the pilot: it contains both credentials. Pilot Only records positions, not
engineering logs. No new waypoint, combat or routing features are enabled.

The human viewer is staged as before; see [build instructions](BUILD-AND-GALLERY.md).
This change does not add a renderer, duplicate the scene, alter any accepted
cockpit, alter the native game, or deploy a new preview.

## Regression checks (no deployment)

```sh
python3 tests/test-stage-pilot-only.py
node tests/verify-mobile-world-startup.mjs /path/to/staged-mobile-public
```

The JavaScript test exercises the bootstrap from the **staged viewer**: a
matching scene draws once; a missing or mismatched world never draws or triggers
fallback; a failed live identity does not fetch a scene. It does not substitute
for a browser rendering check. Before each preview acceptance, record phone-
and tablet-width network requests and visible pixels on the exact artifact.
Use the real grounded MCP check above for pilot scope, live samples and
takeback. Treat CI, build, and hosted startup as separate receipts. If a green
test misses a build failure, capture its exact error and add a reproducer at
the failing layer before fixing it.

Before preview preparation, run the package gate against the **actual** fresh
staging directory, before launching it:

```sh
python3 tests/verify-pilot-artifact.py /tmp/meridian-pilot
```

The historical 547.61 MB Vercel function included a ZIP of the full frontend.
This gate rejects that archive, unexpected files, and packages over the local
45 MB source budget. It checks the actual staged bytes and excludes installed
dependencies from that measurement. It does not claim to test or pass a
Vercel function build. A future hosted candidate also needs a receipt from
its own real package and a real startup/handover test.

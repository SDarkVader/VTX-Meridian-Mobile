# VTX Meridian Mobile

The private mobile browser interface for Vaderland's Meridian simulator. This repository owns the mobile UI, radio presentation, fleet cockpit layouts and mobile staging scripts. The [VTX flight-sim repository](https://github.com/SDarkVader/-vtx-flight-sim) continues to own the native Windows game, vehicle models, world assets and MuJoCo physics. This is not a fork, replacement Windows build, or production deployment.

## Pinned upstream

Start with a clean, disposable checkout of VTX flight-sim at [21a5d683df6851835d1ffb3f19b076997356b563](https://github.com/SDarkVader/-vtx-flight-sim/tree/21a5d683df6851835d1ffb3f19b076997356b563). Obtain the project's normal assets and dependencies there. The mobile import contains no copied GLBs, native installer, session data or credentials. Stage the existing browser files separately:

```sh
python3 scripts/stage-pocket.py /path/to/vtx-flight-sim/public /tmp/vtx-pocket-base
node scripts/stage-mobile.mjs /tmp/vtx-pocket-base /tmp/vtx-meridian-mobile
```

The staging script validates the tested browser source hashes, composes the mobile overlays, and writes only to a fresh output directory. It fails rather than patching an unrecognised upstream build. If the source hashes differ, recover the matching staged assets or deliberately validate an updated upstream; do not bypass the pin. The result needs the matching private solver session to supply telemetry. Serving the static files alone does not run the simulator.

## Scope

- Private preview UI: Phantom A10-D, Argon R6, Harpie, Ricochet RC-01, Nevaldi NV-001 and JS-Habilis.
- Nevaldi and Habilis are **inspection-only in this import**. Their mobile layouts were checked in browser using recorded solver frames, not a hosted live manoeuvre.
- Compact header is a mobile-only review candidate. Core camera actions remain under View and the original radio control keeps playback separate from panel visibility. Full fleet live acceptance is still pending.
- `runtime/` contains the optional private preview adapter and telemetry presentation; use only with a disposable, pinned simulator and a separate session directory. No Vercel deployment or setup runs from this repository by default. Do not put session URLs, bearer tokens, saved runs or local music in git.

The Windows→mobile boundary is the pinned source/assets and the solver's versioned observations. Changes to Windows rendering, controls or installer are not part of this repo. See [cockpit review constraints](docs/MOBILE-COCKPIT-DEFAULTS.md) for what to preserve and check before a preview.

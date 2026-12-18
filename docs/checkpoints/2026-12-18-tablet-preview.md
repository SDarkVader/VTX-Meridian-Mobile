# Android tablet preview checkpoint · 18 December 2026

The 20-minute private preview expired; this is a recovery record, not a running deployment. Native baseline: `21a5d683df6851835d1ffb3f19b076997356b563` in `SDarkVader/-vtx-flight-sim`. The Windows build was not changed. See [Training Entry 001](../training/001-ricochet-tablet-helm.md) for the actual run and operator calls.

## Preserve this preview behavior

- **Compact tablet presentation:** The same mobile selector must drive `pocket-mobile.js`, `pocket-compact-header.mjs`, and the staged `vtx-env/cockpit-radio.js`. The observed bug was a 1,000 CSS px limit in the old touch check. The staged replacement is:

  ```js
  matchMedia(new URLSearchParams(location.search).get('mobile') === '1'
    ? 'all'
    : '(max-width: 800px), (pointer: coarse)')
  ```

- **Timing strip:** Do not use `#viewport.after(timing)` inside the horizontal cockpit workspace. Its flex basis consumed the row and clipped an otherwise rendering WebGL canvas. Mount it after the enclosing `main` with `(document.querySelector('main') ?? header).after(timing)`. Give the output `flex: 0 0 auto; width: 100%`. Timing stays opt-in. The old private URL worked on the physical tablet with timing omitted; the corrected mount was separately validated with visible 3D in a tablet-width Chromium fixture.
- **Radio:** The top-right button toggles the panel on both camera views; hiding it is not power-off. The wider/forced-mobile selector was verified against the radio module. Do not change the Android music folder picker. Steve reported playing music during the live session; that report is not a new folder-selection regression test.
- **World startup:** Ship the staged startup JS/CSS, fonts and reflection probes from the protected preview, rather than fanning startup module loads out through the solver relay. Both pinned world routes returned the same 41,150,562-byte JSON; gzip of the exact snapshot was 11,455,217 bytes (SHA-256 `fb3e814ab4a1edff27b8aa284a8b1cae3cd6b6f75077c346c5d1ed357d43e97f`). Dynamic telemetry remains live and authenticated. Do not treat a responsive telemetry route or a READY frontend as proof the canvas is visible or the solver is still running.
- **Ricochet mobile selection:** After the picker closes, return the same still-selected boat’s helm to the top of the mobile viewport without changing desktop scroll. Hide unsupported/stale in-world Ricochet readouts rather than leaving stale numbers visible. Confirm on the pinned Hydrofoil Skis profile.
- **Live handover:** Let the observer load Ricochet before acquiring the native Colin seat. Starting it first correctly locks legacy vehicle selection and unberth, but the mobile panel has no Resume/End controls. Wire explicit helm lifecycle buttons in a later change; do not disable the ownership guard.

## Replay this acceptance, not the old deployment

Use one private preview and one solver only. At wide tablet size, check **actual runway/boat pixels** with both plain and timing URLs, no desktop flash, and that Radio opens/closes without stopping playback. Then get one physical-device check with Hydrofoil Skis: select on the tablet, acquire Colin, verify rudder and low-power motion. Do not include Windows, Nevaldi, or the folder picker. No rendered 2 km run or full-throttle water test was completed in this session.

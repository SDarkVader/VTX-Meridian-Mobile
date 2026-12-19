# Approved Meridian Mobile cockpit for Azure

This is the phone cockpit reviewed on 19 December 2026, packaged as a delta against
the existing Meridian Mobile stage. It is not the offline HTML mock. Use the
commit containing this release directory, not a moving branch, for the Azure test.

- R10 flight-sim source: `21a5d683df6851835d1ffb3f19b076997356b563`.
- Mobile staging baseline: `e7c7726df3008f063599a39f21bc402149bf92f4`.
- Four-across compact buttons; one Collective input; vertical speed is a readout.
  Yaw, pitch and roll snap to exact zero through ±0.04; other marks do not snap.
- Take manual control opens the original advanced controls in the lower scroll
  region; the view and instruments remain visible. No native, solver or pilot
  permissions changes are included.

## Build and verify offline

Use Git, Python 3 and Node.js and an unmodified `public/` directory from the
R10 commit above. The output directory must not exist.

```sh
node scripts/stage-approved-cockpit.mjs /path/to/pinned-r10/public /tmp/meridian-approved
node tests/verify-approved-cockpit.mjs /tmp/meridian-approved
node scripts/stage-approved-cockpit.mjs --verify /tmp/meridian-approved
```

The build publishes its output directory only after all file hashes match the
approved local viewer. For Azure, transfer that exact verified directory into
the existing protected staging layout. Run the last command against the Azure
candidate before switching the active viewer, and keep the existing viewer if
verification fails. Do not run a second build or patch the active directory in
place. The world must still be verified against the matching live solver; it is
not a bundled fallback. No credentials, host settings or deployment automation
are part of this release.

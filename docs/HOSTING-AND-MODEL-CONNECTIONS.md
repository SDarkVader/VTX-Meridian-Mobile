# Hosting and model connections are separate

| Choice | Purpose | How to select it |
| --- | --- | --- |
| Vercel Sandbox | Runs the pinned solver and protected Mobile preview inside an explicitly provisioned Sandbox. | `--sandbox-origin https://<sandbox-host>.vercel.run` |
| Azure VM | Runs the same pinned solver and Mobile preview on the VM. The solver listens on loopback. The VM's HTTPS reverse proxy serves the exact configured Azure hostname. | `--azure-preview-origin https://<vm-name>.<region>.cloudapp.azure.com` |
| OpenAI API | Optional model provider, not a hosting provider or cockpit connection. A trusted voice host may use the API to turn the model's isolated instrument-and-transcript input into a proposed setpoint. | Keep the API key on that trusted host. Do not put it in the solver, preview, browser, repository, or model input. |

Use **one hosting flag at a time**; neither hosting option was removed. No
hosting provider selection enables OpenAI, and selecting OpenAI is not a
request to deploy, restart a VM, grant pilot authority, or enable MCP.

## Protected Mobile preview

Build the [ECU-only Mobile viewer](MOBILE-ECU-VIEW.md) from the pinned R10
source. It is the reproducible 286-file front end for either host; the UI
does not need a separate build for each provider. Copy the Mobile runtime
files into the staged solver root, then use one of:

```sh
python pocket_fleet_candidate.py --root /path/to/staged --session /path/to/fresh-session \
  --fleet-preview --sandbox-origin "https://<sandbox-host>.vercel.run"
```

```sh
python pocket_fleet_candidate.py --root /path/to/staged --session /path/to/fresh-session \
  --fleet-preview --azure-preview-origin "https://<vm-name>.<region>.cloudapp.azure.com"
```

Replace the hostname placeholders. The Azure origin flag is built into this launcher;
do not reapply the older VM-side launcher patch.

For Azure, forward HTTPS through the protected reverse proxy to the solver
on local port 18772 (or the explicitly selected local port) with the
original Host header. Do not expose the raw solver port. Use the owner
browser credential only in the owner cockpit. Keep deployment-specific
origins and credentials out of checked-in configuration.

## Strict voice and the OpenAI API

The [strict voice boundary](STRICT-VOICE-PILOT.md) uses a loopback solver,
optionally behind the exact Azure HTTPS proxy. Its transport is not the
older optional MCP bridge and it does not expose the old pilot macros.
Strict mode rejects `--serve-mcp` and the public Vercel Sandbox flag.
The Vercel viewer remains a separate hosting option. The existing native
OpenAI API implementation is not removed or edited by this repository.

For an OpenAI API connection to the **strict** path, keep the OpenAI client
in the trusted voice host. Create a new Responses request for each voice
turn with `tools: []`, `store: false` and no conversation or previous response ID, and send only the boundary's
`model_input` envelope (typed aircraft instruments and the current voice
transcript). Keep the request ticket out of the prompt. Use a closed
[Structured Outputs schema](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses)
for a bounded numeric setpoint or abstention; validate the response again
at the boundary. With the owner-granted seat, a deliberate spoken command authorizes one input. Do not
send world data, scripts, application credentials or call the old
`/api/pilot/openai-decision` endpoint as a substitute. Invalid, incomplete
or refused responses mean no command. This describes the supported
provider seam, not an already wired or tested OpenAI microphone client.

No OpenAI request, Vercel deployment, or Azure restart is part of merging
this change.

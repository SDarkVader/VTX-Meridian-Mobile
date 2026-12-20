#!/usr/bin/env python3
"""Run the existing Meridian fleet viewer or the separate headless Phantom pilot service."""
import argparse
from contextlib import asynccontextmanager, AsyncExitStack
import json
import os
import re
from pathlib import Path
import secrets
import sys
from urllib.parse import urlsplit

def assert_inert_boot(lab):
    """Strict preview starts in stock inspection; never initialize an owner flight."""
    if (lab.active is not False or lab.authority != "manual" or lab.run_id is not None
            or lab.mission is not None or lab.pilot_owner is not None
            or lab.pending_pilot is not None or lab.action_sequence != 0
            or lab.action_log):
        raise RuntimeError("Strict preview must start in idle Manual inspection without a flight or input")

def preview_network(sandbox_origin=None, azure_origin=None):
    """Check exact, separate provider origins without changing solver or model selection."""
    local_hosts = ["localhost", "127.0.0.1"]
    if sandbox_origin is not None and azure_origin is not None:
        raise ValueError("Select only one preview host")
    origin = sandbox_origin if sandbox_origin is not None else azure_origin
    if origin is None:
        return "127.0.0.1", local_hosts, None
    label = r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?"
    domain = (rf"(?:{label}\.)+vercel\.run" if sandbox_origin is not None
              else rf"{label}\.{label}\.cloudapp\.azure\.com")
    if not re.fullmatch(rf"https://{domain}/?", origin):
        provider = "Vercel Sandbox" if sandbox_origin is not None else "Azure VM"
        raise ValueError("Use the exact HTTPS origin for the "+provider+" preview")
    origin = origin.removesuffix("/")
    # Azure TLS is terminated by an owner-controlled reverse proxy; the solver
    # is not a public listener. The explicitly provisioned Sandbox binds its own host.
    bind = "0.0.0.0" if sandbox_origin is not None else "127.0.0.1"
    return bind, [urlsplit(origin).hostname, *local_hosts], origin


def run():
    p=argparse.ArgumentParser()
    p.add_argument("--root",type=Path,required=True,help="Disposable VTX checkout with Pocket public tree")
    p.add_argument("--session",type=Path,required=True,help="Fresh dedicated data directory")
    p.add_argument("--port",type=int,default=18772)
    hosting = p.add_mutually_exclusive_group()
    hosting.add_argument("--sandbox-origin", help="Exact HTTPS origin for an explicitly provisioned Vercel Sandbox")
    hosting.add_argument("--azure-preview-origin", help="Exact HTTPS Azure preview origin behind a local TLS reverse proxy")
    p.add_argument("--serve-mcp",action="store_true",help="Enable authenticated Streamable HTTP MCP")
    p.add_argument("--strict-voice", action="store_true",
                   help="Strict owner-approved voice boundary on loopback (optionally behind the exact Azure HTTPS proxy)")
    mode=p.add_mutually_exclusive_group(required=True)
    mode.add_argument("--fleet-preview",action="store_true",help="Run the existing Mobile fleet viewer")
    mode.add_argument("--pilot-only",action="store_true",help="Run the pinned headless Phantom service")
    a=p.parse_args()
    if a.strict_voice and (not a.fleet_preview or a.serve_mcp or a.sandbox_origin):
        p.error("Strict voice requires --fleet-preview on loopback or the Azure proxy and no MCP")
    try:
        host, allowed_hosts, preview_origin = preview_network(a.sandbox_origin, a.azure_preview_origin)
    except ValueError as error:
        p.error(str(error))
    root=a.root.resolve(strict=True)
    session=a.session.resolve()
    if session.exists() or session.is_relative_to(root):
        p.error("Session must be a new directory outside the checkout")
    if a.pilot_only:
        if not (root/"pilot-only-r10.json").is_file():
            p.error("Stage the pinned Pilot Only package first")
    elif not (root/"public"/"pocket.css").is_file():
        p.error("Stage the Pocket public tree first")
    session.mkdir()
    os.environ.pop("VERCEL",None)
    for k in ("OPENAI_API_KEY","VTX_R10_COCKPIT","VTX_R10_DEVELOPER"):
        os.environ.pop(k,None)
    cockpit,pilot,developer=(secrets.token_hex(32) for _ in range(3))
    voice_host = secrets.token_hex(32) if a.strict_voice else None
    if a.strict_voice:
        pilot = None  # No legacy pilot credential in a strict voice session.
    os.environ.update(VTX_DATA_ROOT=str(session), VTX_DEFAULT_ENVIRONMENT="vaderland-33-meridian",
                      VTX_UNIFIED_VADERLAND="1",VTX_ENFORCE_RELEASE="0",
                      VTX_CLOUD_ACCESS_TOKEN=cockpit,MUJOCO_GL="disable",
                      VTX_PLAYER_SAVE="position")
    sys.path[:0]=[str(root/"src"),str(root/"native"/"runtime")]
    import uvicorn
    from fastapi.responses import JSONResponse
    from starlette.middleware.trustedhost import TrustedHostMiddleware
    import proving_access
    proving_access.register()
    from vtx import live_server as srv, player_position
    if a.strict_voice:
        from pocket_propulsion_interlock import install_mobile_propulsion_interlock
        install_mobile_propulsion_interlock()
    import meridian_grade, meridian_freight, r6_placement, harpie_visual, mission_authority
    import pilot_boundary
    r6_placement.install(srv)
    harpie_visual.install()
    meridian_grade.register_pin()
    srv._UNIFIED_WORLD=meridian_grade.ENVIRONMENT
    meridian_freight.install_departures(srv,root)
    # Mirror the order in the verified native Meridian launcher. The pilot
    # authority layer discovers the native families when it is installed.
    srv.parked_positions = session/"positions"
    if a.fleet_preview:
        import harpie_mission, boat_mission, meridian_vehicles
        harpie_mission.install(srv)
        boat_mission.install(srv)
        meridian_vehicles.install(srv, root/"native"/"runtime")
        from nevaldi_hover_presentation import install as install_hover_display
        install_hover_display(meridian_vehicles)
        if not all(hasattr(srv, name) for name in ("harpie_session", "native_helm", "meridian_session")):
            raise RuntimeError("Incomplete Meridian fleet adapter installation")
    mission_authority.install(srv, session)
    # Apply the native pilot request implementation only to its own bearer.
    # The browser uses the stock cockpit auth/cookie and origin checks.
    status=next(r.endpoint for r in srv.app.routes if getattr(r,"path",None)=="/api/pilot/status")
    srv.Laboratory.scoped_checkpoint_seats=True
    boundary=pilot_boundary.PilotBoundary(cockpit,pilot,developer,status,srv.invalidate_pilot)
    @srv.app.middleware("http")
    async def pocket_scope(req, proceed):
        if boundary.authorized(req,pilot):
            response = await boundary.dispatch(req,proceed)
            if a.pilot_only and response.status_code == 200:
                payload = json.loads(response.body)
                # No route context is part of the headless pilot contract.
                payload.pop("mission", None)
                payload.pop("objective", None)
                return JSONResponse(payload, headers={"Cache-Control":"no-store"})
            return response
        if a.pilot_only:
            operator_routes = {("GET","/api/pilot/status"), ("POST","/api/mission"),
                               ("POST","/api/operator"), ("POST","/api/stop")}
            if ((req.method,req.url.path) not in operator_routes or
                    not boundary.authorized(req,cockpit)):
                return JSONResponse({"detail":"Not available in Pilot Only mode"},status_code=403)
            if req.url.path == "/api/mission":
                try:
                    body = await req.json()
                except ValueError:
                    return JSONResponse({"detail":"Invalid mission"},status_code=400)
                if (not isinstance(body,dict) or body.get("airframe_variant") != "phantom-a10d"
                        or body.get("environment") != meridian_grade.ENVIRONMENT
                        or body.get("engineering_recording",False) is not False):
                    return JSONResponse({"detail":"Pilot Only requires position-only A10-D on pinned Meridian"},status_code=403)
            return await proceed(req)
        if req.url.path in {"/api/pilot/handover","/api/pilot/openai-decision","/api/native/permissions","/api/native/diagnostics"}:
            return JSONResponse({"detail":"Not available for this role"},status_code=403)
        if req.url.path=="/api/action" and req.method=="POST":
            try:
                body=await req.json()
            except ValueError:
                return JSONResponse({"detail":"Invalid action"},status_code=400)
            if not isinstance(body,dict) or body.get("authority")=="colin":
                return JSONResponse({"detail":"Pilot seat required"},status_code=403)
        return await proceed(req)
    srv.app.add_middleware(TrustedHostMiddleware, allowed_hosts=allowed_hosts, www_redirect=False)
    original=srv.app.router.lifespan_context
    manager,wrap,bridge_token=None,None,None
    if a.serve_mcp:
        from pocket_http_mcp import bind
        bridge_token=secrets.token_hex(32)
        manager,wrap=bind(root,a.port,pilot,bridge_token,preview_origin)
    @asynccontextmanager
    async def lifespan(app):
        lab=srv.get_lab()
        lab.native_pilot_gate=True
        lab.positions=player_position.Positions(session/"positions")
        lab.harbour_session.set_recording(False)
        world=await srv.world()
        if world.get("displayed_world_sha256")!=meridian_grade.PIN:
            raise RuntimeError("Wrong Meridian world; not starting")
        async with AsyncExitStack() as stack:
            await stack.enter_async_context(original(app))
            if manager:
                await stack.enter_async_context(manager.run())
            if a.strict_voice:
                assert_inert_boot(lab)
            ready=session/"ready.json"
            fd=os.open(ready,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
            with os.fdopen(fd,"w",encoding="utf-8") as out:
                json.dump(dict(port=a.port,world_hash=meridian_grade.PIN,access_token=cockpit,
                               token=pilot,pilot_token=pilot,pilot_scoped=True,mcp_token=bridge_token),out)
            voice_file = session/"voice-host.json"
            try:
                if a.strict_voice:
                    fd=os.open(voice_file,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
                    with os.fdopen(fd,"w",encoding="utf-8") as out:
                        json.dump({"port": a.port, "voice_host_token": voice_host}, out)
                yield
            finally:
                ready.unlink(missing_ok=True)
                if a.strict_voice:
                    voice_file.unlink(missing_ok=True)
    srv.app.router.lifespan_context=lifespan
    app = wrap(srv.app) if wrap else srv.app
    if a.pilot_only:
        inner = app
        async def headless(scope,receive,send):
            if scope["type"] == "websocket":
                await send({"type":"websocket.close","code":1008})
                return
            await inner(scope,receive,send)
        app = headless
    if a.strict_voice:
        from voice_pilot_boundary import MeridianAdapter, VoiceBoundary
        app = VoiceBoundary(MeridianAdapter(srv), cockpit, voice_host, public_origin=preview_origin,
                            browser_authorized=srv._authorized,
                            instrument_reader_sha256=os.environ.get('VTX_VOICE_READER_SHA256'),
                            flight_host_sha256=os.environ.get("VTX_FLIGHT_HOST_SHA256"),
                            parked_host_sha256=os.environ.get('VTX_PARKED_HOST_SHA256')).wrap(app)
    uvicorn.run(app,host=host,port=a.port,access_log=False,proxy_headers=False)

if __name__=="__mp_main__":
    # Ricochet's spawned harbour worker must recreate the release's registry.
    # The parent already installs these in run(); do not start another server.
    import proving_access, boat_mission, meridian_grade
    proving_access.register()
    meridian_grade.register_pin()
    boat_mission.install_worker()

if __name__=="__main__":
    run()

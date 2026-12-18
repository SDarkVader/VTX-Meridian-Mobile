#!/usr/bin/env python3
"""Opt-in fleet adapter candidate. Reuses the native Meridian sessions; private test only."""
import argparse
from contextlib import asynccontextmanager, AsyncExitStack
import json
import os
from pathlib import Path
import secrets
import sys
from urllib.parse import urlsplit

def run():
    p=argparse.ArgumentParser()
    p.add_argument("--root",type=Path,required=True,help="Disposable VTX checkout with Pocket public tree")
    p.add_argument("--session",type=Path,required=True,help="Fresh dedicated data directory")
    p.add_argument("--port",type=int,default=18772)
    p.add_argument("--sandbox-origin", help="Exact HTTPS origin for an explicitly provisioned sandbox")
    p.add_argument("--serve-mcp",action="store_true",help="Enable authenticated Streamable HTTP MCP")
    p.add_argument("--fleet-preview",action="store_true",required=True,help="Explicitly enable native Meridian fleet adapters for test")
    a=p.parse_args()
    host = "127.0.0.1"
    allowed_hosts = ["localhost", "127.0.0.1"]
    if a.sandbox_origin:
        u = urlsplit(a.sandbox_origin)
        if (u.scheme != "https" or not u.hostname or not u.hostname.endswith(".vercel.run")
                or u.netloc != u.hostname or u.path not in ("", "/") or u.query or u.fragment):
            p.error("Use the exact HTTPS hostname allocated by Vercel Sandbox")
        host = "0.0.0.0"
        allowed_hosts = [u.hostname, "127.0.0.1", "localhost"]
    root=a.root.resolve(strict=True)
    session=a.session.resolve()
    if session.exists() or session.is_relative_to(root):
        p.error("Session must be a new directory outside the checkout")
    if not (root/"public"/"pocket.css").is_file():
        p.error("Stage the Pocket public tree first")
    session.mkdir()
    os.environ.pop("VERCEL",None)
    for k in ("OPENAI_API_KEY","VTX_R10_COCKPIT","VTX_R10_DEVELOPER"):
        os.environ.pop(k,None)
    cockpit,pilot,developer=(secrets.token_hex(32) for _ in range(3))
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
    import meridian_grade, meridian_freight, r6_placement, harpie_visual, mission_authority
    import pilot_boundary
    r6_placement.install(srv)
    harpie_visual.install()
    meridian_grade.register_pin()
    srv._UNIFIED_WORLD=meridian_grade.ENVIRONMENT
    meridian_freight.install_departures(srv,root)
    # Mirror the order in the verified native Meridian launcher. The pilot
    # authority layer discovers the native families when it is installed.
    import harpie_mission, boat_mission, meridian_vehicles
    srv.parked_positions = session/"positions"
    harpie_mission.install(srv)
    boat_mission.install(srv)
    meridian_vehicles.install(srv, root/"native"/"runtime")
    from nevaldi_hover_presentation import install as install_hover_display
    install_hover_display(meridian_vehicles)
    mission_authority.install(srv, session)
    if not all(hasattr(srv, name) for name in ("harpie_session", "native_helm", "meridian_session")):
        raise RuntimeError("Incomplete Meridian fleet adapter installation")
    # Apply the native pilot request implementation only to its own bearer.
    # The browser uses the stock cockpit auth/cookie and origin checks.
    status=next(r.endpoint for r in srv.app.routes if getattr(r,"path",None)=="/api/pilot/status")
    srv.Laboratory.scoped_checkpoint_seats=True
    boundary=pilot_boundary.PilotBoundary(cockpit,pilot,developer,status,srv.invalidate_pilot)
    @srv.app.middleware("http")
    async def pocket_scope(req, proceed):
        if boundary.authorized(req,pilot):
            return await boundary.dispatch(req,proceed)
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
        manager,wrap=bind(root,a.port,pilot,bridge_token,a.sandbox_origin)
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
            ready=session/"ready.json"
            fd=os.open(ready,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
            with os.fdopen(fd,"w",encoding="utf-8") as out:
                json.dump(dict(port=a.port,world_hash=meridian_grade.PIN,access_token=cockpit,
                               token=pilot,pilot_token=pilot,pilot_scoped=True,mcp_token=bridge_token),out)
            try:
                yield
            finally:
                ready.unlink(missing_ok=True)
    srv.app.router.lifespan_context=lifespan
    uvicorn.run(wrap(srv.app) if wrap else srv.app,host=host,port=a.port,access_log=False,proxy_headers=False)

if __name__=="__mp_main__":
    # Ricochet's spawned harbour worker must recreate the release's registry.
    # The parent already installs these in run(); do not start another server.
    import proving_access, boat_mission, meridian_grade
    proving_access.register()
    meridian_grade.register_pin()
    boat_mission.install_worker()

if __name__=="__main__":
    run()

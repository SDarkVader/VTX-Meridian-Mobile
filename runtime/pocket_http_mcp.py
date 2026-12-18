"""Optional authenticated Streamable HTTP for the same four Pocket MCP tools."""
import asyncio
import hmac
import json
from pathlib import Path
from urllib.request import build_opener
from importlib.util import module_from_spec, spec_from_file_location
from mcp.server import Server
from mcp.server.streamable_http_manager import StreamableHTTPSessionManager
from mcp.server.transport_security import TransportSecuritySettings
from mcp.types import CallToolResult, TextContent, Tool
from starlette.responses import JSONResponse
from pocket_mcp import ALLOWED, RefuseRedirect

def bind(root: Path, port: int, pilot: str, bridge_token: str, external_origin: str | None):
    spec=spec_from_file_location("pocket_remote_upstream",root/"tools"/"vtx_pilot_mcp.py")
    upstream=module_from_spec(spec)
    spec.loader.exec_module(upstream)
    upstream.URL,upstream.TOKEN=f"http://127.0.0.1:{port}",pilot
    upstream.urlopen=build_opener(RefuseRedirect()).open
    upstream.native_ready={"pilot_scoped":True}
    call=upstream.call
    def allowed_call(path,payload=None):
        if (path,payload is None) not in ALLOWED:
            raise RuntimeError("Not available to the Pocket pilot")
        return call(path,payload)
    upstream.call=allowed_call
    server=Server("vtx-pocket")
    lock=asyncio.Lock()
    @server.list_tools()
    async def tools():
        listing=upstream.handle({"method":"tools/list"})
        return [Tool.model_validate(t) for t in listing["tools"]]
    @server.call_tool()
    async def tool(name,arguments):
        async with lock:
            try:
                result=await asyncio.to_thread(upstream.handle,{"method":"tools/call","params":{"name":name,"arguments":arguments}})
                return CallToolResult.model_validate(result)
            except KeyError:
                return CallToolResult(content=[TextContent(type="text",text="Unknown Pocket pilot tool")],isError=True)
    from urllib.parse import urlsplit
    host=urlsplit(external_origin or "").netloc
    manager=StreamableHTTPSessionManager(
        app=server,json_response=True,stateless=True,max_request_body_size=65536,
        security_settings=TransportSecuritySettings(
            allowed_hosts=[f"127.0.0.1:{port}",f"localhost:{port}"] + ([host] if host else []),
            allowed_origins=[external_origin.rstrip("/")] if external_origin else []))
    def wrap(app):
        async def combined(scope,receive,send):
            if scope["type"]=="http" and scope["path"]=="/mcp":
                auth=next((v for k,v in scope["headers"] if k==b"authorization"),b"")
                if not hmac.compare_digest(auth,b"Bearer "+bridge_token.encode("ascii")):
                    response=JSONResponse({"detail":"Pocket MCP credential required"},401,
                                          headers={"Cache-Control":"no-store","WWW-Authenticate":"Bearer"})
                    await response(scope,receive,send)
                    return
                await manager.handle_request(scope,receive,send)
                return
            await app(scope,receive,send)
        return combined
    return manager,wrap

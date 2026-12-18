"""Use the existing provider-neutral stdio MCP tooling with Pocket's pilot scope."""
import argparse
from importlib.util import module_from_spec, spec_from_file_location
import os
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, build_opener

class RefuseRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

ALLOWED = {('/api/pilot/status', True), ('/api/observe', True),
           ('/api/pilot/handover', False), ('/api/action', False)}

def run():
    p = argparse.ArgumentParser()
    p.add_argument("--root", required=True, type=Path)
    p.add_argument("--url", required=True)
    a = p.parse_args()
    u = urlsplit(a.url)
    local = u.scheme == 'http' and u.hostname == '127.0.0.1' and u.port is not None
    cloud = u.scheme == 'https' and u.hostname and u.hostname.endswith('.vercel.run') and u.netloc == u.hostname
    if (not (local or cloud) or u.path not in ('','/') or u.query or u.fragment or u.username or u.password):
        p.error("Use direct loopback or the exact HTTPS Vercel Sandbox origin; redirects are not allowed")
    token = os.environ.get("VTX_POCKET_PILOT_TOKEN", "")
    if not re.fullmatch(r"[0-9a-f]{64}", token):
        p.error("Set the scoped pilot token in VTX_POCKET_PILOT_TOKEN, not on the command line")
    spec=spec_from_file_location("vtx_existing_pilot", a.root.resolve()/"tools"/"vtx_pilot_mcp.py")
    mod=module_from_spec(spec)
    spec.loader.exec_module(mod)
    mod.URL, mod.TOKEN = a.url.rstrip("/"), token
    mod.urlopen=build_opener(RefuseRedirect()).open
    mod.native_ready={"pilot_scoped":True}
    original=mod.call
    def scoped_call(path,payload=None):
        if (path,payload is None) not in ALLOWED:
            raise RuntimeError("Pocket pilot access is limited to instruments, seat and action.")
        return original(path,payload)
    mod.call=scoped_call
    sys.argv=sys.argv[:1]
    mod.main()

if __name__=="__main__":
    run()

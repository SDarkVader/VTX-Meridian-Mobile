"""Compare original and grouped conifers on the verified offline mobile map.

Pass the staged public folder and pinned R10 repository. Include R10 src,
native/runtime and Mobile runtime on PYTHONPATH. The local laboratory is
stopped before Chromium starts. The page uses only fixture responses.
"""

from pathlib import Path
from urllib.parse import urlsplit
import json
import sys
import os
import tempfile
import mimetypes

os.environ.update(
    VTX_DEFAULT_ENVIRONMENT="vaderland-33-meridian", VTX_UNIFIED_VADERLAND="1"
)
import proving_access

proving_access.register()
from vtx.live_server import Laboratory, Mission
from pocket_propulsion_interlock import install_mobile_propulsion_interlock
from playwright.sync_api import sync_playwright

install_mobile_propulsion_interlock()
import meridian_grade, meridian_freight, vtx.live_server as srv

meridian_grade.register_pin()
srv._UNIFIED_WORLD = meridian_grade.ENVIRONMENT
meridian_freight.install_departures(srv, Path(sys.argv[2]).resolve())
public = Path(sys.argv[1]).resolve()
with tempfile.TemporaryDirectory() as data:
    lab = Laboratory(data_root=data)
    x, y = lab.world.default_departure
    lab.start(
        Mission(
            authority="manual",
            environment="vaderland-33-meridian",
            airframe_variant="phantom-a10d",
            departure=[x, y],
            time_scale=1,
            destination=[x + 80, y],
            phantom=dict(start_configuration="road", engines_running=False),
        )
    )
    world = json.dumps(lab.world_snapshot())
    print("World bytes", lab.world.environment_key, len(world), flush=True)
    views = []
    for _ in range(12):
        for _ in range(120):
            lab.integrate()
        views.append(json.dumps(lab.view()))
    lab.stop("End local render smoke check")

with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.getenv("MOBILE_CHROMIUM"),
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
    )
    page = browser.new_page(
        viewport=dict(width=412, height=915),
        is_mobile=True,
        has_touch=True,
        device_scale_factor=2.625,
    )
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on(
        "console",
        lambda m: (
            print(m.text[:140], flush=True)
            if m.type == "error" and "Failed to load" not in m.text
            else None
        ),
    )

    def route(r):
        path = urlsplit(r.request.url).path
        if r.request.method != "GET":
            return r.abort()
        if path == "/pocket-forest.mjs":
            # Test-only second layer with the original R10 instance ordering. Toggle
            # visibility in one render tick so city animation and camera time match.
            code = (
                (public / "pocket-forest.mjs")
                .read_text()
                .replace("export function buildPocketForest(", "function grouped(")
            )
            code += """
   export function buildPocketForest(T,instanced,w,g,geo,mat,items){
     const old=new T.Group();
     old.name="Original forest";
     old.visible=false;
     instanced(old,geo,mat,items);
     g.add(old);
     grouped(T,instanced,w,g,geo,mat,items);
   }"""
            return r.fulfill(body=code, content_type="text/javascript")
        if path == "/api/world":
            return r.fulfill(body=world, content_type="application/json")
        if path == "/api/view":
            return r.fulfill(
                body=views.pop(0) if len(views) > 1 else views[0],
                content_type="application/json",
            )
        if path == "/api/voice-seat/ui-status":
            return r.fulfill(json=dict(active=True, authority="manual"))
        f = (public / (path.lstrip("/") or "index.html")).resolve()
        if f.is_relative_to(public) and f.is_file():
            return r.fulfill(
                path=f,
                content_type=mimetypes.guess_type(str(f))[0]
                or "application/octet-stream",
            )
        return r.abort()

    page.route("**/*", route)
    page.add_init_script("window.__vtxNoRender=true")
    page.goto(
        "https://offline.invalid/?timing=1&debug=1",
        wait_until="domcontentloaded",
        timeout=90000,
    )
    try:
        page.wait_for_function(
            "window.__vtx?.modelReady && document.documentElement.dataset.pocketScene==='ready'",
            timeout=145000,
        )
        print("ready", flush=True)
        page.evaluate("""()=>{
    let {renderer:r}=__vtx, orig=r.render.bind(r);
    window.proof=null;
    r.render=function(s,c){
      const out=orig(s,c);
      if(c===__vtx.camera){
        window.__vtxNoRender=true;
        const layers=s.children.flatMap(o=>o.children.filter(n=>n.name==='Mobile forest'));
        const trees=layers.flatMap(g=>g.children);
        orig(s,c);
        orig(s,c);
        const pixels=r.domElement.toDataURL('image/png');
        const stats={data:pixels,gl:r.getContext().getError(),calls:r.info.render.calls,tris:r.info.render.triangles,tiles:trees.length,counts:layers.map(g=>g.children.reduce((a,m)=>a+m.count,0))};
        const old=s.children.flatMap(o=>o.children.filter(n=>n.name==='Original forest'));
        for(const layer of layers) layer.visible=false;
        for(const layer of old) layer.visible=true;
        orig(s,c);
        stats.same=pixels===r.domElement.toDataURL('image/png');
        stats.all=r.info.render.triangles;stats.allCalls=r.info.render.calls;
        for(const layer of layers) layer.visible=true;
        for(const layer of old) layer.visible=false;
        window.proof=stats;
      }
      return out;
    }
  }""")
        import base64

        for mode in ["cockpit", "chase", "free"]:
            page.evaluate(
                "mode=>{__vtx.setCameraMode(mode);window.proof=null; window.__vtxNoRender=false}",
                mode,
            )
            page.wait_for_function("window.proof!==null", timeout=180000)
            proof = page.evaluate("window.proof")
            out = base64.b64decode(proof.pop("data").split(",")[1])
            print(mode, proof, len(out), flush=True)
            assert proof["counts"] == [12796, 12796]
            assert proof["same"] and proof["tris"] < proof["all"]
            assert not proof["gl"] and proof["calls"] and len(out) > 2000
    finally:
        browser.close()
        assert not errors, errors[:4]

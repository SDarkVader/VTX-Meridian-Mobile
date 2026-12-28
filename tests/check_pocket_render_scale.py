"""Offline reference-image comparison for a staged Mobile public folder.

Run with Playwright and MOBILE_CHROMIUM set to a local Chromium executable.
Measure three views of the pinned visual. This is not a GPU speed test.
"""

from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlsplit
import os, sys

public = Path(sys.argv[1]).resolve()


def route(r):
    path = urlsplit(r.request.url).path
    if path == "/":
        return r.fulfill(
            content_type="text/html",
            body='<script type="importmap">{"imports":{"three":"/vendor/three.module.js","three/addons/":"/vendor/"}}</script>',
        )
    f = (public / path.lstrip("/")).resolve()
    if f.is_relative_to(public) and f.is_file():
        return r.fulfill(
            path=f,
            content_type="model/gltf-binary"
            if path.endswith(".glb")
            else "text/javascript",
        )
    r.abort()


with sync_playwright() as p:
    b = p.chromium.launch(
        executable_path=os.getenv("MOBILE_CHROMIUM"),
        args=["--enable-unsafe-swiftshader", "--no-sandbox", "--use-angle=swiftshader"],
    )
    page = b.new_page(
        viewport={"width": 412, "height": 896},
        device_scale_factor=2.625,
        is_mobile=True,
        has_touch=True,
    )
    page.route("**/*", route)
    page.goto("https://offline.invalid/")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    table, rad, aa, gl = page.evaluate("""async()=>{
 const T=await import('/vendor/three.module.js'), {GLTFLoader}=await import('/vendor/GLTFLoader.js');
 const gltf=await new GLTFLoader().loadAsync('/assets/phantom-a10b-visual.glb');
 const scene=new T.Scene();scene.background=new T.Color(0x879fae);
 const world=gltf.scene;scene.add(world);world.updateMatrixWorld();
 const bbox=new T.Box3().setFromObject(world),center=bbox.getCenter(new T.Vector3()),rad=bbox.getSize(new T.Vector3()).length();
 const camera=new T.PerspectiveCamera(38,412/288,.02,1000); camera.up.set(0,0,1);
 scene.add(new T.HemisphereLight(0xffffff,0xe2d7c9,1.95));const sun=new T.DirectionalLight(0xffffff,2.6);sun.position.set(5,8,6);scene.add(sun);
 const renderers=[false,true].map(antialias=>new T.WebGLRenderer({antialias,preserveDrawingBuffer:true,powerPreference:'low-power'}));
 const out=document.createElement("canvas");out.width=1082;out.height=756;
 const context=out.getContext('2d',{willReadFrequently:true});
 function render(ratio,aa){const r=renderers[+aa];r.setPixelRatio(ratio);r.setSize(412,288,false);
   r.render(scene,camera);context.drawImage(r.domElement,0,0,out.width,out.height);
   return context.getImageData(0,0,out.width,out.height).data;}
 let table=[];
 for (let a of [.6,1.5,2.55]){
  camera.position.set(Math.cos(a),Math.sin(a),.42).multiplyScalar(rad*.98).add(center); camera.lookAt(center);
  const ref=render(3,true);
  let row=[];
  for(const [ratio,aa] of [[.8,false],[1,false],[1.2,false],[.8,true],[1,true]]){
   const img=render(ratio,aa);
   let sum=0;for(let i=0;i<img.length;i++)sum+=(img[i]-ref[i])**2;
   row.push(+Math.sqrt(sum/(img.length*.75)).toFixed(2));
  }table.push(row)
 }
 return [table,rad,renderers[1].getContext().getContextAttributes().antialias,renderers.map(r=>r.getContext().getError())]
}""")
    b.close()
    assert not errors and rad > 0 and gl == [0, 0], (errors, rad, gl)
    print("RGB RMSE, columns .8, 1, 1.2, .8 AA, 1 AA. AA available:", aa)
    for row in table:
        print(row)
    assert sum(r[1] for r in table) < sum(r[0] for r in table)

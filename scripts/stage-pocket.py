#!/usr/bin/env python3
"""Build the Pocket UI in a separate tree; do not modify a VTX working tree."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil

def replace_once(text, old, new):
    if text.count(old) != 1:
        raise ValueError("Unexpected upstream UI; Pocket needs review: " + old)
    return text.replace(old, new, 1)

def stage(source, dest):
    source, dest = source.resolve(), dest.resolve()
    if dest.exists() or dest.is_relative_to(source):
        raise ValueError("Choose a fresh output directory outside the input tree")
    shutil.copytree(source, dest)
    page = dest / "index.html"
    html = page.read_text(encoding="utf-8")
    html = replace_once(html, "<body>", '<body class="vtx-pocket">')
    html = replace_once(html, "</head>", '<link rel="stylesheet" href="/pocket.css"></head>')
    page.write_text(html, encoding="utf-8")
    app = dest / "app.js"
    js = app.read_text(encoding="utf-8")
    js = replace_once(js, "const quality=resolveQuality({mobile,search:location.search});",
                      "const quality=resolveQuality({mobile:true,search:'?quality=low&tm=neutral'});")
    js = replace_once(js, "const drawDue=createFrameGate(lightweightView?1000/15:frameCapMs??quality.frameMs??0);",
                      "const drawDue=createFrameGate(1000/30);")
    js = replace_once(js, "powerPreference:'high-performance'", "powerPreference:'low-power'")
    app.write_text(js, encoding="utf-8")
    (dest / "pocket.css").write_text("""
.vtx-pocket #engineering,.vtx-pocket #history,
.vtx-pocket [aria-controls="dashboard-workspace"],.vtx-pocket [aria-controls="experiments-workspace"] {display:none!important}
@media(max-width:800px){.vtx-pocket button,.vtx-pocket select{min-height:40px}
.vtx-pocket .brand span{display:none}.vtx-pocket #viewport{min-height:50dvh}}
""", encoding="utf-8")
    changed = {"index.html","app.js","pocket.css"}
    originals = {p.relative_to(source).as_posix():p for p in source.rglob("*") if p.is_file()}
    untouched = 0
    for name, orig in originals.items():
        if name not in changed:
            if hashlib.sha256(orig.read_bytes()).digest() != hashlib.sha256((dest/name).read_bytes()).digest():
                raise ValueError("Asset bytes changed: " + name)
            untouched += 1
    size = sum(p.stat().st_size for p in dest.rglob("*") if p.is_file())
    return dict(public_bytes=size, unchanged_files=untouched, changed=sorted(changed),
                includes_serverless_function=False, quality="low", renderer_cap_fps=30)

if __name__ == "__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("source",type=Path)
    parser.add_argument("destination",type=Path)
    args=parser.parse_args()
    print(json.dumps(stage(args.source,args.destination)))

"""Exercise the isolated A10-D service with a separate operator and MCP pilot."""
import argparse, asyncio, json
from pathlib import Path
import httpx
from mcp.client.session import ClientSession
from mcp.client.streamable_http import streamable_http_client

async def main(path,variant):
    info=json.loads((path/"ready.json").read_bytes())
    base=f"http://127.0.0.1:{info['port']}"
    async with httpx.AsyncClient(base_url=base,trust_env=False,timeout=45,
                          headers={"Authorization":"Bearer "+info["access_token"]}) as browser:
        async def owner(method,route,body=None):
            r=await browser.request(method,route,json=body)
            if r.status_code!=200: raise RuntimeError(f"{route}: {r.status_code} {r.text[:350]}")
            return r.json()
        async with httpx.AsyncClient(trust_env=False,timeout=30,headers={"Authorization":"Bearer "+info["mcp_token"]}) as client:
            async with streamable_http_client(base+"/mcp",http_client=client) as (rd,wr,_):
                async with ClientSession(rd,wr) as pilot:
                    await pilot.initialize()
                    async def call(tool,args=None):
                        r=await pilot.call_tool(tool,args or {})
                        if r.isError:raise RuntimeError(f"{tool}: {r.content}")
                        return json.loads(r.content[0].text)
                    world={"displayed_world_sha256":info["world_hash"]}
                    for url in ("/", "/api/world", "/api/harbour/world", "/api/view",
                                "/assets/phantom-a10b-visual.glb", "/docs", "/openapi.json"):
                        assert (await browser.get(url)).status_code == 403, url
                        raw = await browser.get(url, headers={"Authorization":"Bearer "+info["pilot_token"]})
                        assert raw.status_code == 403, url
                    assert (await browser.post("/api/mission",json={"airframe_variant":"r6"})).status_code==403
                    assert (await browser.post("/api/mission",json={"airframe_variant":"phantom-a10d","environment":"vaderland-33-meridian","engineering_recording":True})).status_code==403
                    await owner("POST","/api/mission",{"airframe_variant":variant,"environment":"vaderland-33-meridian",
                        "departure":[-700.,0.],"destination":[-50.,20.],"authority":"colin","engineering_recording":False,
                        "time_scale":.1,**({"phantom":{"engines_running":False}} if variant.startswith("phantom") else {}),"label":"Disposable Pocket grounded bridge test"})
                    candidate=await owner("GET","/api/pilot/status")
                    rid=candidate["run_id"]
                    try:
                        assert candidate["active"] and candidate["paused"] and candidate["authority"]=="colin"
                        reviewed=await call("vtx_status")
                        assert reviewed["run_id"]==rid and reviewed["pilot_epoch"]==candidate["pilot_epoch"]
                        await call("vtx_take_seat",{"run_id":rid,"pilot_epoch":candidate["pilot_epoch"]})
                        await owner("POST","/api/operator",{"run_id":rid,"paused":False})
                        a=await call("vtx_observe")
                        await asyncio.sleep(1)
                        b=await call("vtx_observe")
                        again=await owner("GET","/api/pilot/status")
                        assert a["run_id"]==b["run_id"]==again["run_id"]==rid
                        assert b["t_s"]>a["t_s"]
                        assert "mission" not in a and "objective" not in a
                        assert "world" not in a and "rendering_truth" not in a
                        same=await owner("POST","/api/operator",{"run_id":rid,"authority":"manual","paused":True})
                        end=await owner("GET","/api/pilot/status")
                        assert end["authority"]=="manual" and not end.get("pilot_owner")
                        r=await pilot.call_tool("vtx_observe",{})
                        assert r.isError, "Revoked pilot retained telemetry"
                        print(json.dumps({"scope_checks":"passed","world_hash":world["displayed_world_sha256"],"run_id":rid,
                          "sample_times_s":[a["t_s"],b["t_s"]],"takeback":"manual","flight_commands":0}))
                    finally:
                        await owner("POST","/api/stop",{"run_id":rid})

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("session",type=Path)
    asyncio.run(main(p.parse_args().session,"phantom-a10d"))

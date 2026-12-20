"""Offline integration fixture. Run with a staged Azure public directory and local Chromium."""
import os
from pathlib import Path
from urllib.parse import urlsplit
import sys
from playwright.sync_api import sync_playwright

def mount(browser, public, view):
    page = browser.new_page(viewport=dict(width=450, height=846), has_touch=True, is_mobile=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    def route(r):
        path = urlsplit(r.request.url).path
        if path == "/api/voice-seat/ui-status":
            return r.fulfill(json=dict(active=True, authority="manual"))
        if path == "/":
            return r.fulfill(content_type="text/html", path=public/"index.html")
        if path == "/app.js":
            # Load the real mobile UI around a deterministic sample. No remote scene or commands.
            return r.fulfill(content_type="text/javascript", body="""
                import '/pocket-mobile.js';
                const radio=document.createElement('button');
                radio.id='game-radio'; radio.textContent='Radio';document.querySelector('header').append(radio);
            """)
        f = (public / path.lstrip("/")).resolve()
        if f.is_relative_to(public) and f.suffix==".ttf" and f.is_file():return r.fulfill(path=f,content_type="font/ttf")
        if f.is_relative_to(public) and f.suffix in (".js",".mjs",".css") and f.is_file() and path not in ("/startup-flight.js","/model-selector.js"):
            return r.fulfill(path=f,content_type="text/css" if f.suffix==".css" else "text/javascript")
        if path in ("/startup-flight.js", "/model-selector.js"):
            return r.fulfill(body="",content_type="text/javascript")
        r.abort()
    page.route("**/*",route)
    page.goto("https://offline.invalid/")
    page.evaluate("""async v=>{
      const $=id=>document.getElementById(id);
      const {createPhantomPanel}=await import('/phantom-controls.js');
      const {primaryFlightReadings,createPrimaryFlightDisplay}=await import('/phantom-primary-flight.js');
      document.documentElement.dataset.pocketScene='ready';
      $('controls-drawer').dataset.vehicleControls='aircraft';
      $('controls-drawer').classList.add('phantom-active');
      $('loading').hidden=true;
      const deck=$('phantom-cockpit');
      $('view-sync').textContent='LIVE VIEW · 221 ms · FAN RPM 4127/4125/4456/4455 · t 105.7s';
      deck.hidden=false;
      const pfd=createPrimaryFlightDisplay(deck);
      window.show=o=>{
        const f=primaryFlightReadings(o,false);
        for(const el of deck.querySelectorAll('[data-flight]'))el.textContent=f[el.dataset.flight];
        pfd.update(f);
      };
      window.show(v.observation);
      $('phantom-cockpit-take').disabled=false;
      $('phantom-cockpit-take').textContent='Release control';
      window.sent=[];
      const realTimer=window.setInterval;
      window.setInterval=(fn,ms)=>{if(ms===100){window.dispatchControl=fn;return 0;}return realTimer(fn,ms);};
      window.panel=createPhantomPanel({api:async(...args)=>{sent.push(args);return {accepted:true}},toast:()=>{}});
      panel.show(true);panel.update(v);panel.acceptPocketManualRun(v.run_id);
      window.packet=v;window.setInterval=realTimer;
    }""",view)
    page.wait_for_timeout(120)
    page.evaluate("document.dispatchEvent(new CustomEvent('vtx-aircraft-state'))")
    page.wait_for_timeout(110)
    assert not errors,errors
    return page,errors

def measure(page):
    return page.evaluate("""()=>{
      const rect=s=>document.querySelector(s).getBoundingClientRect();
      const ok=s=>{const el=document.querySelector(s),r=rect(s);return {top:r.y,h:r.height,b:r.bottom,w:r.width,x:r.x,extra:el.scrollWidth-el.clientWidth}};
      return Object.fromEntries(['header','#viewport','#phantom-cockpit','#ph-take','#right-dock','footer','#ph-sliders','#pocket-phantom-one-tap','#ph-mobile-boost-both','#phantom-cockpit-take','#view-sync','#pocket-voice-seat','#ph-aircraft'].map(s=>[s,ok(s)]));
    }""")

def check(page, errors):
    page.set_default_timeout(3000)
    for width,height in [(450,846),(360,740),(320,640),(390,744),(412,915),(640,320),
                         (740,360),(844,390),(900,1170),(1170,900),(450,846)]:
        page.set_viewport_size(dict(width=width,height=height))
        page.wait_for_timeout(120)
        boxes = measure(page)
        vp,deck = boxes["#viewport"],boxes["#phantom-cockpit"]
        clear = round(deck["top"]-vp["top"])
        assert clear >= height * .40, (width,clear)
        assert boxes["footer"]["h"]==0
        assert boxes["#ph-take"]["b"]<=height and boxes["#ph-take"]["h"]>=28
        assert boxes["#right-dock"]["h"]>200
        assert boxes["#view-sync"]["extra"]<=1, (width,boxes['#view-sync'])
        assert boxes["#ph-sliders"]["extra"]<=1
        assert (boxes["#right-dock"]["x"]>=vp["w"]-1) == (width>height)
        assert page.evaluate("""()=>{
          const inputs=[...document.querySelectorAll('#ph-sliders input')];
          const switches=[...document.querySelectorAll('#pocket-phantom-one-tap button')];
          const buttons=[...switches,...inputs, document.querySelector('#phantom-cockpit-take'),
                         document.querySelector('#ph-take')];
          return inputs.length===6&&switches.length===8&&buttons.every(el=>{
            const b=el.getBoundingClientRect();
            return b.height>=20 && b.width>=50 && b.y>=0 && b.bottom<=innerHeight && b.x>=0 &&
              b.right<=innerWidth+1 && el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
          });
        }"""), (width,height,'blocked control')
        assert page.evaluate("""()=>{
          const b=document.querySelector('#pocket-view-grip').getBoundingClientRect();
          return ['pitchDegrees','bankDegrees','verticalSpeed','altitude','speed','fuel','power'].every(key=>{
            const v=document.querySelector('#phantom-flight-readouts [data-flight="'+key+'"]');
            const a=v.getBoundingClientRect();
            return a.height>0 && a.left>=0 && a.right<=innerWidth &&
              (!b.width || a.right<=b.left || a.left>=b.right || a.bottom<=b.top);
          })
        }""")
        print(f"{width}×{height}  scene {round(vp['w'])}×{round(vp['h'])}  clear {clear}px")
    assert page.evaluate("sent.length") == 0
    page.evaluate("""()=>{
      const a=document.querySelector('#phantom-cockpit-alerts');a.hidden=false;
      a.textContent='POWER LIMITED · LOW BATTERY';
    }""")
    assert page.locator('#phantom-cockpit-alerts').is_visible()
    page.evaluate("""()=>{
      document.querySelector('#phantom-cockpit-alerts').hidden=true;
      document.querySelector('#phantom-cockpit-take').disabled=true;
      const seat=document.querySelector('#pocket-voice-seat');
      seat.textContent='Take back control';
    }""")
    assert page.locator('#pocket-voice-seat').is_visible()
    assert not page.locator('#phantom-cockpit-take').is_visible()
    page.evaluate("document.querySelector('#phantom-cockpit-take').disabled=false")
    # Check a real touch reaches the existing pitch handler without engine or roll changes.
    pitch=page.locator('#ph-sliders input[data-live-field="pitch"]')
    bounds=pitch.bounding_box()
    pitch.tap(position={'x':int(bounds['width']*.75),'y':10})
    page.evaluate("dispatchControl()")
    assert page.evaluate("""()=>{
      const [url,data]=sent.at(-1);
      return url==='/api/action' && data.pitch>0 && !('engine' in data || 'roll' in data);
    }""")
    page.locator('#ph-take').tap()
    assert page.locator('#pocket-phantom-expanded').is_visible()
    page.evaluate("document.getElementById('phantom-cockpit').hidden=true")
    page.wait_for_timeout(120)
    assert page.locator('footer').is_visible()
    assert not errors,errors

if __name__=='__main__':
    from vtx.live_server import Laboratory, Mission
    from pocket_propulsion_interlock import install_mobile_propulsion_interlock
    import tempfile
    install_mobile_propulsion_interlock()
    with tempfile.TemporaryDirectory() as data,sync_playwright() as pw:
        lab=Laboratory(data_root=data)
        x,y=lab.world.default_departure
        lab.start(Mission(authority='manual',airframe_variant='phantom-a10d',departure=[x,y],
            destination=[x+80,y],phantom=dict(start_configuration='road',engines_running=False)))
        try:
            for _ in range(400):
                lab.integrate()
            browser=pw.chromium.launch(executable_path=os.getenv('MOBILE_CHROMIUM'))
            try:
                page,errors=mount(browser,Path(sys.argv[1]).resolve(),lab.view())
                check(page,errors)
            finally:
                browser.close()
        finally:
            lab.stop('End cockpit layout check')
    print('PASS portrait, landscape, rotation, warnings, touch and exterior restoration')

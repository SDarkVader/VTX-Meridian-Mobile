"""Offline browser regression. Pass the output directory of stage-azure-voice-view.mjs.
Use the Road-to-VTOL PYTHONPATH plus Playwright with Chromium installed.
Set MOBILE_TEST_CHANNEL=chrome to use installed Chrome.
"""
import os
from pathlib import Path
import sys
import tempfile
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright
from vtx.live_server import Laboratory, Mission, parse_action
from pocket_propulsion_interlock import install_mobile_propulsion_interlock


def check(page, public, lab):
    def serve(route):
        path = urlsplit(route.request.url).path
        if path == "/":
            return route.fulfill(content_type="text/html", body=(
                '<meta name="viewport" content="width=device-width">'
                '<link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/pocket-voice-seat.css">'
                '<body class="vtx-pocket"><aside class="controls-panel"></aside></body>'))
        file = (public / path.lstrip("/")).resolve()
        if file.is_relative_to(public) and file.suffix == ".css":
            return route.fulfill(path=file, content_type="text/css")
        if file.is_relative_to(public) and file.suffix in (".js", ".mjs"):
            return route.fulfill(path=file, content_type="text/javascript")
        route.abort()

    page.route("**/*", serve)
    page.goto("https://offline.invalid/")
    # Drive the real command timer explicitly. Hold the Roll response while
    # delivering a solver view in which the preceding start has taken effect.
    page.evaluate("""async () => {
        const {createPhantomPanel} = await import('/phantom-controls.js');
        const interval = window.setInterval;
        window.setInterval = (fn, ms) => {
            if (ms === 100) { window.sendTick = fn; return 1; }
            return interval(fn, ms);
        };
        window.panel = createPhantomPanel({
            api(url, body) {
                if (url !== '/api/action') throw Error(url);
                window.sent = body;
                return new Promise(resolve => window.ack = resolve);
            },
            toast: console.log
        });
        window.setInterval = interval;
        panel.show(true);
    }""")

    def paint():
        page.evaluate("v => panel.update(v)", lab.view())

    def send(field):
        data = page.evaluate("""() => {
            window.sent = null;
            window.inFlight = sendTick();
            return window.sent;
        }""")
        fields = data.keys() - {"schema", "authority", "expected_run_id", "observation_id", "reason"}
        assert fields == {field} and data["authority"] == "manual", data
        receipt = lab.accept_action(parse_action(data))
        assert receipt["accepted"]
        return receipt

    def acknowledge(receipt):
        page.evaluate("r => { ack(r); return inFlight; }", receipt)

    def apply():
        for _ in range(32):
            lab.integrate()
        assert lab.action_log[-1]["applied"] and not lab.aircraft.crashed

    paint()
    switch = page.locator("#ph-pocket-engine-switch")
    power = page.locator('[data-live-field="engine"]')
    roll = page.locator('[data-live-field="roll"]')
    assert switch.inner_text() == "Engine off" and power.input_value() == "0"
    switch.tap()
    acknowledge(send("engine"))
    apply()
    assert lab.aircraft.fcc.cmd["engine"] == 1
    # The next display sample arrives after Roll input, before its reply.
    roll.tap(position={"x": int(roll.bounding_box()["width"] * .7), "y": 6})
    demand = float(roll.input_value())
    assert demand > 0
    reply = send("roll")
    paint()
    assert switch.inner_text() == "Engine on" and switch.is_disabled()
    assert switch.get_attribute("aria-checked") == "true"
    assert power.input_value() == "1", "Pending Roll hid the applied Engine start"
    assert power.locator("..").locator("output").evaluate("o => o.value") == "1.00"
    assert switch.evaluate("e => getComputedStyle(e).opacity") == "1", "Pending Roll dimmed Engine on"
    assert switch.get_attribute("aria-busy") == "true"
    assert float(roll.input_value()) == demand
    acknowledge(reply)
    apply()
    paint()
    assert lab.aircraft.fcc.cmd["roll"] == demand and lab.aircraft.fcc.cmd["engine"] == 1
    assert switch.is_enabled() and switch.get_attribute("aria-busy") == "false"
    # Genuine pending power edits must remain visible until applied.
    power.tap(position={"x": int(power.bounding_box()["width"] * .6), "y": 6})
    value = float(power.input_value())
    assert 0 < value < 1
    power.blur()
    receipt = send("engine")
    paint()
    assert float(power.input_value()) == value
    acknowledge(receipt)
    paint()
    assert float(power.input_value()) == value
    apply()
    paint()
    assert lab.aircraft.fcc.cmd["engine"] == value
    print("PASS staged Manual start, pending Roll, held Engine and independent power edits")


if __name__ == "__main__":
    install_mobile_propulsion_interlock()
    with tempfile.TemporaryDirectory() as data, sync_playwright() as pw:
        lab = Laboratory(data_root=data)
        dep = list(lab.world.default_departure)
        lab.start(Mission(authority="manual", airframe_variant="phantom-a10d",
                          departure=dep, destination=[dep[0]+60, dep[1]],
                          phantom={"start_configuration": "road", "engines_running": False}))
        try:
            for _ in range(800):
                lab.integrate()
            browser = pw.chromium.launch(channel=os.getenv("MOBILE_TEST_CHANNEL"))
            check(browser.new_page(is_mobile=True, has_touch=True, viewport={"width": 412, "height": 915}),
                  Path(sys.argv[1]).resolve(), lab)
            browser.close()
        finally:
            lab.stop("End offline readback test")

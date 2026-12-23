"""Offline Meridian timing using in-process ASGI and the pinned R10 physics clock.

Use the same Python path and pinned assets as verify_full_seat.py. Writes only
numeric timing samples to stdout. No listener, provider or live simulator.
"""
import argparse
import asyncio
from contextlib import suppress
from contextvars import ContextVar
import json
from math import ceil
from statistics import median
import tempfile
import sys
from time import perf_counter_ns

import httpx

from vtx import live_server as srv
from pocket_propulsion_interlock import install_mobile_propulsion_interlock
from verify_full_seat import ORIGIN, digest
from voice_pilot_boundary import MeridianAdapter, PREFIX, VoiceBoundary


request_timing = ContextVar("request_timing", default=None)


def elapsed_ms(start, end):
    return (end - start) / 1_000_000


class MeasuredLock(asyncio.Lock):
    async def acquire(self):
        start = perf_counter_ns()
        acquired = await super().acquire()
        timing = request_timing.get()
        if timing is not None:
            timing["lock_acquired_ns"] = perf_counter_ns()
            timing["lock_wait_ms"] = elapsed_ms(start, timing["lock_acquired_ns"])
        return acquired

    def release(self):
        timing = request_timing.get()
        if timing is not None:
            timing["lock_held_ms"] = elapsed_ms(timing["lock_acquired_ns"], perf_counter_ns())
        super().release()


class MeasuredLab(srv.Laboratory):
    def __init__(self, **kwargs):
        self.accepted = {}
        self.applied = {}
        self.application = asyncio.Event()
        super().__init__(**kwargs)

    def log(self, event, payload):
        if event == "pilot_decision":
            self.accepted[payload["sequence"]] = (perf_counter_ns(), payload["issued_t_s"])
        if event == "control_applied":
            self.applied[payload["sequence"]] = (perf_counter_ns(), payload["applied_sim_t_s"])
            self.application.set()
        return super().log(event, payload)


class MeasuredAdapter(MeridianAdapter):
    def __init__(self, simulator):
        super().__init__(simulator)
        self.manual_delay_ms = 0
        self.manual_entered = asyncio.Event()

    def submit(self, seat, observation_id, controls):
        try:
            return super().submit(seat, observation_id, controls)
        except srv.HTTPException as error:
            print(f"Offline R10 execute refusal: {error.detail}", file=sys.stderr)
            raise

    async def manual(self, run):
        if self.manual_delay_ms:
            self.manual_entered.set()
            await asyncio.sleep(self.manual_delay_ms / 1000)
        await super().manual(run)


async def timed_post(client, path, body=None, *, owner=False):
    headers = ({"Origin": ORIGIN, "Cookie": "cockpit=fixture"} if owner
               else {"Authorization": "Bearer flight"})
    timing = {}
    token = request_timing.set(timing)
    try:
        timing["start_ns"] = perf_counter_ns()
        reply = await client.post(PREFIX + "/" + path, headers=headers,
                                  json={} if body is None else body)
        timing["end_ns"] = perf_counter_ns()
    finally:
        request_timing.reset(token)
    timing["http_ms"] = elapsed_ms(timing["start_ns"], timing["end_ns"])
    assert reply.status_code == 200, (path, reply.status_code)
    return reply.json(), timing


async def toggle(client, lab, authority):
    return await timed_post(client, "toggle", dict(run_id=lab.run_id, epoch=lab.pilot_epoch,
                                                   authority=authority), owner=True)


async def handover(client, lab):
    await timed_post(client, "observe-grant", owner=True)
    await timed_post(client, "instruments")
    status, _ = await toggle(client, lab, "colin")
    assert status["ai_armed"] and not status["paused"]


def route_times(timing):
    return {key: timing[key] for key in ("http_ms", "lock_wait_ms", "lock_held_ms")}


async def lock_samples(client, lab, adapter, samples):
    rows = []
    for delay in (0, 20, 100):
        for _ in range(samples):
            if not delay:
                _, status = await timed_post(client, "ui-status", owner=True)
                await asyncio.sleep(.005)  # Let the real offline clock run between samples.
                rows.append(route_times(status) | {"manual_stub_ms": delay})
                continue

            await handover(client, lab)
            adapter.manual_delay_ms = delay
            adapter.manual_entered.clear()
            takeback = asyncio.create_task(toggle(client, lab, "manual"))
            await asyncio.wait_for(adapter.manual_entered.wait(), timeout=2)
            status, timing = await timed_post(client, "ui-status", owner=True)
            result, action = await takeback
            assert status["authority"] == result["authority"] == "manual" and status["paused"]
            rows.append(route_times(timing) | {"manual_stub_ms": delay,
                                               "takeback_lock_held_ms": action["lock_held_ms"]})
            adapter.manual_delay_ms = 0
            # Start the next handover with a running Manual clock, as on the first pass.
            await srv.operator(dict(run_id=lab.run_id, paused=False))
    return rows


async def wait_for_next_observation(lab, previous_id):
    # R10 caches observations for 50 ms of simulation and rejects reusing an
    # ID after a prior decision. This pacing is outside the timed voice turn.
    while lab.obs_id == previous_id and lab.aircraft.data.time - lab.last_sensor_t < .05:
        await asyncio.sleep(.005)


async def turn_samples(client, lab, samples):
    rows = []
    await handover(client, lab)
    previous_id = None
    for model_delay in (0, 250):
        for _ in range(samples):
            gate_start = perf_counter_ns()
            if previous_id is not None:
                await asyncio.wait_for(wait_for_next_observation(lab, previous_id), timeout=2)
            gate_end = perf_counter_ns()
            lab.application.clear()
            turn, turn_time = await timed_post(client, "turn",
                                               {"voice_transcript": "Centre yaw."})
            assert set(turn["model_input"]) == {"instruments", "voice_transcript"}
            assert previous_id is None or lab.obs_id > previous_id
            previous_id = lab.obs_id
            model_start = perf_counter_ns()
            if model_delay:
                await asyncio.sleep(model_delay / 1000)
            model_end = perf_counter_ns()
            ticket = {"ticket": turn["ticket"]}
            accepted, execute_time = await timed_post(client, "execute",
                                                      ticket | {"controls": {"yaw": 0.0}})
            sequence = accepted["sequence"]
            await asyncio.wait_for(lab.application.wait(), timeout=2)
            receipt, receipt_time = await timed_post(client, "receipt", ticket)
            assert receipt["sequence"] == sequence and receipt["applied"] and not receipt["cancelled"]
            accepted_wall, accepted_sim = lab.accepted[sequence]
            applied_wall, applied_sim = lab.applied[sequence]
            assert accepted["apply_t_s"] <= applied_sim < accepted["apply_t_s"] + srv.DT + 1e-8
            rows.append({
                "model_stub_target_ms": model_delay,
                "sample_pacing_before_turn_wall_ms": elapsed_ms(gate_start, gate_end),
                "model_stub_wall_ms": elapsed_ms(model_start, model_end),
                "execute_to_accept_wall_ms": elapsed_ms(execute_time["start_ns"], accepted_wall),
                "accept_to_execute_reply_wall_ms": elapsed_ms(accepted_wall, execute_time["end_ns"]),
                "accept_to_applied_wall_ms": elapsed_ms(accepted_wall, applied_wall),
                "accept_to_applied_sim_ms": (applied_sim - accepted_sim) * 1000,
                "accepted_schedule_sim_ms": (accepted["apply_t_s"] - accepted_sim) * 1000,
                "applied_to_receipt_wall_ms": elapsed_ms(applied_wall, receipt_time["end_ns"]),
                "turn_to_applied_wall_ms": elapsed_ms(turn_time["start_ns"], applied_wall),
                "turn_to_receipt_wall_ms": elapsed_ms(turn_time["start_ns"], receipt_time["end_ns"]),
                **{f"{route}_{key}": value
                   for route, timing in (("turn", turn_time), ("execute", execute_time),
                                         ("receipt", receipt_time))
                   for key, value in route_times(timing).items()},
            })
    status, _ = await toggle(client, lab, "manual")
    assert status["authority"] == "manual" and status["paused"]
    return rows


def summarize(rows, group):
    series = {}
    for row in rows:
        key = str(row[group])
        for name, value in row.items():
            if name != group:
                series.setdefault(key, {}).setdefault(name, []).append(value)
    return {
        key: {name: {"n": len(values), "p50": median(values),
                     "p95": sorted(values)[ceil(.95 * len(values)) - 1], "max": max(values)}
              for name, values in metrics.items()}
        for key, metrics in series.items()
    }


async def measure(directory, samples):
    assert srv.lab is None
    install_mobile_propulsion_interlock()
    srv.lab = lab = MeasuredLab(data_root=directory)
    x, y = lab.world.default_departure
    lab.start(srv.Mission(authority="manual", airframe_variant="phantom-a10d",
                          departure=[x, y], destination=[x + 85, y], time_scale=1,
                          phantom={"start_configuration": "vtol", "engines_running": False}))
    adapter = MeasuredAdapter(srv)
    boundary = VoiceBoundary(adapter, "owner", "limited", public_origin=ORIGIN,
                             browser_authorized=lambda headers, cookies: cookies.get("cockpit") == "fixture",
                             flight_host_sha256=digest("flight"))
    boundary.lock = MeasuredLock()

    async def forbidden(*_):
        raise AssertionError("Fixture request escaped the strict voice boundary")

    physics = asyncio.create_task(srv.physical_clock())
    try:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=boundary.wrap(forbidden)),
                                     base_url=ORIGIN) as client:
            await asyncio.sleep(.3)
            locks = await lock_samples(client, lab, adapter, samples)
            turns = await turn_samples(client, lab, samples)
            assert lab.active and not lab.aircraft.crashed
    finally:
        physics.cancel()
        with suppress(asyncio.CancelledError):
            await physics
        if lab.active:
            lab.stop("offline latency fixture complete")
        for harbour in lab._harbours.values():
            harbour.close()
        srv.close_recorders()

    return {"clock_hz": round(1 / srv.DT), "time_scale": 1,
            "quantile": "median and nearest-rank p95",
            "lock": {"groups_by_stub_ms": summarize(locks, "manual_stub_ms"), "samples": locks},
            "turn": {"groups_by_stub_ms": summarize(turns, "model_stub_target_ms"), "samples": turns}}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--samples", type=int, default=30, help="repetitions per profile")
    args = parser.parse_args()
    if args.samples < 1:
        parser.error("--samples must be positive")
    with tempfile.TemporaryDirectory(prefix="meridian-latency-") as folder:
        print(json.dumps(asyncio.run(measure(folder, args.samples)), indent=2))

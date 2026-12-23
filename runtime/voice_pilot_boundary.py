"""Strict Meridian Mobile voice pilot. Never give the model HTTP credentials or tools."""
import asyncio
from dataclasses import dataclass
import hashlib
import hmac
import json
import math
import secrets
import time

from fastapi import Request
from fastapi.responses import JSONResponse

PREFIX = "/api/voice-seat"
HOST_PATHS = {PREFIX + "/instruments", PREFIX + "/turn", PREFIX + "/execute"}
PAIRED_INSTRUMENTS = PREFIX + "/paired-instruments"
OWNER_PATHS = {PREFIX + "/observe-grant", PREFIX + "/arm", PREFIX + "/disarm",
               PREFIX + "/ui-status", PREFIX + "/toggle"}
CONTROL_LIMITS = {"collective": (0.0, 1.0), "pitch": (-1.0, 1.0),
                  "roll": (-1.0, 1.0), "yaw": (-1.0, 1.0)}
SCALARS = ("t_s", "airspeed_m_s", "radar_altimeter_m", "generator_kw", "buffer_kw",
           "buffer_soc", "power_unmet_kw")
VECTORS = {"velocity_body_m_s": 3, "fan_rpm": 4, "pod_tilt_deg": 4, "leg_extension_m": 4,
           "aileron_deg": 2, "flap_deg": 2, "canard_pitch_deg": 2, "canard_fold_deg": 2,
           "fuel_kg": 2}
STRUCTURES = {"attitude_deg": ("roll", "pitch", "yaw"), "body_rates_deg_s": ("p", "q", "r")}
LAMPS = {"IMPACT", "POWER_LIMITED", "FUEL_EXHAUSTED", "HARD_LANDING",
         "COMMAND_LEASE_EXPIRED", "LOW_FUEL", "LOW_BATTERY"}
MODES = {"off", "rate_damping", "attitude", "attitude_vs"}
BODY_LIMIT = 4096
TTL = 12.0
READ_TTL = 90.0
LINK_TTL = 15.0


class Refused(Exception):
    pass


def number(x):
    return type(x) in (int, float) and -1e9 <= x <= 1e9 and math.isfinite(x)


def project(sample):
    """Construct every field from typed flight instruments, not redaction of raw state."""
    if not isinstance(sample, dict) or not number(sample.get("t_s")):
        raise Refused()
    out = {key: sample[key] for key in SCALARS if number(sample.get(key))}
    for key, length in VECTORS.items():
        v = sample.get(key)
        if isinstance(v, list) and len(v) == length and all(number(vv) for vv in v):
            out[key] = list(v)
    for key, components in STRUCTURES.items():
        v = sample.get(key)
        if isinstance(v, dict) and all(number(v.get(k)) for k in components):
            out[key] = {k: v[k] for k in components}
    if type(sample.get("weight_on_wheels")) is bool:
        out["weight_on_wheels"] = sample["weight_on_wheels"]
    wings = sample.get("wing_state")
    wing_states = {"stowed", "hatch_opening", "sliding_out", "pinning", "locked",
                   "unpinning", "sliding_in", "hatch_closing"}
    if isinstance(wings, dict) and all(type(wings.get(k)) is str and wings[k] in wing_states
                                      for k in ("left", "right")):
        out["wing_state"] = {k: wings[k] for k in ("left", "right")}
    value = sample.get("stability_mode")
    if type(value) is str and value in MODES:
        out["stability_mode"] = value
    values = sample.get("warning_lamps")
    if isinstance(values, list):
        out["warning_lamps"] = sorted({v for v in values if type(v) is str and v in LAMPS})
    return out


def strict_json(body):
    def unique(pairs):
        obj = {}
        for k, v in pairs:
            if k in obj:
                raise Refused()
            obj[k] = v
        return obj

    def reject(_):
        raise Refused()

    try:
        value = json.loads(body, object_pairs_hook=unique, parse_constant=reject)
    except (UnicodeError, ValueError, TypeError, RecursionError):
        raise Refused() from None
    if type(value) is not dict:
        raise Refused()
    return value


def checked_controls(raw):
    if type(raw) is dict and "wing" in raw:
        if set(raw) != {"wing"} or type(raw["wing"]) is not str or raw["wing"] not in ("deploy", "stow"):
            raise Refused()
        return {"wing": raw["wing"]}
    if type(raw) is not dict or not raw.keys() <= CONTROL_LIMITS.keys():
        raise Refused()
    for name, value in raw.items():
        lower, upper = CONTROL_LIMITS[name]
        if not number(value) or not lower <= value <= upper:
            raise Refused()
    return {k: float(v) for k, v in raw.items()}


# Reuse R10 limits and enum validation. No pilot-supplied envelope fields or PTI.
def flight_controls(raw):
    from vtx.phantom.controls import PhantomAction, COMMAND_FIELDS
    if type(raw) is not dict or not raw or not raw.keys() <= {*COMMAND_FIELDS, "airbrake"}:
        raise Refused()
    if any(v is None for v in raw.values()):
        raise Refused()
    action = PhantomAction.model_validate({"schema": "phantom-fbw-1", "authority": "colin",
                                           "reason": "Operator voice setpoint", **raw}, strict=True)
    return {k: getattr(action, k) for k in raw}


@dataclass
class Turn:
    id: str
    seat: tuple
    revision: tuple
    observation_id: int
    expires: float


class VoiceBoundary:
    def __init__(self, backend, owner_token, voice_host_token, clock=time.monotonic, *, public_origin=None, browser_authorized=None, instrument_reader_sha256=None, parked_host_sha256=None, flight_host_sha256=None):
        if not owner_token or not voice_host_token or owner_token == voice_host_token:
            raise ValueError("Separate owner and voice host credentials are required")
        self.backend, self.clock = backend, clock
        self.owner_auth = b"Bearer " + owner_token.encode("ascii")
        self.host_auth = b"Bearer " + voice_host_token.encode("ascii")
        self.origin = public_origin.encode("ascii") if public_origin else None
        self.public_host = self.origin.removeprefix(b"https://") if self.origin else None
        self.browser_authorized = browser_authorized
        self.instrument_reader_digest = bytes.fromhex(instrument_reader_sha256) if instrument_reader_sha256 else None
        if self.instrument_reader_digest is not None and (len(self.instrument_reader_digest) != 32 or self.public_host is None):
            raise ValueError('One-use reader requires a SHA-256 digest and the exact HTTPS origin')
        self.parked_host_digest = bytes.fromhex(parked_host_sha256) if parked_host_sha256 else None
        if self.parked_host_digest is not None and (
            len(self.parked_host_digest) != 32 or self.public_host is None or
            self.parked_host_digest in (self.instrument_reader_digest,
                hashlib.sha256(self.host_auth).digest(), hashlib.sha256(self.owner_auth).digest())
        ):
            raise ValueError("Parked control requires a distinct credential and exact HTTPS origin")
        self.flight_digest = bytes.fromhex(flight_host_sha256) if flight_host_sha256 else None
        if self.flight_digest is not None and (
            len(self.flight_digest) != 32 or not public_origin or not public_origin.startswith("https://")
            or self.flight_digest in (self.instrument_reader_digest, self.parked_host_digest,
                hashlib.sha256(self.host_auth).digest(), hashlib.sha256(self.owner_auth).digest())
        ):
            raise ValueError("Flight requires a distinct credential and exact HTTPS origin")
        self.receipt = None
        self.instrument_delivered = False
        self.instrument_receipt = None
        self.read_grant = self.last_read = self.seat = self.turn = None
        self.lock = asyncio.Lock()

    def bound(self):
        state = self.backend.state()
        valid = state["active"] is True and state["phantom"] is True and state["authority"] == "colin"
        seat = (state["run_id"], state["epoch"], state["owner"])
        revision = (state["clock_epoch"], state["action_sequence"])
        return valid, seat, revision, state

    def usable(self, turn=None):
        valid, seat, revision, state = self.bound()
        if not valid or seat != self.seat or state["paused"] is not False or state["pending"] is not None:
            raise Refused()
        if turn and (turn.seat != seat or turn.revision != revision or self.clock() >= turn.expires):
            raise Refused()
        return seat, revision

    def consume(self, supplied):
        turn, self.turn = self.turn, None
        if not turn or type(supplied) is not str or not hmac.compare_digest(supplied.encode(), turn.id.encode()):
            raise Refused()
        self.usable(turn)
        return turn

    def manual_binding(self, state):
        if not (state["active"] is True and state["phantom"] is True and
                state["authority"] == "manual" and state["owner"] is None):
            raise Refused()
        return (state["run_id"], state["epoch"], state["clock_epoch"])

    def observation_binding(self):
        state = self.backend.state()
        if state["pending"] is not None:
            raise Refused()
        return self.manual_binding(state)

    def current_grant(self, state):
        # Pending work blocks reads and handover while the Manual binding is unchanged.
        grant = self.read_grant
        if grant is None:
            return None
        try:
            if self.clock() < grant[1] and self.manual_binding(state) == grant[0]:
                return grant if state["pending"] is None else None
        except Refused:
            pass
        self.read_grant = self.last_read = None
        return None

    def linked(self, grant):
        return bool(grant and self.last_read and self.last_read[:3] == grant[0] and
                    self.clock() - self.last_read[3] < LINK_TTL)

    def ui_status(self):
        valid, seat, _, state = self.bound()
        active = state["active"] is True and state["phantom"] is True
        grant = self.current_grant(state)
        linked = self.linked(grant)
        return {"active": active, "authority": state["authority"], "paused": state["paused"],
                "run_id": state["run_id"], "epoch": state["epoch"], "clock_epoch": state["clock_epoch"],
                "linked": linked, "reading": grant is not None,
                "can_reshare": bool(grant and not linked and self.clock() >= grant[1] - READ_TTL + LINK_TTL),
                "instrument_delivered": bool(grant and self.instrument_receipt == grant[0]),
                "ai_armed": valid and bool(self.seat) and seat == self.seat}

    async def toggle(self, body):
        if set(body) != {"run_id", "epoch", "authority"} or type(body.get("epoch")) is not int:
            raise Refused()
        valid, seat, _, state = self.bound()
        run, epoch, owner = seat
        if not state["active"] or not state["phantom"] or (body["run_id"], body["epoch"]) != (run, epoch):
            raise Refused()
        if body["authority"] == "manual" and valid and seat == self.seat:
            self.turn = self.read_grant = self.last_read = self.seat = None
            await self.backend.manual(run)
            return self.ui_status()
        if not (body["authority"] == "colin" and state["authority"] == "manual" and
                owner is None and state["pending"] is None and self.linked(self.current_grant(state))):
            raise Refused()
        was_paused = state["paused"]
        self.turn = self.read_grant = self.last_read = self.seat = None
        name = "meridian-voice-" + secrets.token_hex(12)
        await self.backend.prepare(run)  # Stock operator admission, paused before assigning the seat.
        valid, intermediate, _, state = self.bound()
        # Stock manual-to-Colin admission advances the epoch for position
        # sessions but can retain it when no previous pilot owns the seat.
        if (not valid or intermediate[0] != run or intermediate[1] not in (epoch, epoch + 1)
                or intermediate[2] is not None or state["paused"] is not True or state["pending"] is not None):
            if valid and intermediate[0] == run and intermediate[2] is None:
                await self.backend.manual(run)
            raise Refused()
        try:
            await self.backend.arm(run, intermediate[1], name)
            valid, current, _, state = self.bound()
            if not valid or current != (run, intermediate[1] + 1, name) or state["paused"] is not True:
                raise Refused()
            self.seat = current
            if not was_paused:
                await self.backend.resume(run)
        except Exception:
            self.seat = None
            _, current, _, _ = self.bound()
            if current[0] == run and current[2] in (None, name):
                await self.backend.manual(run)
            raise
        return self.ui_status()

    async def call(self, path, body, *, parked_only=False, flight=False):
        async with self.lock:
            if flight and path == PREFIX + "/receipt":
                seat, _ = self.usable()
                if (set(body) != {"ticket"} or not self.receipt or self.receipt[0].seat != seat
                        or type(body["ticket"]) is not str
                        or not hmac.compare_digest(body["ticket"].encode(), self.receipt[0].id.encode())):
                    raise Refused()
                return self.backend.readback(self.receipt[1])
            if path == PREFIX + "/ui-status":
                if body:
                    raise Refused()
                return self.ui_status()
            if path == PREFIX + "/toggle":
                return await self.toggle(body)
            if path == PREFIX + "/observe-grant":
                # An explicit owner grant for instruments, not for the pilot seat.
                binding = self.observation_binding()
                # Older clients send {}. A scoped tap must still match the displayed flight.
                if body and (type(body.get("epoch")) is not int or type(body.get("clock_epoch")) is not int
                             or body != dict(zip(("run_id", "epoch", "clock_epoch"), binding))):
                    raise Refused()
                self.last_read = self.instrument_receipt = None
                self.read_grant = (binding, self.clock() + READ_TTL)
                return {"instruments_only": True, "expires_in_s": READ_TTL}
            if path in (PAIRED_INSTRUMENTS, PREFIX + "/instruments"):
                paired = path == PAIRED_INSTRUMENTS
                if body or (paired and self.instrument_delivered):
                    raise Refused()
                grant = self.current_grant(self.backend.state())
                if grant is None:
                    raise Refused()
                instruments = project(self.backend.observe())
                if self.current_grant(self.backend.state()) is not grant:
                    raise Refused()
                if paired:
                    self.instrument_delivered = True
                    self.instrument_receipt = grant[0]
                else:
                    self.last_read = (*grant[0], self.clock())
                return {"instruments": instruments}
            if path == PREFIX + "/arm":
                valid, seat, _, state = self.bound()
                if body or not valid or state["paused"] is not True or seat[2] is not None or state["pending"] is not None:
                    raise Refused()
                self.read_grant = self.turn = self.seat = None
                name = "meridian-voice-" + secrets.token_hex(12)
                await self.backend.arm(seat[0], seat[1], name)
                valid, current, _, state = self.bound()
                if not valid or current != (seat[0], seat[1] + 1, name) or state["paused"] is not True:
                    raise Refused()
                self.seat = current
                return {"armed": True, "paused": True}
            if path == PREFIX + "/disarm":
                if body:
                    raise Refused()
                seat, self.seat, self.turn = self.seat, None, None
                self.read_grant = self.last_read = None
                if seat and self.bound()[1] == seat:
                    await self.backend.manual(seat[0])
                return {"armed": False}
            if path == PREFIX + "/turn":
                self.turn = None
                text = body.get("voice_transcript")
                if set(body) != {"voice_transcript"} or type(text) is not str or not 1 <= len(text.strip()) <= 480:
                    raise Refused()
                seat, revision = self.usable()
                sample = self.backend.observe()
                if type(sample.get("observation_id")) is not int or self.usable() != (seat, revision):
                    raise Refused()
                instruments = project(sample)
                self.turn = Turn(secrets.token_hex(24), seat, revision, sample["observation_id"], self.clock() + TTL)
                # Host keeps ticket private. Only model_input is passed to the model.
                return {"ticket": self.turn.id, "model_input": {"instruments": instruments, "voice_transcript": text.strip()}}
            if path == PREFIX + "/execute":
                t = self.consume(body.get("ticket"))
                if set(body) != {"ticket", "controls"}:
                    raise Refused()
                controls = flight_controls(body["controls"]) if flight else checked_controls(body["controls"])
                if parked_only and "wing" not in controls:
                    raise Refused()
                if not controls:
                    return {"accepted": False}
                # No await between checking the seat and admitting the one-use input.
                if not flight and "wing" in controls:
                    sample = self.backend.observe()
                    airspeed = sample.get("airspeed_m_s")
                    if sample.get("weight_on_wheels") is not True or not number(airspeed) or not 0 <= airspeed <= 0.5:
                        raise Refused()
                self.usable(t)
                result = self.backend.submit(t.seat, t.observation_id, controls)
                if flight:
                    self.receipt = (t, result["sequence"])
                    return {"accepted": True, "sequence": result["sequence"], "apply_t_s": result["apply_t_s"]}
                return {"accepted": True}
            raise Refused()

    def wrap(self, inner):
        async def response(scope, receive, send, data, status):
            await JSONResponse(data, status_code=status, headers={"Cache-Control": "no-store"})(scope, receive, send)

        async def app(scope, receive, send):
            headers = [v for k, v in scope.get("headers", []) if k.lower() == b"authorization"]
            host = any(hmac.compare_digest(v, self.host_auth) for v in headers)
            paired = self.instrument_reader_digest is not None and any(
                hmac.compare_digest(hashlib.sha256(v).digest(), self.instrument_reader_digest) for v in headers)
            owner = len(headers) == 1 and hmac.compare_digest(headers[0], self.owner_auth)
            parked_host = self.parked_host_digest is not None and any(
                hmac.compare_digest(hashlib.sha256(v).digest(), self.parked_host_digest) for v in headers)
            flight = self.flight_digest is not None and any(
                hmac.compare_digest(hashlib.sha256(v).digest(), self.flight_digest) for v in headers)
            path = scope.get("path", "")
            # Cookie authentication is only for the HTTPS owner UI, with an exact
            # same-origin POST and the stock HttpOnly browser credential. No
            # bearer (including the voice host) can inherit cookie privileges.
            if (not headers and path in OWNER_PATHS and scope["type"] == "http" and
                    self.origin is not None and self.browser_authorized is not None and
                    [v for k,v in scope["headers"] if k.lower()==b"origin"] == [self.origin]):
                req = Request(scope)
                owner = self.browser_authorized(req.headers, req.cookies) is True
            normalized = path.rstrip("/")
            # Legacy pilot routes are not mounted as alternatives in a strict session.
            legacy = (normalized.startswith("/api/pilot/") or normalized in {"/api/pilot", "/api/objective", "/mcp"}
                      or path.startswith("/mcp/")) and normalized != "/api/pilot/status"
            boundary_path = path == PREFIX or path.startswith(PREFIX + "/")
            if scope["type"] == "websocket" and (flight or host or paired or parked_host or legacy or boundary_path):
                return await send({"type": "websocket.close", "code": 1008})
            if scope["type"] != "http":
                return await inner(scope, receive, send)
            if legacy or flight or host or paired or parked_host or boundary_path:
                authorized = (scope.get("method") == "POST" and not scope.get("query_string") and
                              ((flight and len(headers) == 1 and path in HOST_PATHS | {PREFIX + "/receipt"}) or
                               ((host or parked_host) and self.flight_digest is None and not paired and len(headers) == 1 and path in HOST_PATHS) or
                               (owner and not paired and path in OWNER_PATHS) or
                               (paired and len(headers) == 1 and path == PAIRED_INSTRUMENTS)))
                if self.public_host is not None:
                    # This wrapper sits in front of FastAPI's host middleware.
                    # Verify the proxy's original Host here; never trust forwarded headers.
                    hosts = [v for k, v in scope["headers"] if k.lower() == b"host"]
                    origins = [v for k, v in scope["headers"] if k.lower() == b"origin"]
                    authorized = (authorized and hosts == [self.public_host] and
                                  (not origins or origins == [self.origin]))
                if not authorized:
                    return await response(scope, receive, send, {"error": "Outside voice pilot boundary"}, 403)
                try:
                    chunks = bytearray()
                    more = True
                    while more:
                        message = await receive()
                        if message["type"] != "http.request":
                            raise Refused()
                        chunks.extend(message.get("body", b""))
                        if len(chunks) > BODY_LIMIT:
                            raise Refused()
                        more = message.get("more_body", False)
                    data = await self.call(path, strict_json(chunks), parked_only=parked_host, flight=flight)
                except Exception:
                    # Never give the voice host an internal exception, game state or URL.
                    return await response(scope, receive, send, {"error": "Voice operation refused"}, 409)
                return await response(scope, receive, send, data, 200)
            await inner(scope, receive, send)
        return app


class MeridianAdapter:
    """Bind to stock ECU admission. This object and its credentials stay server-side."""
    def __init__(self, simulator):
        self.srv = simulator

    def state(self):
        lab = self.srv.get_lab()
        aircraft = getattr(lab, "aircraft", None)
        return {"active": lab.active, "paused": lab.paused, "authority": lab.authority,
                "run_id": lab.run_id, "epoch": lab.pilot_epoch, "owner": lab.pilot_owner, "pending": lab.pending_pilot,
                "clock_epoch": lab.clock_epoch, "action_sequence": lab.action_sequence,
                "phantom": getattr(aircraft, "airframe_variant", None) == "phantom-a10d"}

    async def arm(self, run, epoch, name):
        await self.srv.pilot_handover({"run_id": run, "expected_epoch": epoch, "pilot_id": name})

    async def prepare(self, run):
        await self.srv.operator({"run_id": run, "authority": "colin", "paused": True})

    async def resume(self, run):
        await self.srv.operator({"run_id": run, "paused": False})

    async def manual(self, run):
        await self.srv.operator({"run_id": run, "authority": "manual", "paused": True})

    def observe(self):
        import numpy as np
        sample = dict(self.srv.get_lab().sensor_observation())
        # R10 reports joint-derived readings as numpy.float64.
        for key in ("fan_rpm", "leg_extension_m"):
            if isinstance(sample.get(key), list):
                sample[key] = [float(x) if type(x) is np.float64 else x for x in sample[key]]
        return sample

    def submit(self, seat, observation_id, controls):
        run, epoch, owner = seat
        body = {"schema": "phantom-fbw-1", "authority": "colin", "expected_run_id": run,
                "pilot_run_id": run, "pilot_epoch": epoch, "pilot_id": owner, "observation_id": observation_id,
                "reason": "Operator voice setpoint", **controls}
        action = self.srv.parse_action(body)
        result = self.srv.get_lab().accept_action(action)
        self.srv._record_accepted_action(body, result)
        return result

    def readback(self, sequence):
        lab = self.srv.get_lab()
        row = next((r for r in reversed(lab.action_log) if r["sequence"] == sequence), None)
        if row is None:
            raise Refused()
        from vtx.phantom.controls import COMMAND_FIELDS
        return {"sequence": sequence, "applied": bool(row.get("applied")),
                "cancelled": bool(row.get("cancelled")),
                "setpoints": {k: lab.aircraft.fcc.cmd.get(k) for k in (*COMMAND_FIELDS, "airbrake")},
                "instruments": project(self.observe())}

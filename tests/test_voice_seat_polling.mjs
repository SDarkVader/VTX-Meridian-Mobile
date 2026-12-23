import assert from 'node:assert/strict';
import { setImmediate as flush } from 'node:timers/promises';
import test from 'node:test';

const manual = {active: true, authority: 'manual', paused: true, ai_armed: false,
                run_id: 'retry', epoch: 1, clock_epoch: 0};
const armed = {...manual, authority: 'colin', paused: false, epoch: 2, ai_armed: true};
const taken = {...manual, epoch: 3, clock_epoch: 1};
const waiting = {...manual, run_id: 'previous', reading: true};

async function browser(t, initial) {
  const requests = [];
  const pending = [];
  const timers = new Map();
  const intervals = new Map();
  let timerId = 0;
  let click;
  let button;
  let feedback;
  let started;
  const firstRequest = new Promise(resolve => { started = resolve; });
  const row = {
    children: [],
    dataset: {},
    append(child) {
      child.parentElement = this;
      this.children.push(child);
    },
    after(child) { feedback = child; },
  };
  const document = {
    hidden: false,
    body: {classList: {contains: () => true}},
    getElementById: id => id === 'pocket-phantom-one-tap' ? row : null,
    createElement(tag) {
      const element = {
        addEventListener(event, handler) {
          assert.equal(event, 'click');
          click = handler;
        },
        setAttribute() {},
      };
      if (tag === 'button') button = element;
      return element;
    },
    addEventListener() {},
  };
  for (const [name, value] of Object.entries({
    document,
    location: {href: 'https://fixture.invalid/'},
    setInterval(callback, ms) {
      const id = ++timerId;
      intervals.set(id, {callback, ms});
      return id;
    },
    clearInterval(id) { intervals.delete(id); },
    setTimeout(callback, ms) {
      const id = ++timerId;
      timers.set(id, {callback, ms});
      return id;
    },
    clearTimeout(id) { timers.delete(id); },
    fetch(path, {body, signal}) {
      const request = {path: path.replace('/api/voice-seat/', ''), body: JSON.parse(body)};
      requests.push(request);
      return new Promise((resolve, reject) => {
        const entry = {resolve};
        pending.push(entry);
        started();
        signal?.addEventListener('abort', () => {
          const index = pending.indexOf(entry);
          if (index !== -1) pending.splice(index, 1);
          reject(new DOMException('Fixture request deadline', 'AbortError'));
        }, {once: true});
      });
    },
  })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, {configurable: true, writable: true, value});
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    });
  }

  function respond(status, index = 0) {
    assert.ok(pending[index], 'Expected a pending request');
    pending.splice(index, 1)[0].resolve({ok: status !== null, json: async () => status});
  }

  const loading = import(new URL('../voice-ui/pocket-voice-seat.mjs?' + encodeURIComponent(t.name), import.meta.url));
  await Promise.race([firstRequest, loading]);
  respond(initial);
  await loading;

  function activeInterval() {
    assert.equal(intervals.size, 1, 'Expected one active poll interval');
    return intervals.values().next().value;
  }

  return {
    requests,
    respond,
    document,
    get button() { return button; },
    get feedback() { return feedback; },
    get pollPeriod() { return activeInterval().ms; },
    poll: () => { void activeInterval().callback(); },
    click: (isTrusted = true) => click({isTrusted}),
    expire() {
      assert.equal(timers.size, 1, 'Expected one request deadline');
      const [{callback, ms}] = timers.values();
      assert.equal(ms, 3000);
      callback();
    },
    get pending() { return pending.length; },
    get deadlines() { return timers.size; },
  };
}

test('first failed status recovers on the next visible poll', async t => {
  const ui = await browser(t, null);
  assert.equal(ui.button, undefined);
  assert.equal(ui.pollPeriod, 1200);
  ui.document.hidden = true;
  ui.poll();
  assert.equal(ui.pending, 0);
  ui.document.hidden = false;
  ui.poll();
  ui.respond(manual);
  await flush();
  assert.equal(ui.button.textContent, 'Share instruments');
});

test('waiting polls skip overlap and recover after the request deadline', async t => {
  const ui = await browser(t, waiting);
  assert.equal(ui.pollPeriod, 250);
  ui.document.hidden = true;
  ui.poll();
  assert.equal(ui.pending, 0);
  ui.document.hidden = false;
  ui.poll();
  ui.poll();
  assert.equal(ui.pending, 1);
  ui.expire();
  await flush();
  assert.equal(ui.button.hidden, true);
  assert.equal(ui.pollPeriod, 1200);
  ui.poll();
  ui.respond(waiting);
  await flush();
  assert.equal(ui.pollPeriod, 250);
  ui.poll();
  ui.respond(manual);
  await flush();
  assert.equal(ui.button.textContent, 'Share instruments');
  assert.equal(ui.pollPeriod, 1200);
  assert.equal(ui.deadlines, 0);
});

test('toggle applies returned status immediately and fences pre-action replies', async t => {
  const ui = await browser(t, {...manual, linked: true});
  ui.poll();
  await ui.click(false);
  assert.equal(ui.requests.length, 2);
  const giving = ui.click();
  assert.deepEqual(ui.requests.at(-1), {path: 'toggle',
                                       body: {run_id: manual.run_id, epoch: manual.epoch, authority: 'colin'}});
  ui.respond(waiting);
  await flush();
  assert.equal(ui.button.textContent, 'Give AI control');
  assert.equal(ui.button.disabled, true);
  ui.respond(armed);
  await flush();
  assert.equal(ui.requests.length, 3, 'Successful handover must use the toggle response');
  await giving;
  assert.equal(ui.button.textContent, 'Take back control');

  const taking = ui.click();
  assert.deepEqual(ui.requests.at(-1), {path: 'toggle',
                                       body: {run_id: armed.run_id, epoch: armed.epoch, authority: 'manual'}});
  ui.respond(taken);
  await flush();
  assert.equal(ui.requests.length, 4, 'Successful takeback must use the toggle response');
  await taking;
  assert.equal(ui.button.textContent, 'Share instruments');
  assert.equal(ui.button.disabled, false);
  assert.equal(ui.deadlines, 0);
});

test('sharing instruments still waits for authoritative owner status', async t => {
  const ui = await browser(t, manual);
  const sharing = ui.click();
  assert.deepEqual(ui.requests.at(-1), {path: 'observe-grant',
                                       body: {run_id: manual.run_id, epoch: manual.epoch, clock_epoch: 0}});
  ui.respond({instruments_only: true, expires_in_s: 90});
  await flush();
  assert.equal(ui.requests.at(-1).path, 'ui-status');
  ui.respond({...manual, reading: true});
  await sharing;
  assert.equal(ui.button.textContent, 'Waiting for AI');
  assert.equal(ui.button.disabled, true);
  assert.equal(ui.pollPeriod, 250);
  assert.equal(ui.deadlines, 0);
});

test('unanswered takeback times out and reconciles the server outcome without resending', async t => {
  const ui = await browser(t, armed);
  const taking = ui.click();
  assert.equal(ui.button.disabled, true);
  ui.poll();
  assert.equal(ui.requests.length, 2);
  ui.expire();
  await flush();
  assert.equal(ui.requests.at(-1).path, 'ui-status');
  ui.respond(taken);
  await taking;
  assert.equal(ui.button.textContent, 'Share instruments');
  assert.equal(ui.button.disabled, false);
  assert.equal(ui.requests.filter(request => request.path === 'toggle').length, 1);
});

test('status polling resumes when takeback and its first status check both time out', async t => {
  const ui = await browser(t, armed);
  const taking = ui.click();
  ui.expire();
  await flush();
  ui.expire();
  await taking;
  assert.equal(ui.button.hidden, true);
  assert.match(ui.feedback.textContent, /unavailable/i);
  ui.poll();
  ui.respond(armed);
  await flush();
  assert.equal(ui.button.textContent, 'Take back control');
  assert.equal(ui.button.disabled, false);
  assert.equal(ui.requests.filter(request => request.path === 'toggle').length, 1);
  assert.equal(ui.deadlines, 0);
});

test('refused owner action refreshes status and preserves the server binding', async t => {
  const ui = await browser(t, armed);
  const taking = ui.click();
  ui.respond(null);
  await flush();
  assert.equal(ui.requests.at(-1).path, 'ui-status');
  ui.respond({...manual, run_id: 'next'});
  await taking;
  assert.equal(ui.button.textContent, 'Share instruments');
  assert.equal(ui.button.disabled, false);
  assert.equal(ui.requests.filter(request => request.path === 'toggle').length, 1);
});

test('measure foreground owner readiness across the full polling interval', async t => {
  const ui = await browser(t, {...manual, reading: true});
  const period = ui.pollPeriod;
  assert.equal(period, 250);
  const reports = [];
  for (const responseMs of [0, 40, 120]) {
    const phaseWaitMs = [];
    const readToPaintMs = [];
    for (let phase = 5; phase < period; phase += 10) {
      // The mocked server snapshots when the poll is sent. The voice host read
      // becomes ready between this poll and the next; each reply has fixed delay.
      for (const sentAt of [0, period]) {
        const linked = sentAt >= phase;
        ui.poll();
        ui.respond({...manual, reading: true, linked});
        await flush();
        assert.equal(ui.button.textContent, linked ? 'Give AI control' : 'Waiting for AI');
        assert.equal(ui.pollPeriod, linked ? 1200 : period);
        if (linked) {
          phaseWaitMs.push(sentAt - phase);
          readToPaintMs.push(sentAt + responseMs - phase);
        }
      }
    }
    const sorted = readToPaintMs.toSorted((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    reports.push({response_ms: responseMs, samples: sorted.length,
                  median_ms: sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2,
                  p95_ms: sorted[Math.ceil(.95 * sorted.length) - 1],
                  max_ms: sorted.at(-1), phase_wait_ms: phaseWaitMs,
                  read_to_paint_ms: readToPaintMs});
  }
  assert.equal(ui.deadlines, 0);
  t.diagnostic('OwnerPollTiming ' + JSON.stringify({interval_ms: period, reports}));
});

/* Does the caller's screen actually FOLLOW the answer into the room?

   The server half of this is covered by scripts/test-realtime.js: the event
   is published to the asker and the room exists when it lands. What that
   cannot check is the half that runs in a browser — whether this app, given
   that event, does anything with it.

   So: real index.html, real modules, a stubbed EventSource we can push a
   frame into, and a location we can watch. If the handler is wrong, or never
   registered, or reads a field the event does not carry, this fails here
   instead of on somebody's screen.

   Run:  node scripts/ui-ring-test.js     (from features/experts)
*/

import { spawn } from 'node:child_process';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 3996;
const BASE = `http://127.0.0.1:${PORT}`;

const results = [];
const check = (n, p, x = '') => results.push([p, n, x]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(fn, ms = 5000) {
  const until = Date.now() + ms;
  while (Date.now() < until) { if (fn()) return true; await sleep(50); }
  return false;
}

const dataDir = await mkdtemp(join(tmpdir(), 'vwp-ring-'));
const server = spawn(process.execPath, [join(ROOT, 'server/index.js')], {
  env: { ...process.env, PORT: String(PORT), LOG: 'off', DATA_DIR_OVERRIDE: dataDir },
  cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'],
});
const cleanup = async () => {
  server.kill('SIGTERM');
  await rm(dataDir, { recursive: true, force: true }).catch(() => {});
};

try {
  for (let i = 0; i < 60; i++) {
    try { await fetch(`${BASE}/api/health`); break; } catch { await sleep(100); }
  }

  const vc = new VirtualConsole();
  const consoleErrors = [];
  vc.on('jsdomError', (e) => consoleErrors.push(e.message));

  const html = await readFile(join(ROOT, 'public/index.html'), 'utf8');
  const dom = new JSDOM(html, { url: `${BASE}/`, pretendToBeVisual: true, virtualConsole: vc });
  const { window } = dom;
  window.scrollTo = () => {};

  /* ── the stub ─────────────────────────────────────────────────────────
     Every EventSource this app opens is captured, so the test can push a
     frame into it exactly as the gateway would. Nothing here fakes the app's
     own logic — only the transport. */
  const streams = [];
  class FakeEventSource {
    constructor(url) {
      this.url = url;
      this.listeners = new Map();
      streams.push(this);
    }
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, []);
      this.listeners.get(type).push(fn);
    }
    removeEventListener() {}
    close() { this.closed = true; }
    /* What the gateway does. */
    emit(type, payload) {
      for (const fn of this.listeners.get(type) ?? []) fn({ data: JSON.stringify(payload) });
    }
  }

  /* ── how a navigation is observed here ────────────────────────────────
     It is not, directly. `location` and its `href` are [Unforgeable] in the
     spec and jsdom implements them that way — own, non-configurable
     properties — so neither the object nor its setter can be replaced, and
     the URL cannot be read back.

     What jsdom does do is refuse the navigation and say so, once, on the
     virtual console. That refusal IS the observation: it happens only when
     something set `location.href`, which is the behaviour under test. So a
     yes must produce one and a no must not.

     The URL itself is pinned on the other side of the wire, in
     scripts/test-realtime.js, which asserts the event carries the meeting id
     and that the room behind it already exists. Between the two there is no
     gap worth a third mechanism. */
  const NAV = /Not implemented: navigation/i;
  const navigations = () => consoleErrors.filter((m) => NAV.test(m)).length;

  const realFetch = globalThis.fetch;
  const globals = {
    window, document: window.document, location: window.location, history: window.history,
    navigator: window.navigator, Event: window.Event, MouseEvent: window.MouseEvent,
    Node: window.Node, HTMLElement: window.HTMLElement, getComputedStyle: window.getComputedStyle,
    EventSource: FakeEventSource,
    fetch: (url, opts) => realFetch(new URL(String(url), BASE).href, opts),
  };
  for (const [k, v] of Object.entries(globals)) {
    Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  }
  Object.defineProperty(window, 'EventSource',
    { value: FakeEventSource, configurable: true, writable: true });
  Object.defineProperty(window.navigator, 'clipboard',
    { value: { writeText: async () => {} }, configurable: true });
  console.error = (...a) => { consoleErrors.push(a.map(String).join(' ')); };

  await import(`${ROOT}/public/js/app.js`);
  await waitFor(() => !window.document.body.textContent.includes('Loading your workspace'), 8000);

  /* More than one module opens /api/live — support.js has its own, and the
     first version of this test found that one and concluded the bell was not
     listening. The stream that matters is whichever one carries the ring. */
  const opened = await waitFor(
    () => streams.some((s) => s.listeners.has('instant-update')), 5000);
  check('the app opens a live stream', streams.length > 0, `${streams.length} streams`);
  const live = streams.find((s) => s.listeners.has('instant-update'));
  check('and something listens for the answer to a ring', opened && Boolean(live),
    streams.map((s) => `${s.url} [${[...s.listeners.keys()].join(' ')}]`).join(' | '));

  /* ── an incoming ring takes the screen ───────────────────────────────
     The thing that was actually missing. A ring used to be a badge and a
     chime and a card inside a popover nobody opened, so with three minutes on
     the clock the call went unanswered and both people saw nothing happen. */
  const $ = (sel) => window.document.querySelector(sel);
  const layerUp = () => Boolean($('.ringlayer') && !$('.ringlayer').hidden);

  check('no call on screen to begin with', !layerUp());

  live?.emit('instant-request', {
    id: 'ir_call1', status: 'pending', initiator: 'founder',
    founderName: 'Priya Raman', mentorName: 'Ada Sample',
    goal: 'Pricing, quickly — per seat or per invoice?',
    sessionMins: 30, priceInr: 1200,
    expiresAt: Date.now() + 3 * 60 * 1000,
    meetingId: 'mt-now-m1-call1',
  });
  await sleep(150);

  check('an incoming ring puts a call on the screen', layerUp());
  const text = () => $('.ringlayer')?.textContent ?? '';
  check('naming who is calling', text().includes('Priya Raman'), text().slice(0, 80));
  check('and what it is about', text().includes('per seat or per invoice'), text().slice(0, 120));
  check('with the money said out loud', /already paid/.test(text()), text().slice(0, 160));
  check('a clock that is running', /[0-9]:[0-9]{2}/.test($('.ring-clock')?.textContent ?? ''),
    $('.ring-clock')?.textContent);
  check('and two answers', Boolean($('.ring-yes') && $('.ring-no')));
  check('Join is focused, so a keyboard can answer it',
    window.document.activeElement === $('.ring-yes'),
    window.document.activeElement?.className);

  /* Hide is not an answer — the call stays live and stays in the bell. */
  $('.ring-dismiss')?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await sleep(80);
  check('Hide takes the card down without answering', !layerUp());

  /* The caller gave up. */
  live?.emit('instant-request', {
    id: 'ir_call2', status: 'pending', initiator: 'mentor',
    mentorName: 'Ada Sample', founderName: 'Priya Raman',
    goal: 'Ten minutes?', sessionMins: 30, priceInr: 0,
    expiresAt: Date.now() + 3 * 60 * 1000, meetingId: 'mt-now-m1-call2',
  });
  await sleep(120);
  check('a mentor offering time reads as free',
    layerUp() && /free — they are offering/.test(text()), text().slice(0, 160));

  live?.emit('instant-cancelled', { id: 'ir_call2' });
  await sleep(120);
  check('and a withdrawn call comes off the screen', !layerUp());

  /* A ring that is already dead must not be offered. */
  live?.emit('instant-request', {
    id: 'ir_stale', status: 'pending', initiator: 'founder',
    founderName: 'Late Caller', sessionMins: 30,
    expiresAt: Date.now() - 1000, meetingId: 'mt-now-m1-stale',
  });
  await sleep(120);
  check('an expired ring is never put up at all', !layerUp());

  /* ── the answer to a request this founder made ─────────────────────────
     Confirm → Start → Join. The confirm carries the mentor's own answer to
     "how soon can you be in the room", and the card prints that number rather
     than describing the wait in the abstract: "Ada said they can start in 10
     min" is a person keeping an appointment; "waiting for them to start" is a
     spinner. It goes nowhere on its own; a start offers Join; only the
     founder's own click on Join navigates. */
  const before = navigations();
  const ask = {
    id: 'ir_test1', status: 'accepted', startMins: 10,
    meetingId: 'mt-now-m1-abc123', mentorName: 'Ada Sample',
    initiator: 'founder', founderId: 'f1', mentorId: 'm1',
    expiresAt: Date.now() + 60 * 1000,
    confirmedAt: Date.now(), startBy: Date.now() + 10 * 60 * 1000, startedAt: null,
  };
  live?.emit('instant-update', ask);
  await sleep(150);
  check('a confirm puts the waiting card up', layerUp() && /Confirmed/.test(text()), text().slice(0, 160));
  check('  printing the time the mentor named', /Ada said they can start in 10 min/.test(text()),
    text().slice(0, 240));
  check('  and counting down to it', /until they start/.test(text()), text().slice(0, 240));
  check('  reading it off the row, not off a platform default',
    !/in 5 min/.test(text()), text().slice(0, 240));
  check('  and no Join button yet', !$('.ring-yes'));
  check('  and a confirm does not navigate', navigations() === before,
    `${navigations() - before} navigations`);

  /* A row from before the mentor was the one choosing still prints a number:
     the founder's old `confirmMins` held the same three values. */
  live?.emit('instant-update', { ...ask, startMins: null, confirmMins: 2,
    startBy: Date.now() + 2 * 60 * 1000 });
  await sleep(150);
  check('an older row falls back to the window it does carry',
    /Ada said they can start in 2 min/.test(text()), text().slice(0, 240));

  live?.emit('instant-update', ask);
  await sleep(150);
  live?.emit('instant-update', { ...ask, startedAt: Date.now() });
  await sleep(150);
  check('a start offers Join meeting', $('.ring-yes')?.textContent === 'Join meeting',
    $('.ring-yes')?.textContent);
  check('  saying the room is open', /opened the room/.test(text()), text().slice(0, 200));
  check('  and still does not navigate on its own', navigations() === before,
    `${navigations() - before} navigations`);
  $('.ring-yes')?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  await sleep(150);
  check('pressing Join takes the founder into the room', navigations() === before + 1,
    `${navigations() - before} navigations`);

  /* ── and a no does NOT ────────────────────────────────────────────────── */
  const afterYes = navigations();
  live?.emit('instant-update', {
    id: 'ir_test2', status: 'declined', meetingId: 'mt-now-m1-def456', mentorName: 'Ada Sample',
  });
  await sleep(150);
  check('a no does not navigate anywhere', navigations() === afterYes,
    `${navigations() - afterYes} navigations`);

  live?.emit('instant-update', {
    id: 'ir_test3', status: 'expired', meetingId: 'mt-now-m1-ghi789', mentorName: 'Ada Sample',
  });
  await sleep(150);
  check('and neither does an expiry', navigations() === afterYes,
    `${navigations() - afterYes} navigations`);

  check('and nothing else went wrong on the way',
    consoleErrors.filter((m) => !NAV.test(m)).length === 0,
    consoleErrors.filter((m) => !NAV.test(m)).slice(0, 2).join(' | ').slice(0, 200));
} catch (err) {
  check('ring run completed', false, `${err.message}\n${(err.stack ?? '').split('\n')[1] ?? ''}`);
} finally {
  await cleanup();
}

let bad = 0;
for (const [passed, name, extra] of results) {
  if (!passed) bad++;
  console.log(`${passed ? '✅' : '❌'} ${name.padEnd(52)}${passed ? '' : ` → ${extra}`}`);
}
console.log(`\n${results.length - bad}/${results.length} checks passed`);
process.exit(bad ? 1 : 0);

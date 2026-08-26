/* ─────────────────────────────────────────────────────────────────────────
   The slot picker's three scales, driven the way a founder drives them.

   Boots the real server against a scratch data directory, seeds one mentor
   with a deliberately awkward calendar, loads the real app in jsdom, opens the
   profile and presses Day / Week / Month. Everything asserted here is read out
   of the rendered DOM — no view internals are imported, because the thing worth
   testing is what a founder can see and press.

   The mentor's availability is not tidy on purpose:

     * hours spread over three separate weeks, with an EMPTY WEEK between the
       second and third, so "next week" has to skip rather than step;
     * hours on a Sunday, which is the last column of a Monday-first week and
       the one an off-by-one lands on;
     * hours at UTC 20:00, which for a founder at +5:30 is 1:30 AM the NEXT
       DAY — the bug the month grid was rebuilt to fix, and the one a new view
       is most likely to reintroduce.

     node scripts/slotview-test.js
   ───────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 3997;
const BASE = `http://127.0.0.1:${PORT}`;

const results = [];
const check = (name, pass, note = '') => results.push([pass, name, note]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(fn, ms = 5000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (await fn()) return true;
    await sleep(60);
  }
  return false;
}

const dataDir = await mkdtemp(join(tmpdir(), 'vwp-slot-'));
const server = spawn(process.execPath, [join(ROOT, 'server/index.js')], {
  env: { ...process.env, PORT: String(PORT), LOG: 'off', DATA_DIR_OVERRIDE: dataDir },
  cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'],
});
server.stderr.on('data', (d) => process.stderr.write(`[server] ${d}`));

const cleanup = async () => {
  server.kill('SIGTERM');
  await rm(dataDir, { recursive: true, force: true }).catch(() => {});
};

/* ── the awkward calendar ────────────────────────────────────────────────── */

const pad = (n) => String(n).padStart(2, '0');
const key = (ms) => new Date(ms).toISOString().slice(0, 10);
const DAY = 86_400_000;

/* Anchor on the Monday at least two days out, so nothing is inside the
   one-hour lead time and the shape below does not depend on today. */
const base = (() => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  const ms = d.getTime() + 2 * DAY;
  const dow = (new Date(ms).getUTCDay() + 6) % 7;      // Monday-first
  return ms + (7 - dow) * DAY;                          // the next Monday
})();

const w1 = key(base);                 // week 1, Monday
const w1sun = key(base + 6 * DAY);    // week 1, Sunday — the last column
const w2 = key(base + 8 * DAY);       // week 2, Tuesday
const w4 = key(base + 22 * DAY);      // week 4 — week 3 is left EMPTY

const avail = {
  [w1]: [4, 10, 20],   // 20:00 UTC = 1:30 AM next day for a +5:30 founder
  [w1sun]: [6],
  [w2]: [5, 9],
  [w4]: [7],
};

try {
  for (let i = 0; i < 80; i++) {
    try { await fetch(`${BASE}/api/health`); break; } catch { await sleep(100); }
  }

  await fetch(`${BASE}/api/mentors`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      id: 'slot-1', name: 'Ada Sample', occupation: 'ex-VP Growth', company: 'TestCo',
      band: '10–14 yrs', years: 12, revenue: '$1M – $10M', revenueVerified: true,
      idVerified: true, linkedinVerified: true, companyVerified: true, references: 3,
      rating: 4.8, reviews: 20, sessions: 90, analysis: 4.7, completion: 98,
      cancels12mo: 1, replyHrs: 3, onTime: 97, tz: 'GMT (UTC+0)', tzOff: 0,
      langs: ['English'], geos: ['India'], domains: ['B2B SaaS'], stages: ['MVP live'],
      expertise: ['Pricing & packaging', 'Go-to-market strategy'],
      bio: 'Sample bio.', wins: ['A win'], career: [['2020', 'TestCo', 'VP']],
      quotes: [['Great.', 'Founder']], avail,
    }),
  });

  /* ── the app, in a DOM ─────────────────────────────────────────────────── */

  const vc = new VirtualConsole();
  const consoleErrors = [];
  vc.on('jsdomError', (e) => consoleErrors.push(e.message));

  const html = await readFile(join(ROOT, 'public/index.html'), 'utf8');
  const dom = new JSDOM(html, { url: `${BASE}/`, pretendToBeVisual: true, virtualConsole: vc });
  const { window } = dom;
  window.scrollTo = () => {};

  const realFetch = globalThis.fetch;
  const globals = {
    window, document: window.document, location: window.location, history: window.history,
    navigator: window.navigator, Event: window.Event, MouseEvent: window.MouseEvent,
    KeyboardEvent: window.KeyboardEvent, Node: window.Node, HTMLElement: window.HTMLElement,
    getComputedStyle: window.getComputedStyle, localStorage: window.localStorage,
    fetch: (url, opts) => realFetch(new URL(url, BASE).href, opts),
  };
  for (const [k, v] of Object.entries(globals)) {
    Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  }
  Object.defineProperty(window.navigator, 'clipboard',
    { value: { writeText: async () => {} }, configurable: true });
  console.error = (...a) => { consoleErrors.push(a.map(String).join(' ')); };

  const $ = (s) => window.document.querySelector(s);
  const $$ = (s) => [...window.document.querySelectorAll(s)];
  const txt = () => window.document.body.textContent;
  const click = async (node) => {
    node.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await sleep(140);
  };
  const press = async (node, kname) => {
    node.dispatchEvent(new window.KeyboardEvent('keydown', { key: kname, bubbles: true }));
    await sleep(140);
  };
  const tab = (label) => $$('.vtog-b').find((b) => b.textContent.trim() === label);

  await import(`${ROOT}/public/js/app.js`);
  await waitFor(() => !txt().includes('Loading your workspace'), 8000);

  window.location.hash = '#/mentor/slot-1';
  window.dispatchEvent(new window.Event('hashchange'));
  const opened = await waitFor(() => txt().includes('Pick a time'), 8000);
  check('mentor profile opens', opened);
  if (!opened) throw new Error('profile never rendered');

  /* ── the toggle exists and says what it is ─────────────────────────────── */

  check('three scales offered',
    $$('.vtog-b').map((b) => b.textContent.trim()).join('/') === 'Day/Week/Month',
    $$('.vtog-b').map((b) => b.textContent.trim()).join('/'));
  check('exposed as a radiogroup', $('.vtog')?.getAttribute('role') === 'radiogroup');
  check('month is the default', tab('Month')?.classList.contains('on'));
  check('month draws its calendar', !!$('.cal-grid') && !!$('.dayp'));
  check('only the checked scale is tabbable',
    $$('.vtog-b').filter((b) => b.getAttribute('tabindex') === '0').length === 1);

  /* ── week ──────────────────────────────────────────────────────────────── */

  await click(tab('Week'));
  check('week view renders', !!$('.wk-grid'));
  check('week shows seven columns', $$('.wk-col').length === 7, String($$('.wk-col').length));
  check('month calendar is gone in week view', !$('.cal-grid'));

  const heads = $$('.wk-dow').map((e) => e.textContent.trim());
  check('week runs Monday to Sunday',
    heads.join(' ') === 'Mon Tue Wed Thu Fri Sat Sun', heads.join(' '));

  /* The founder is at +5:30 and the mentor at 0. UTC 20:00 on the Monday is
     1:30 AM on the TUESDAY for the founder, so it must appear in the Tuesday
     column — the whole reason slots are bucketed by local date. */
  const colOf = (name) => {
    const i = heads.indexOf(name);
    return i < 0 ? null : $$('.wk-col')[i];
  };
  const times = (name) => [...(colOf(name)?.querySelectorAll('.wslot') ?? [])]
    .map((e) => e.textContent.trim());

  check('late UTC hour lands on the founder\'s next day',
    times('Tue').includes('1:30 AM') && !times('Mon').includes('1:30 AM'),
    `Mon=[${times('Mon')}] Tue=[${times('Tue')}]`);
  check('Monday keeps its own morning hours',
    times('Mon').includes('9:30 AM') && times('Mon').includes('3:30 PM'),
    `Mon=[${times('Mon')}]`);
  check('the Sunday column is populated', times('Sun').length === 1, `Sun=[${times('Sun')}]`);
  check('empty weekdays render as empty columns',
    (colOf('Wed')?.querySelectorAll('.wslot').length ?? -1) === 0);

  /* ── offering hours from the week grid ─────────────────────────────────── */

  const firstFree = $('.wslot:not(.taken)');
  await click(firstFree);
  check('an hour can be offered from the week grid', $$('.wslot.on').length === 1);
  check('offering it updates the summary', /Offering 1 of 3/.test(txt()));

  await click($$('.wslot:not(.taken)')[1]);
  await click($$('.wslot:not(.taken)')[2]);
  check('three hours offered', /Offering 3 of 3/.test(txt()), txt().match(/Offering \d of \d/)?.[0]);

  const before = $$('.wslot.on').length;
  await click($$('.wslot:not(.taken)')[3]);
  check('a fourth is refused, not silently accepted',
    $$('.wslot.on').length === before && /at most 3/.test($('#toast')?.textContent ?? ''),
    $('#toast')?.textContent ?? 'no toast');

  await click($('.wslot.on'));
  check('an offer can be taken back', /Offering 2 of 3/.test(txt()));

  /* ── skipping the empty week ───────────────────────────────────────────── */

  const label = () => $('.wk-lbl')?.textContent.trim();
  const w1Label = label();
  await click($$('.wk-hd .cal-nav')[1]);
  const w2Label = label();
  await click($$('.wk-hd .cal-nav')[1]);
  const w3Label = label();
  check('next week moves forward', w2Label !== w1Label, `${w1Label} → ${w2Label}`);
  check('an empty week is skipped, not stepped into',
    $$('.wslot').length > 0, `${w2Label} → ${w3Label}, slots=${$$('.wslot').length}`);
  check('forward arrow disables at the end',
    $$('.wk-hd .cal-nav')[1]?.disabled === true);

  /* ── day ───────────────────────────────────────────────────────────────── */

  await click(tab('Day'));
  check('day view renders', !!$('.dayp.wide') && !$('.wk-grid'));
  check('day view can be navigated', $$('.dayp-hd.nav .cal-nav').length === 2);
  /* Weekday, day and month, all spelled out. No comma is asserted: en-GB puts
     one between weekday and date on some ICU builds and not on others, and a
     test that pins the separator fails on a different Node rather than on a
     different behaviour. */
  check('day view names the date in full',
    /^\w+day,? \d{1,2} \w+$/.test(($('.dayp-hd.nav b')?.textContent ?? '').trim()),
    $('.dayp-hd.nav b')?.textContent ?? '');
  check('offers survive the scale change', /Offering 2 of 3/.test(txt()));

  const dayLabel = $('.dayp-hd.nav b')?.textContent;
  await click($$('.dayp-hd.nav .cal-nav')[0]);
  check('previous open day steps back',
    $('.dayp-hd.nav b')?.textContent !== dayLabel,
    `${dayLabel} → ${$('.dayp-hd.nav b')?.textContent}`);

  /* ── the scale is remembered, and the keyboard works ───────────────────── */

  check('the choice is written down', window.localStorage.getItem('vwp.slotView') === 'day',
    String(window.localStorage.getItem('vwp.slotView')));

  await press(tab('Day'), 'ArrowRight');
  check('arrow keys move between scales', tab('Week')?.classList.contains('on'),
    $$('.vtog-b').find((b) => b.classList.contains('on'))?.textContent);

  await click(tab('Month'));
  check('month still works after the others', !!$('.cal-grid') && !!$('.dayp'));
  check('offers survive every scale change', /Offering 2 of 3/.test(txt()));

  /* ── and the booking it all exists for still goes through ──────────────── */

  const goalBox = $$('textarea.inp').pop();
  goalBox.value = 'Decide per-seat vs per-invoice.';
  goalBox.dispatchEvent(new window.Event('input', { bubbles: true }));
  await sleep(60);

  const request = $$('button').find((b) => b.textContent.trim() === 'Request meeting');
  check('request enabled once times and a goal exist', request && !request.disabled);

  check('no console errors', consoleErrors.length === 0, consoleErrors.slice(0, 2).join(' | '));
} catch (err) {
  check('harness ran to completion', false, err.message);
} finally {
  await cleanup();
}

/* ── report ─────────────────────────────────────────────────────────────── */

let bad = 0;
for (const [pass, name, note] of results) {
  if (!pass) bad += 1;
  console.log(`${pass ? '  ok  ' : '  FAIL'} ${name}${note && !pass ? `   → ${note}` : ''}`);
}
console.log(`\n${results.length - bad}/${results.length} checks passed`);
process.exit(bad ? 1 : 0);

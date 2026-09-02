/* Frontend smoke test for the meeting-booking UI.

   Boots the real Experts server, loads the real index.html in jsdom with
   working ES modules, and opens a mentor profile — which is the thing that
   actually has to not throw. `node --check` cannot catch what breaks a
   profile page: a name read before its declaration is valid syntax and a
   ReferenceError at render, and this file exists because that has already
   happened once here (see the comment on `breakdown` in views/mentor.js).

   What it asserts, in order of how much it would hurt to get wrong:

     the profile renders at all
     all three meeting options are on it, for a paid mentor and a free one
     the option a mentor does not offer is drawn OFF with a reason, not hidden
     the sentence that says paying is not booking is present
     choosing Instant changes what the button will do
     nothing wrote an error to the console on the way

   Run:  node scripts/ui-booking-test.js     (from features/experts)
*/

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
const check = (n, p, x = '') => results.push([p, n, x]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(fn, ms = 5000) {
  const until = Date.now() + ms;
  while (Date.now() < until) { if (fn()) return true; await sleep(60); }
  return false;
}

const dataDir = await mkdtemp(join(tmpdir(), 'vwp-uib-'));
const server = spawn(process.execPath, [join(ROOT, 'server/index.js')], {
  env: { ...process.env, PORT: String(PORT), LOG: 'off', DATA_DIR_OVERRIDE: dataDir },
  cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'],
});
const cleanup = async () => {
  server.kill('SIGTERM');
  await rm(dataDir, { recursive: true, force: true }).catch(() => {});
};

const post = (p, b) => fetch(BASE + p, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b),
}).then((r) => r.json());

const days = [];
{
  const base = new Date(); base.setUTCHours(0, 0, 0, 0);
  for (let i = 1; i <= 7; i++) {
    const d = new Date(base); d.setUTCDate(d.getUTCDate() + i);
    days.push(d.toISOString().slice(0, 10));
  }
}

const mentorFixture = (over) => ({
  name: 'Ada Sample', occupation: 'ex-VP Growth', company: 'TestCo',
  band: '10–14 yrs', years: 12, revenue: '$1M – $10M', revenueVerified: true,
  idVerified: true, linkedinVerified: true, companyVerified: true, references: 3,
  rating: 4.8, reviews: 20, sessions: 90, analysis: 4.7, completion: 98,
  cancels12mo: 1, replyHrs: 3, onTime: 97, tz: 'IST (UTC+5:30)', tzOff: 5.5,
  langs: ['English'], geos: ['India'], domains: ['B2B SaaS'], stages: ['MVP live'],
  expertise: ['Pricing & packaging'], sessionMins: 45,
  bio: 'Sample bio.', wins: ['A win'], career: [['2020', 'TestCo', 'VP']],
  quotes: [['Great.', 'Founder']],
  avail: Object.fromEntries(days.map((d) => [d, [4, 10]])),
  face: { skin: 'tan', hair: 'black', hairstyle: 'bun', collar: 'shirt',
          bg1: '#dff0e6', bg2: '#b9dcc8', cloth: '#0d6a45', cloth2: '#0a4830' },
  ...over,
});

try {
  for (let i = 0; i < 60; i++) {
    try { await fetch(`${BASE}/api/health`); break; } catch { await sleep(100); }
  }

  await post('/api/mentors', mentorFixture({
    id: 'paid-1', name: 'Paid Mentor', priceMode: 'paid', sessionPriceInr: 2000,
  }));
  await post('/api/mentors', mentorFixture({
    id: 'free-1', name: 'Free Mentor', priceMode: 'free',
    /* Available right now, so the instant option is live rather than off —
       one of the two branches has to exercise it. */
    availableUntil: Date.now() + 30 * 60 * 1000,
  }));

  const vc = new VirtualConsole();
  const consoleErrors = [];
  vc.on('jsdomError', (e) => consoleErrors.push(e.message));

  const html = await readFile(join(ROOT, 'public/index.html'), 'utf8');
  const dom = new JSDOM(html, { url: `${BASE}/#/mentor/paid-1`, pretendToBeVisual: true, virtualConsole: vc });
  const { window } = dom;
  window.scrollTo = () => {};

  const realFetch = globalThis.fetch;
  const globals = {
    window, document: window.document, location: window.location, history: window.history,
    navigator: window.navigator, Event: window.Event, MouseEvent: window.MouseEvent,
    Node: window.Node, HTMLElement: window.HTMLElement, getComputedStyle: window.getComputedStyle,
    fetch: (url, opts) => realFetch(new URL(url, BASE).href, opts),
  };
  for (const [k, v] of Object.entries(globals)) {
    Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  }
  Object.defineProperty(window.navigator, 'clipboard',
    { value: { writeText: async () => {} }, configurable: true });
  console.error = (...a) => { consoleErrors.push(a.map(String).join(' ')); };

  const txt = () => window.document.body.textContent;
  const $$ = (s) => [...window.document.querySelectorAll(s)];
  const byText = (s, t) => $$(s).find((e) => e.textContent.trim().includes(t));
  /* Match a meeting option on its NAME, not on the row's whole text. The
     first version of this searched the row text and kept finding the wrong
     row: an option that is drawn off explains itself by pointing at another
     one ("Choose Free meeting below"), so the paid row contains the words
     "Free meeting" too. A test that can match the row it is not asking
     about will eventually pass for the wrong reason. */
  const option = (name) => $$('.mtype').find(
    (e) => e.querySelector('.mtype-name')?.textContent.trim() === name);
  const click = async (el) => {
    el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await sleep(220);
  };

  await import(`${ROOT}/public/js/app.js`);
  await waitFor(() => !txt().includes('Loading your workspace'), 8000);

  /* ── a paid mentor ─────────────────────────────────────────────────── */

  window.location.hash = '#/mentor/paid-1';
  await sleep(400);
  const rendered = await waitFor(() => txt().includes('Paid Mentor'), 6000);
  check('the paid mentor profile renders', rendered, txt().slice(0, 120));

  const rows = $$('.mtype');
  check('all three meeting options are on it', rows.length === 3, `${rows.length} rows`);
  check('paid meeting is offered', !!option('Paid meeting'));
  check('instant meeting is offered', !!option('Instant meeting'));
  check('free meeting is offered', !!option('Free meeting'));

  const freeRow = option('Free meeting');
  check('free is drawn OFF for a mentor who charges, not hidden',
    freeRow?.classList.contains('off') === true, freeRow?.className);
  check('and says why', /charges for their time/.test(freeRow?.textContent ?? ''),
    freeRow?.textContent?.slice(0, 90));

  const paidRow = option('Paid meeting');
  check('paid is selected by default', paidRow?.classList.contains('on') === true, paidRow?.className);
  check('and carries a price', /₹\s?2,000|₹2,000/.test(paidRow?.textContent ?? ''),
    paidRow?.textContent?.slice(0, 80));

  check('the profile says paying is not booking',
    /does not book the meeting/i.test(txt()));
  check('and names what happens instead',
    /accepts your time or offers another one/i.test(txt()));

  /* Instant is off for this mentor — they are not marked available — so the
     row must be un-clickable rather than a button that silently does nothing. */
  const instantRow = option('Instant meeting');
  check('instant is off when the mentor is not available now',
    instantRow?.classList.contains('off') === true, instantRow?.className);

  /* ── a free mentor, available right now ────────────────────────────── */

  window.location.hash = '#/mentor/free-1';
  await sleep(400);
  check('the free mentor profile renders', await waitFor(() => txt().includes('Free Mentor'), 6000));

  const freeRow2 = option('Free meeting');
  check('free meeting is live for a mentor who does not charge',
    freeRow2?.classList.contains('off') === false && freeRow2?.classList.contains('on') === true,
    freeRow2?.className);
  const paidRow2 = option('Paid meeting');
  check('and paid is the one drawn off', paidRow2?.classList.contains('off') === true, paidRow2?.className);
  check('with a reason a founder can read',
    /does not charge/.test(paidRow2?.textContent ?? ''), paidRow2?.textContent?.slice(0, 90));

  const instantRow2 = option('Instant meeting');
  check('instant is live while their window is open',
    instantRow2?.classList.contains('off') === false, instantRow2?.className);
  /* The live line says the mentor is reachable, not that a countdown is
     running. Availability is a presence heartbeat that renews itself while
     their console is open, so a founder is told what the dot means — this
     rings on a screen somebody is sitting at — rather than a number of
     minutes that is about to be extended anyway. */
  check('and says they are at their desk', /at their desk/.test(instantRow2?.textContent ?? ''),
    instantRow2?.textContent?.slice(0, 90));

  /* Choosing it has to change what the button will do — the whole point of
     the chooser is that one button serves two errands. */
  const before = byText('.buybar button', 'Request')?.textContent ?? '';
  await click(instantRow2);
  const after = byText('.buybar button', 'Request')?.textContent ?? '';
  check('choosing Instant changes the button', before !== after, `"${before}" → "${after}"`);
  check('and the button now offers an instant meeting', /instant/i.test(after), after);
  check('the instant row is the selected one',
    option('Instant meeting')?.classList.contains('on') === true);
  check('an instant meeting does not ask for a slot',
    !/Select at least one time/.test(txt()));

  check('nothing wrote an error to the console', consoleErrors.length === 0,
    consoleErrors.slice(0, 2).join(' | ').slice(0, 200));
} catch (err) {
  check('ui run completed', false, `${err.message}\n${(err.stack ?? '').split('\n')[1] ?? ''}`);
} finally {
  await cleanup();
}

let bad = 0;
for (const [passed, name, extra] of results) {
  if (!passed) bad++;
  console.log(`${passed ? '✅' : '❌'} ${name.padEnd(58)}${passed ? '' : ` → ${extra}`}`);
}
console.log(`\n${results.length - bad}/${results.length} checks passed`);
process.exit(bad ? 1 : 0);

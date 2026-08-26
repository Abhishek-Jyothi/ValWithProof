/* Frontend smoke test: boots the real server, loads index.html in jsdom with
   working ES modules + fetch, and drives the UI the way a founder would. */

import { spawn } from 'node:child_process';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 3998;
const BASE = `http://127.0.0.1:${PORT}`;

const results = [];
const check = (n, p, x = '') => results.push([p, n, x]);

const dataDir = await mkdtemp(join(tmpdir(), 'vwp-ui-'));
const server = spawn(process.execPath, [join(ROOT, 'server/index.js')], {
  env: { ...process.env, PORT: String(PORT), LOG: 'off', DATA_DIR_OVERRIDE: dataDir },
  cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe']
});
server.stderr.on('data', d => process.stderr.write(`[server] ${d}`));

const cleanup = async () => {
  server.kill('SIGTERM');
  await rm(dataDir, { recursive: true, force: true }).catch(() => {});
};

const post = (p, b) => fetch(BASE + p, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b)
}).then(r => r.json());

try {
  for (let i = 0; i < 60; i++) {
    try { await fetch(`${BASE}/api/health`); break; } catch { await sleep(100); }
  }

  /* one mentor so the flows are reachable */
  const days = [];
  const base = new Date(); base.setUTCHours(0, 0, 0, 0);
  for (let i = 1; i <= 7; i++) {
    const d = new Date(base); d.setUTCDate(d.getUTCDate() + i);
    days.push(d.toISOString().slice(0, 10));
  }
  await post('/api/mentors', {
    id: 'ui-1', name: 'Ada Sample', occupation: 'ex-VP Growth', company: 'TestCo',
    band: '10–14 yrs', years: 12, revenue: '$1M – $10M', revenueVerified: true,
    idVerified: true, linkedinVerified: true, companyVerified: true, references: 3,
    rating: 4.8, reviews: 20, sessions: 90, analysis: 4.7, completion: 98,
    cancels12mo: 1, replyHrs: 3, onTime: 97, tz: 'IST (UTC+5:30)', tzOff: 5.5,
    langs: ['English'], geos: ['India'], domains: ['B2B SaaS'], stages: ['MVP live'],
    expertise: ['Pricing & packaging', 'Go-to-market strategy'],
    bio: 'Sample bio.', wins: ['A win'], career: [['2020', 'TestCo', 'VP']],
    quotes: [['Great.', 'Founder']],
    avail: Object.fromEntries(days.map(d => [d, [4, 10]])),
    face: { skin: 'tan', hair: 'black', hairstyle: 'bun', collar: 'shirt',
            bg1: '#dff0e6', bg2: '#b9dcc8', cloth: '#0d6a45', cloth2: '#0a4830' }
  });

  /* jsdom does not run <script type="module">, so we give Node the DOM globals
     and import the real ES modules directly. Same source files the browser loads. */
  const vc = new VirtualConsole();
  const consoleErrors = [];
  vc.on('jsdomError', e => consoleErrors.push(e.message));

  const html = await readFile(join(ROOT, 'public/index.html'), 'utf8');
  const dom = new JSDOM(html, { url: `${BASE}/`, pretendToBeVisual: true, virtualConsole: vc });
  const { window } = dom;
  window.scrollTo = () => {};

  const realFetch = globalThis.fetch;   // capture before we shadow it
  const globals = {
    window, document: window.document, location: window.location, history: window.history,
    navigator: window.navigator, Event: window.Event, MouseEvent: window.MouseEvent,
    Node: window.Node, HTMLElement: window.HTMLElement, getComputedStyle: window.getComputedStyle,
    fetch: (url, opts) => realFetch(new URL(url, BASE).href, opts)
  };
  for (const [k, v] of Object.entries(globals)) {
    Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  }
  Object.defineProperty(window.navigator, 'clipboard',
    { value: { writeText: async () => {} }, configurable: true });

  const origError = console.error;
  console.error = (...a) => { consoleErrors.push(a.map(String).join(' ')); };

  const txt = () => window.document.body.textContent;
  const $ = s => window.document.querySelector(s);
  const $$ = s => [...window.document.querySelectorAll(s)];
  const byText = (s, t) => $$(s).find(e => e.textContent.trim().includes(t));
  const click = async el => { el.dispatchEvent(new window.MouseEvent('click', { bubbles: true })); await sleep(220); };
  const typeIn = async (el, v) => {
    el.value = v;
    el.dispatchEvent(new window.Event('input', { bubbles: true }));
    await sleep(30);
  };

  await import(`${ROOT}/public/js/app.js`);

  await waitFor(() => !txt().includes('Loading your workspace'), 6000);

  check('app boots', txt().includes('Find a mentor'));
  check('no sign-in screen', !/Sign in|Sign up/i.test(txt()));
  check('account rendered', txt().includes('Abhishek Jyothi'));
  check('wallet chip rendered', /◆\s*\d+\s*credits/.test(txt()));

  const tabs = $$('#tabs button').map(b => b.textContent.replace(/\d+/g, '').trim());
  check('five tabs', tabs.length === 5, tabs.join(' | '));
  check('tab labels', JSON.stringify(tabs) === JSON.stringify(
    ['Find a mentor', 'My meetings', 'Messages', 'Credits', 'Investor pitch🔒']), tabs.join(' | '));

  /* ── brief → pipeline → shortlist ─────────────────── */
  await typeIn($('textarea.inp'),
    'A B2B SaaS invoicing tool for Indian SMBs. MVP live, 40 paying customers, ₹7,20,000 MRR. '
    + 'Stuck on pricing — per seat or per invoice?');
  await click(byText('button', 'Analyse & recommend'));
  await waitFor(() => txt().includes('Brief analysis'), 6000);

  check('pipeline panel renders', txt().includes('Brief analysis'));
  check('brief quality shown', /\d+\/100/.test(txt()));
  check('inference explained', txt().includes('confident'));
  check('evidence shown', txt().includes('matched'));
  check('mentor ranked', txt().includes('Ada Sample') && txt().includes('FIT SCORE'));
  check('score breakdown drawn', $$('.brkrow').length >= 6, String($$('.brkrow').length));
  check('portrait rendered as svg', !!$('.xcard svg.pf'));

  /* ── profile → booking ────────────────────────────── */
  await click($('.xcard'));
  await waitFor(() => txt().includes('Advisory areas'), 5000);
  check('profile opens', txt().includes('Advisory areas') && txt().includes('Proof of impact'));
  check('slot grid drawn', $$('.slot').length > 0, String($$('.slot').length));
  check('request disabled before slot', byText('button', 'Request meeting')?.disabled === true);

  await click($('.slot'));
  await typeIn($$('textarea.inp').pop(), 'Decide per-seat vs per-invoice.');
  const reqBtn = byText('button', 'Request meeting');
  check('request enabled after slot + goal', reqBtn && !reqBtn.disabled);
  await click(reqBtn);
  await waitFor(() => txt().includes('My meetings'), 6000);

  check('lands on meetings', txt().includes('My meetings'));
  check('meet room shown', /meet\.google\.com\//.test(txt()));
  check('pending state', txt().includes('Awaiting confirmation'));
  const joinPending = byText('a', 'Join Google Meet');
  check('join inert while pending', joinPending && !joinPending.getAttribute('href'));
  check('escrow reflected in chip', /·\s*6\s*held/.test(txt()));

  /* ── confirm → live meet link ─────────────────────── */
  await click(byText('button', 'Simulate confirmation'));
  await waitFor(() => txt().includes('Confirmed'), 6000);
  const joinLink = byText('a', 'Join Google Meet');
  check('join link live', /^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/
    .test(joinLink?.getAttribute('href') ?? ''), joinLink?.getAttribute('href') ?? 'none');
  check('opens in a new tab', joinLink?.getAttribute('target') === '_blank');
  const cal = byText('a', 'Add to Calendar');
  check('calendar link present', !!cal && cal.href.includes('calendar.google.com'));
  check('unread badge on Messages',
    !!$$('#tabs button').find(b => /Messages/.test(b.textContent) && /\d/.test(b.textContent)));

  /* ── messages ─────────────────────────────────────── */
  await click($$('#tabs button').find(b => /Messages/.test(b.textContent)));
  await waitFor(() => txt().includes('Ada Sample'), 5000);
  check('thread listed', !!$('.thread'));
  check('mentor reply visible', txt().includes('Confirmed — see you then'));
  check('meet link in conversation', /meet\.google\.com/.test(txt()));
  await typeIn($('.sendrow textarea'), 'Sending our pricing sheet.');
  const sendBtn = byText('.sendrow button', 'Send');
  process.stderr.write(`[debug] textarea=${!!$('.sendrow textarea')} sendBtn=${!!sendBtn}\n`);
  await click(sendBtn);
  await sleep(600);
  process.stderr.write(`[debug] toast=${$('#toast')?.textContent} errors=${JSON.stringify(consoleErrors.slice(0,3))}\n`);
  process.stderr.write(`[debug] boxValue=${JSON.stringify($('.sendrow textarea')?.value)}\n`);
  const probe = await (await realFetch(`${BASE}/api/threads`)).json();
  process.stderr.write(`[debug] server msgs=${probe[0]?.msgs.map(m=>m.who).join(',')}\n`);
  await waitFor(() => txt().includes('Sending our pricing sheet'), 5000);
  check('message appears in thread', txt().includes('Sending our pricing sheet'));

  /* ── credits ──────────────────────────────────────── */
  await click($$('#tabs button').find(b => /Credits/.test(b.textContent)));
  await waitFor(() => txt().includes('Buy credits'), 5000);
  check('credits view renders', txt().includes('Transaction history'));
  check('ledger shows the escrow hold', txt().includes('Escrow hold'));
  check('tier table has no dev column', !/Developers/.test(txt()) && txt().includes('Mentors available'));

  /* ── pitch lock → unlock ──────────────────────────── */
  await click($$('#tabs button').find(b => /Investor pitch/.test(b.textContent)));
  await waitFor(() => txt().includes('Investor Pitch'), 5000);
  check('pitch locked', txt().includes('Investor Pitch is locked'));

  await click($$('#tabs button').find(b => /Credits/.test(b.textContent)));
  await waitFor(() => txt().includes('Buy credits'), 5000);
  const unlockPack = $$('.pack').find(p => /UNLOCKS INVESTOR PITCH/.test(p.textContent));
  await click(unlockPack.querySelector('button'));
  await waitFor(() => !$$('#tabs button').find(b => /Investor pitch/.test(b.textContent))
    ?.textContent.includes('🔒'), 6000);
  await click($$('#tabs button').find(b => /Investor pitch/.test(b.textContent)));
  await waitFor(() => txt().includes('Unlocked'), 5000);
  check('pitch unlocks after purchase', txt().includes('Unlocked'));
  check('no investor directory', !/Investors on the platform/.test(txt()));

  /* ── support bot ──────────────────────────────────── */
  await click($('#support-open'));
  await sleep(150);
  check('support opens', !!$('.chatwin'));
  await click(byText('.quick button', 'How do I join the meeting?'));
  await sleep(700);
  check('support answers from the KB', /Google Meet/.test($('.cwb').textContent));

  console.error = origError;
  check('no uncaught page errors', consoleErrors.length === 0, consoleErrors.slice(0, 2).join(' | '));
} catch (err) {
  check('ui run completed', false, err.stack?.split('\n').slice(0, 2).join(' ') ?? String(err));
} finally {
  await cleanup();
}

const w = results.reduce((n, r) => Math.max(n, r[1].length), 0);
for (const [pass, name, extra] of results) {
  console.log(`${pass ? '✅' : '❌'} ${name.padEnd(w)} ${!pass && extra ? `→ ${extra}` : ''}`);
}
const failed = results.filter(r => !r[0]).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
async function waitFor(fn, ms) {
  const until = Date.now() + ms;
  while (Date.now() < until) { if (fn()) return; await sleep(80); }
  throw new Error(`timed out waiting for condition`);
}

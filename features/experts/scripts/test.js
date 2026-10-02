/* End-to-end API test. Boots a server on a scratch data dir, drives the full
   founder journey, asserts the money maths, then tears everything down.

     npm test */

import { spawn } from 'node:child_process';
import { mkdtemp, rm, cp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 3999;
const BASE = `http://127.0.0.1:${PORT}`;

const results = [];
const check = (name, pass, extra = '') => results.push([pass, name, extra]);
const eq = (name, actual, expected) =>
  check(name, JSON.stringify(actual) === JSON.stringify(expected),
        `got ${JSON.stringify(actual)}, want ${JSON.stringify(expected)}`);

async function call(method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.text().then(t => { try { return JSON.parse(t); } catch { return t; } });
  return { status: res.status, data };
}

const dataDir = await mkdtemp(join(tmpdir(), 'vwp-test-'));
const server = spawn(process.execPath, [join(ROOT, 'server/index.js')], {
  env: { ...process.env, PORT: String(PORT), LOG: 'off', DATA_DIR_OVERRIDE: dataDir },
  cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe']
});
server.stderr.on('data', d => process.stderr.write(`[server] ${d}`));

const cleanup = async () => {
  server.kill('SIGTERM');
  await rm(dataDir, { recursive: true, force: true }).catch(() => {});
};

try {
  await waitForServer();

  /* ── health ─────────────────────────────────────────── */
  const health = await call('GET', '/api/health');
  check('health responds', health.status === 200);
  check('python pipeline reachable', health.data.pipeline?.ok === true,
        JSON.stringify(health.data.pipeline));

  /* ── clean slate ────────────────────────────────────── */
  const before = await call('GET', '/api/state');
  for (const m of before.data.mentors) await call('DELETE', `/api/mentors/${m.id}`);

  /* ── mentor validation ──────────────────────────────── */
  const bad = await call('POST', '/api/mentors', { name: 'No Band' });
  check('rejects invalid mentor', bad.status === 400, `status ${bad.status}`);

  const days = [];
  const base = new Date(); base.setUTCHours(0, 0, 0, 0);
  for (let i = 1; i <= 7; i++) {
    const d = new Date(base); d.setUTCDate(d.getUTCDate() + i);
    days.push(d.toISOString().slice(0, 10));
  }
  const avail = Object.fromEntries(days.map((d, i) => [d, [4 + (i % 3), 10]]));

  const created = await call('POST', '/api/mentors', {
    id: 'test-1', name: 'Test Mentor', occupation: 'ex-VP Growth', company: 'TestCo',
    band: '10–14 yrs', years: 12, revenue: '$1M – $10M', revenueVerified: true,
    idVerified: true, linkedinVerified: true, companyVerified: true, references: 3,
    rating: 4.8, reviews: 20, sessions: 90, analysis: 4.7, completion: 98,
    cancels12mo: 1, replyHrs: 3, onTime: 97, tz: 'IST (UTC+5:30)', tzOff: 5.5,
    langs: ['English'], geos: ['India'], domains: ['B2B SaaS'], stages: ['MVP live'],
    expertise: ['Pricing & packaging', 'Go-to-market strategy'],
    /* Where this mentor's sessions happen. A mentor with no Meet link is a
       real state the product handles — it is checked separately below, on a
       mentor who has not set one. */
    meetLink: 'https://meet.google.com/abc-defg-hij',
    bio: 'Test', wins: [], career: [], quotes: [], avail
  });
  check('creates mentor', created.status === 201);
  eq('tier resolved server-side', created.data.tier?.tier, 'Expert');
  eq('tier price', created.data.tier?.credits, 6);

  const dupe = await call('POST', '/api/mentors', { ...created.data, id: 'test-1' });
  check('rejects duplicate id', dupe.status === 409, `status ${dupe.status}`);

  /* ── intelligence pipeline ──────────────────────────── */
  const match = await call('POST', '/api/match', {
    brief: { idea: 'A B2B SaaS invoicing tool for Indian SMBs. MVP is live with 40 paying '
                 + 'customers and ₹7,20,000 MRR. Stuck on pricing — per seat or per invoice?' },
    window: [9, 22]
  });
  check('match responds', match.status === 201, `status ${match.status}`);
  eq('infers domain', match.data.brief?.domain, 'B2B SaaS');
  eq('infers geo', match.data.brief?.geo, 'India');
  check('infers pricing topic', match.data.brief?.challenges?.includes('Pricing & packaging'),
        JSON.stringify(match.data.brief?.challenges));
  check('scores brief quality', match.data.analysis?.briefQuality > 0);
  check('extracts traction', !!match.data.analysis?.traction?.amounts);
  check('ranks the mentor', match.data.ranked?.[0]?.mentorId === 'test-1');
  check('attaches mentor record', !!match.data.ranked?.[0]?.mentor?.name);
  const fit = match.data.ranked?.[0]?.total;
  check('fit score in range', fit >= 0 && fit <= 100, String(fit));

  const noIdea = await call('POST', '/api/match', { brief: { idea: '' } });
  check('rejects empty brief', noIdea.status === 400);

  /* ── booking + escrow ───────────────────────────────── */
  const w0 = (await call('GET', '/api/wallet')).data;
  const slot = { date: days[0], utcHour: avail[days[0]][0] };

  const tooMany = await call('POST', '/api/bookings', {
    mentorId: 'test-1', goal: 'x', options: [slot, slot, slot, slot] });
  check('caps time options at 3', tooMany.status === 400);

  const booked = await call('POST', '/api/bookings', {
    mentorId: 'test-1', topic: 'Pricing & packaging',
    goal: 'Decide per-seat vs per-invoice before the next release.',
    options: [slot] });
  check('creates booking', booked.status === 201, JSON.stringify(booked.data).slice(0, 120));
  eq('booking starts pending', booked.data.status, 'pending');
  /* Two links, and they are different things. `meetUrl` is the MENTOR'S OWN
     Google Meet room — not one this product invented, which is what the old
     version of this check asserted and what made the link dead on arrival.
     `roomUrl` is the workspace, which exists whether or not there is video. */
  check('hands over the mentor\'s own Meet room',
        booked.data.meetUrl === 'https://meet.google.com/abc-defg-hij',
        booked.data.meetUrl);
  check('opens a workspace room too',
        /^\/meeting\?id=mt-x-[a-z]{3}-[a-z]{4}-[a-z]{3}&role=founder$/.test(booked.data.roomUrl ?? ''),
        booked.data.roomUrl);
  check('no calendar link while pending', booked.data.calendarUrl === null);

  const w1 = (await call('GET', '/api/wallet')).data;
  eq('escrow debits balance', w1.balance, w0.balance - 6);
  eq('escrow holds credits', w1.held, w0.held + 6);

  const threads = (await call('GET', '/api/threads')).data;
  check('booking opens a conversation', threads.some(t => t.mentorId === 'test-1'));
  check('thread seeded with the brief',
        threads[0]?.msgs?.some(m => m.who === 'me' && m.t.includes('per-seat')));

  /* ── confirm ────────────────────────────────────────── */
  const confirmed = await call('POST', `/api/bookings/${booked.data.id}/confirm`);
  eq('confirm sets status', confirmed.data.status, 'confirmed');
  check('calendar link appears on confirm',
        (confirmed.data.calendarUrl ?? '').includes('calendar.google.com'));
  check('calendar carries the Meet room',
        decodeURIComponent(confirmed.data.calendarUrl ?? '').includes(confirmed.data.meetUrl));
  check('calendar carries the workspace too',
        decodeURIComponent(confirmed.data.calendarUrl ?? '').includes(confirmed.data.roomUrl));

  const t2 = (await call('GET', '/api/threads')).data.find(t => t.mentorId === 'test-1');
  check('confirmation notifies the thread', t2.unread === 1, `unread ${t2.unread}`);
  check('meet link posted to thread', t2.msgs.some(m => m.t.includes('meet.google.com')));

  const reconfirm = await call('POST', `/api/bookings/${booked.data.id}/confirm`);
  check('cannot confirm twice', reconfirm.status === 409, `status ${reconfirm.status}`);

  /* ── a mentor who has not set a Meet link ───────────────
     The state this design has to be honest about. The link belongs to the
     mentor, so the product cannot invent one — and the failure it must never
     have is a Join button opening a Google error page in front of a founder at
     the start of a session. `meetUrl` is null on purpose, and every UI reads
     null as "say so". The workspace opens either way. */
  const noLink = await call('POST', '/api/mentors', {
    ...created.data, id: 'test-nolink', name: 'No Link Mentor', meetLink: '' });
  check('creates a mentor with no Meet link', noLink.status === 201, `status ${noLink.status}`);

  const nlBooked = await call('POST', '/api/bookings', {
    mentorId: 'test-nolink', goal: 'Can we still book?', options: [{ date: days[1], utcHour: avail[days[1]][0] }] });
  check('a mentor with no Meet link can still be booked', nlBooked.status === 201,
        `status ${nlBooked.status}`);
  check('and the booking reports no video link rather than inventing one',
        nlBooked.data.meetUrl === null, JSON.stringify(nlBooked.data.meetUrl));
  check('while the workspace room is there regardless',
        (nlBooked.data.roomUrl ?? '').startsWith('/meeting?id=mt-x-'), nlBooked.data.roomUrl);

  const nlConf = await call('POST', `/api/bookings/${nlBooked.data.id}/confirm`);
  eq('confirming without a Meet link still works', nlConf.data.status, 'confirmed');
  check('and the calendar invitation falls back to the workspace',
        decodeURIComponent(nlConf.data.calendarUrl ?? '').includes(nlConf.data.roomUrl),
        nlConf.data.calendarUrl);
  const nlThread = (await call('GET', '/api/threads')).data.find(t => t.mentorId === 'test-nolink');
  check('and the founder is told why there is no Join button',
        nlThread?.msgs?.some(m => m.t.includes('has not added their Google Meet link')),
        JSON.stringify(nlThread?.msgs?.map(m => m.t).slice(-1)));

  /* ── messaging ──────────────────────────────────────── */
  const sent = await call('POST', '/api/threads/test-1/messages', { text: 'Sharing our pricing sheet.' });
  check('sends a message', sent.status === 201);
  await call('POST', '/api/threads/test-1/read');
  const t3 = (await call('GET', '/api/threads')).data.find(t => t.mentorId === 'test-1');
  eq('read clears unread', t3.unread, 0);
  check('message stored', t3.msgs.some(m => m.t.includes('pricing sheet')));
  const emptyMsg = await call('POST', '/api/threads/test-1/messages', { text: '  ' });
  check('rejects empty message', emptyMsg.status === 400);

  /* ── complete + rate ────────────────────────────────── */
  const earlyRate = await call('POST', `/api/bookings/${booked.data.id}/rate`,
    { overall: 5, analysis: 5 });
  check('cannot rate before completion', earlyRate.status === 409);

  const done = await call('POST', `/api/bookings/${booked.data.id}/complete`);
  eq('completes booking', done.data.status, 'done');

  const w2 = (await call('GET', '/api/wallet')).data;
  eq('escrow released on completion', w2.held, w0.held);
  eq('balance unchanged by completion', w2.balance, w0.balance - 6);
  check('meeting hits the ledger', w2.ledger.some(l => l.kind === 'meeting' && l.amt === -6));

  const rated = await call('POST', `/api/bookings/${booked.data.id}/rate`,
    { overall: 5, analysis: 4 });
  check('accepts rating', rated.status === 201);
  const badRate = await call('POST', `/api/bookings/${booked.data.id}/rate`, { overall: 9, analysis: 1 });
  check('rejects out-of-range rating', badRate.status === 400);

  const dupeRate = await call('POST', `/api/bookings/${booked.data.id}/rate`,
    { overall: 1, analysis: 1 });
  check('cannot rate twice', dupeRate.status === 409, `status ${dupeRate.status}`);

  const m2 = (await call('GET', '/api/mentors/test-1')).data;
  const round1 = n => Math.round(n * 10) / 10;
  eq('review count incremented', m2.reviews, 21);
  eq('public rating is the running mean', m2.rating, round1((4.8 * 20 + 5) / 21));
  eq('analysis score is the running mean', m2.analysis, round1((4.7 * 20 + 4) / 21));
  eq('session count incremented', m2.sessions, 91);

  /* ── cancel refunds ─────────────────────────────────── */
  const second = await call('POST', '/api/bookings', {
    mentorId: 'test-1', goal: 'Second meeting', options: [slot] });
  const w3 = (await call('GET', '/api/wallet')).data;
  await call('POST', `/api/bookings/${second.data.id}/cancel`);
  const w4 = (await call('GET', '/api/wallet')).data;
  eq('cancel refunds the balance', w4.balance, w3.balance + 6);
  eq('cancel clears the hold', w4.held, w3.held - 6);

  /* ── pitch lock ─────────────────────────────────────── */
  const locked = await call('POST', '/api/pitches', {
    name: 'X', line1: 'a', line2: 'b', file: { name: 'r.pdf' } });
  check('pitch locked below 100 credits', locked.status === 409, `status ${locked.status}`);

  await call('POST', '/api/wallet/purchase', { packId: 'p3' });
  const w5 = (await call('GET', '/api/wallet')).data;
  check('100-pack unlocks the pitch', w5.unlocked === true);

  const pitched = await call('POST', '/api/pitches', {
    name: 'Loomly Ops', phone: '9876543210', line1: 'Invoicing for Indian SMBs.',
    line2: '40 paying customers, ₹7.2L MRR.', file: { name: 'report.pdf', size: '1.2 MB' } });
  check('registers pitch once unlocked', pitched.status === 201);

  const longLine = await call('POST', '/api/pitches', {
    name: 'X', line1: 'a'.repeat(200), line2: 'b', file: { name: 'r.pdf' } });
  check('enforces the 95-char line limit', longLine.status === 400);

  const badPack = await call('POST', '/api/wallet/purchase', { packId: 'nope' });
  check('rejects unknown pack', badPack.status === 400);

  /* ── static + routing ───────────────────────────────── */
  const page = await fetch(`${BASE}/`);
  check('serves the app shell', page.status === 200 &&
        (await page.text()).includes('ValwithProof'));
  const css = await fetch(`${BASE}/css/app.css`);
  check('serves css with correct type',
        css.headers.get('content-type')?.startsWith('text/css'));
  const esc = await fetch(`${BASE}/../package.json`);
  check('blocks path traversal', esc.status === 404, `status ${esc.status}`);
  const deep = await fetch(`${BASE}/messages/test-1`);
  check('deep link falls back to the shell', deep.status === 200);
  const ghost = await call('GET', '/api/nope');
  check('unknown api route 404s', ghost.status === 404);
} catch (err) {
  check('test run completed', false, err.stack?.split('\n')[0] ?? String(err));
} finally {
  await cleanup();
}

const width = results.reduce((n, r) => Math.max(n, r[1].length), 0);
for (const [pass, name, extra] of results) {
  console.log(`${pass ? '✅' : '❌'} ${name.padEnd(width)} ${!pass && extra ? `→ ${extra}` : ''}`);
}
const failed = results.filter(r => !r[0]).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    try { await fetch(`${BASE}/api/health`); return; } catch {}
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error('server did not start');
}

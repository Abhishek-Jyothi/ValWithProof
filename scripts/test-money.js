/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — the payment, access and messaging acceptance suite.

     node scripts/test-money.js

   Run against a REAL gateway over REAL HTTP. Nothing here reaches into a
   module and calls a function: a test that imports a module and calls its
   export proves the function works, not that the route does. These sign in
   over the wire, pay over the wire, and read the answer the browser would
   have got.

   The first block of cases now asserts an ABSENCE. Product Credits were
   removed, and "removed" is a claim worth checking on every run: a wallet
   route that quietly came back, a download that started charging again, or a
   welcome grant reappearing in a registration response would all be
   regressions that no other test would catch. The rest of the suite covers
   the one thing that does cost money — a session with a mentor who charges —
   plus the inbox, password resets, and the rule that a meeting's join link
   dies with the meeting.

   Stand-in feature processes are started on the Reports, Prototypes and
   Experts ports, because several of these cases are about what the gateway
   does around a feature rather than what the feature does.

   Everything runs against a scratch data directory that is created and
   removed here, so the suite never touches data/.
   ───────────────────────────────────────────────────────────────────────── */

import { MENTOR_NDA } from '../gateway/policies.js';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const PORT = 8199;
const REPORTS_PORT = 8198;
const PROTO_PORT = 8197;
const BASE = `http://127.0.0.1:${PORT}`;

const DATA = mkdtempSync(join(tmpdir(), 'vwp-money-'));

/* Named once and handed to both the gateway's environment and the client
   that signs in with them, so the two cannot drift apart. */
const ADMIN_USER = 'testadmin';
const ADMIN_PASSWORD = 'test-admin-pw-9137';

/* ── two mentors, so per-expert pricing is actually exercised ───────────── */
writeFileSync(join(DATA, 'mentors.json'), JSON.stringify([
  { id: 'mentor_a', name: 'Expert A', status: 'active', band: '10–14 yrs',
    priceMode: 'paid', sessionPriceInr: 1000, sessionMins: 30,
    meetLink: 'https://meet.google.com/aaa-aaaa-aaa' },
  { id: 'mentor_b', name: 'Expert B', status: 'active', band: '15+ yrs',
    priceMode: 'paid', sessionPriceInr: 1500, sessionMins: 30,
    meetLink: 'https://meet.google.com/bbb-bbbb-bbb' },
  { id: 'mentor_free', name: 'Expert Free', status: 'active', band: '3–5 yrs',
    priceMode: 'free', sessionPriceInr: 0, sessionMins: 30,
    meetLink: 'https://meet.google.com/fff-ffff-fff' },
  /* Deliberately has NO Meet link. The product must refuse to start an
     instant session with them rather than reaching for a room of its own,
     and it must refuse before any money moves. Its own mentor so that
     earlier cases cannot leave a live meeting lying around and turn the
     refusal into a replay. */
  { id: 'mentor_host', name: 'Expert Host', status: 'active', band: '6–9 yrs',
    priceMode: 'free', sessionPriceInr: 0, sessionMins: 30, meetLink: '' },
], null, 2));

/* The seeded mentors have no sign-in, so they cannot sign the Mentor
   Confidentiality Agreement through the console the way a real mentor does.
   Their signatures are seeded instead — the store the gateway reads at boot
   (gateway/security.js). Without one, a founder cannot ring them at all. */
writeFileSync(join(DATA, 'security_nda.json'), JSON.stringify({
  signatures: ['mentor_a', 'mentor_b', 'mentor_free', 'mentor_host'].map((mentorId, i) => ({
    id: `nda_seed_${i}`, mentorId, mentorName: mentorId, founderId: '', scope: 'platform',
    version: MENTOR_NDA.version, at: Date.now(), method: 'seed', ip: '', userAgent: '',
  })),
}, null, 2));

/* No Google credentials in this suite — it is the money suite, and standing up
   a fake Google here would be testing the wrong thing twice (scripts/test-meet.js
   does that properly). So these mentors carry their own Meet links, which is the
   other legitimate source of a room and the one this deploy shape uses. It also
   keeps an honest constraint in view: the product will not take money for an
   instant session it has no way to hold. */

/* ── results ─────────────────────────────────────────────────────────────── */
let passed = 0, failed = 0;
const results = [];

function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  if (ok) { passed++; console.log(`  \x1b[32m✓\x1b[0m ${name}${detail ? `  \x1b[2m${detail}\x1b[0m` : ''}`); }
  else { failed++; console.log(`  \x1b[31m✗\x1b[0m ${name}  \x1b[31m${detail}\x1b[0m`); }
}
const section = (n) => console.log(`\n\x1b[1m${n}\x1b[0m`);

/* ── a cookie jar, because fetch has none ────────────────────────────────── */
class Client {
  constructor() { this.cookie = ''; }
  async go(path, { method = 'GET', body = null, headers = {} } = {}) {
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(this.cookie ? { cookie: this.cookie } : {}),
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
      redirect: 'manual',
    });
    const set = res.headers.get('set-cookie');
    if (set) this.cookie = set.split(';')[0];
    let json = null;
    try { json = await res.json(); } catch { /* not every answer is JSON */ }
    return { status: res.status, body: json, headers: res.headers };
  }
}

/* ── stand-in features ───────────────────────────────────────────────────── */

/* Reports: generates and serves a PDF, like the real one. The id is hex
   because that is what the real engine mints. Both are free now — the meter
   that used to stand in front of the download is gone. */
const REPORT_ID = 'abc123def456';
const reportsStub = createServer((req, res) => {
  if (req.url.startsWith('/api/validate')) {
    let raw = ''; req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ report_id: REPORT_ID, ok: true, received: raw.length,
                               pdf_url: `/api/report/${REPORT_ID}.pdf` }));
    });
    return;
  }
  if (/^\/api\/report\/[0-9a-f]+\.pdf/.test(req.url)) {
    res.writeHead(200, { 'content-type': 'application/pdf' });
    res.end('%PDF-1.4 stub');
    return;
  }
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end('{"status":"ready"}');
});

/* Prototypes. Two build ids, because two different things need proving:
   one download that works, and one that fails on purpose so the gateway's
   behaviour around a broken feature is observable. */
const BUILD_ID = 'build-xyz-01';
const PROTO_OK = 'build-good-01';
const PROTO_FAIL = 'build-boom-01';
const protoStub = createServer((req, res) => {
  if (/\/download\/(html|zip)$/.test(req.url)) {
    if (req.url.includes(PROTO_FAIL)) {
      res.writeHead(500, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'exporter exploded on purpose' }));
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end('<!doctype html><title>prototype</title>');
    return;
  }
  if (req.url.startsWith('/api/prototype')) {
    req.on('data', () => {});
    req.on('end', () => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ previewId: BUILD_ID, ok: true }));
    });
    return;
  }
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end('[]');
});

/* Experts: just enough of it to prove the room materializes from a booking.
   The meet code is the one meet.js would have minted, and the link the app
   hands out is /meeting?id=mt-x-<code>. */
const MEET_CODE = 'abc-defg-hij';
const EXPERTS_PORT = 8196;
/* One shared list, exactly like the real feature: it has no idea who booked
   what, which is the whole reason the gateway has to keep that fact. `bk1`
   predates ownership and therefore stands in for a legacy row. */
const expertsBookings = [{
  id: 'bk1', mentorId: 'mentor_a', meet: MEET_CODE, status: 'confirmed',
  topic: 'Go-to-market', goal: 'How do I price this?', date: '2026-09-01', utcHour: 9,
  _mentor: { id: 'mentor_a', name: 'Expert A', sessionMins: 30, priceMode: 'paid', sessionPriceInr: 1000 },
}];

const expertsStub = createServer((req, res) => {
  const act = /^\/api\/bookings\/([^/]+)\/(confirm|cancel|complete)$/.exec(req.url ?? '');
  if (req.method === 'POST' && act) {
    const b = expertsBookings.find((x) => x.id === act[1]);
    if (b) b.status = act[2] === 'confirm' ? 'confirmed' : act[2] === 'cancel' ? 'cancelled' : 'done';
    res.writeHead(b ? 200 : 404, { 'content-type': 'application/json' });
    res.end(JSON.stringify(b ?? { error: 'no such booking' }));
    return;
  }
  if (req.method === 'POST' && req.url.startsWith('/api/bookings')) return expertsPost(req, res);
  res.writeHead(200, { 'content-type': 'application/json' });
  if (req.url.startsWith('/api/bookings')) {
    res.end(JSON.stringify(expertsBookings));
    return;
  }
  if (req.url.startsWith('/api/account')) {
    res.end(JSON.stringify({ name: 'Shared Account', company: 'Testco', email: 'shared@test.dev' }));
    return;
  }
  res.end('{"ok":true}');
});
/* A booking POST has to answer with a created record, so the gateway has an
   id to claim ownership of. */
let bookingSeq = 0;
const expertsPost = (req, res) => {
  req.on('data', () => {});
  req.on('end', () => {
    bookingSeq += 1;
    const created = { id: `bk-new-${bookingSeq}`, mentorId: 'mentor_a', status: 'pending', meet: `new-book-${bookingSeq}` };
    expertsBookings.push(created);   // the shared file everybody reads
    res.writeHead(201, { 'content-type': 'application/json' });
    res.end(JSON.stringify(created));
  });
};

/* ── boot ────────────────────────────────────────────────────────────────── */

const gateway = spawn(process.execPath, ['gateway/server.js'], {
  cwd: ROOT,
  env: {
    ...process.env,
    GATEWAY_PORT: String(PORT),
    HOST: '127.0.0.1',
    VWP_DATA_DIR: DATA,
    VWP_SERVICES: 'none',              // no real features; the stubs stand in
    VWP_ADMIN_USER: ADMIN_USER,
    VWP_ADMIN_PASSWORD: ADMIN_PASSWORD,
    /* Explicitly empty rather than absent. gateway/config.js only fills a
       variable from .env when it is UNDEFINED, so setting these to '' is what
       stops a developer's real .env — with its own administrators, its own
       prices, its own storage driver — from reaching into the suite and
       changing what is being tested. A test that passes or fails depending on
       an untracked file is not a test. */
    VWP_ADMIN_ACCOUNTS: '',
    VWP_STORE: 'json',
    REPORTS_API_PORT: String(REPORTS_PORT),
    PROTOTYPES_PORT: String(PROTO_PORT),
    EXPERTS_PORT: String(EXPERTS_PORT),
    VWP_INITIAL_PRODUCT_CREDITS: '100',
    VWP_COST_BASIC_REPORT: '10',
    VWP_COST_BASIC_PROTOTYPE: '30',
    VWP_EXPERT_PLATFORM_FEE_PCT: '20',
    /* No Razorpay keys: simulated mode, which is what makes the whole
       lifecycle runnable in a test at all. */
    RAZORPAY_KEY_ID: '',
    RAZORPAY_KEY_SECRET: '',
    RAZORPAY_WEBHOOK_SECRET: '',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let gatewayLog = '';
gateway.stdout.on('data', (d) => { gatewayLog += d; });
gateway.stderr.on('data', (d) => { gatewayLog += d; });

async function waitForPort(url, ms = 15000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try { await fetch(url, { signal: AbortSignal.timeout(800) }); return true; } catch { /* keep waiting */ }
    await new Promise((r) => setTimeout(r, 120));
  }
  return false;
}

function cleanup() {
  try { gateway.kill(); } catch {}
  try { reportsStub.close(); } catch {}
  try { protoStub.close(); } catch {}
  try { expertsStub.close(); } catch {}
  try { rmSync(DATA, { recursive: true, force: true }); } catch {}
}

/* ══════════════════════════════════════════════════════════════════════════ */

async function run() {
  reportsStub.listen(REPORTS_PORT, '127.0.0.1');
  protoStub.listen(PROTO_PORT, '127.0.0.1');
  expertsStub.listen(EXPERTS_PORT, '127.0.0.1');

  if (!await waitForPort(`${BASE}/healthz`)) {
    console.log('\nThe gateway did not come up. Its output:\n');
    console.log(gatewayLog);
    cleanup();
    process.exit(1);
  }

  const founder = new Client();
  const other = new Client();
  const admin = new Client();
  /* A mentor who can be rung: approved by an administrator and signed up to
     the Mentor Confidentiality Agreement (gateway/security.js). */
  const approveAndSign = async (client, id) => {
    await admin.go(`/api/mentors/${id}`, { method: 'PATCH', body: { status: 'active' } });
    await client.go('/api/security/nda/sign', { method: 'POST', body: {} });
  };

  /* Signed in up front rather than at first use: several cases below read
     the admin-only price list to prove something is absent from it, and a
     401 would pass a "does not contain the word credit" check for entirely
     the wrong reason. */
  {
    const who = await admin.go('/api/auth/admin/login', {
      method: 'POST', body: { user: ADMIN_USER, password: ADMIN_PASSWORD },
    });

    if (who.status !== 200) {
      console.log(`\n  The administrator could not sign in (status ${who.status}). `
        + 'Every admin-gated check below would fail for that reason rather than its own.\n');
    }
  }

  /* ═══════════════════════════════════════════════════════════ TEST 1 ══ */
  section('TEST 1 — a new user registers');
  {
    const reg = await founder.go('/api/auth/founder/register', {
      method: 'POST',
      body: { name: 'Test Founder', email: 'founder@test.dev', password: 'a-good-password' },
    });
    check('registration succeeds', reg.status === 201, `status ${reg.status}`);
    check('no wallet is returned', reg.body?.wallet === undefined,
      `wallet ${JSON.stringify(reg.body?.wallet)}`);
    check('no welcome grant is returned', reg.body?.welcome === undefined,
      `welcome ${JSON.stringify(reg.body?.welcome)}`);
    check('the founder record comes back', Boolean(reg.body?.founder?.founderId));
    check('nothing in the response mentions credits',
      !JSON.stringify(reg.body).toLowerCase().includes('credit'));

    const b = await founder.go('/api/expert/bookings');
    check('NO free expert session is granted', (b.body?.bookings ?? []).length === 0,
      `${(b.body?.bookings ?? []).length} bookings`);

    /* ── the terms ───────────────────────────────────────────────────────
       Creating a payment order needs the Founder Terms & Conditions on file,
       enforced by the gateway rather than by the payment sheet's checkbox.
       Everything after this section is a founder who has read them; the gate
       itself is covered by scripts/test-booking-flow.js. */
    const doc = await founder.go('/api/terms?role=founder');
    /* Clauses and a version, not a clause COUNT. The document is edited when
       the policy changes — it grew from four clauses to seven the day the
       refund wording was made to match this file's own outcomes table — and a
       test that fails on that is testing the length of a list rather than
       whether the terms are served. */
    check('the founder terms are served',
      doc.status === 200
      && (doc.body?.terms?.clauses ?? []).length > 0
      && Boolean(doc.body?.terms?.version),
      `status ${doc.status}, ${(doc.body?.terms?.clauses ?? []).length} clauses`);
    const agreed = await founder.go('/api/terms/accept', {
      method: 'POST', body: { version: doc.body?.terms?.version },
    });
    check('the founder accepts them', agreed.status === 200, `status ${agreed.status}`);
  }

  /* ═══════════════════════════════════════════════════════════ TEST 2 ══ */
  section('TEST 2 — generating and downloading are both free');
  {
    const gen = await founder.go('/f/reports-api/api/validate', {
      method: 'POST', body: { idea: 'a test idea for the suite', top_k: 50 },
    });
    check('the report is generated', gen.status === 200, `status ${gen.status}`);

    /* The download used to be the paid moment — 10 Product Credits, charged
       by the meter on the way past. There is no meter on this route any
       more, so this is now checking that the PDF comes straight through with
       no 402 in front of it. */
    const dl = await founder.go(`/api/report/${REPORT_ID}.pdf`);
    check('the PDF downloads', dl.status === 200, `status ${dl.status}`);
    check('it really is a PDF', String(dl.headers.get('content-type')).includes('pdf'),
      dl.headers.get('content-type') ?? 'no content-type');

    /* Repeatedly, and from an account that has never paid for anything. */
    const again = await founder.go(`/api/report/${REPORT_ID}.pdf`);
    const third = await founder.go(`/api/report/${'0'.repeat(5)}f1aa.pdf`);
    check('re-downloading is free', again.status === 200, `status ${again.status}`);
    check('a DIFFERENT report is free too', third.status === 200, `status ${third.status}`);

    const proto = await founder.go(`/f/prototypes/api/prototype/${PROTO_OK}/download/html`);
    check('a prototype export downloads', proto.status === 200, `status ${proto.status}`);
  }

  /* ═══════════════════════════════════════════════════════════ TEST 3 ══ */
  section('TEST 3 — the credit system is gone, not disabled');
  {
    /* Every route the wallet used to answer on. A 404 is the right answer:
       the handler was deleted, not left in place returning zero. */
    for (const route of [
      '/api/credits/wallet', '/api/credits/history', '/api/credits/packages',
      '/api/credits/verify', '/api/credits/welcome-amount', '/api/admin/credits/adjust',
    ]) {
      const r = await founder.go(route);
      check(`${route} is gone`, r.status === 404, `status ${r.status}`);
    }
    const buy = await founder.go('/api/credits/purchase', { method: 'POST', body: { packageId: 'starter' } });
    check('/api/credits/purchase is gone', buy.status === 404, `status ${buy.status}`);

    /* And the price list itself. A credit cost surviving in the admin
       overlay would be a price nobody can see but something might read. */
    const pricing = await admin.go('/api/admin/pricing');
    const asText = JSON.stringify(pricing.body ?? {}).toLowerCase();
    check('the price list has no credit fields', !asText.includes('credit'), asText.slice(0, 120));
    check('the price list still has the platform fee',
      Number(pricing.body?.pricing?.expertPlatformFeePct) === 20,
      `${pricing.body?.pricing?.expertPlatformFeePct}`);

    /* The shell no longer ships the credits bundle. */
    const js = await founder.go('/assets/credits.js');
    check('assets/credits.js is gone', js.status === 404, `status ${js.status}`);
  }

  /* ═══════════════════════════════════════════════════════════ TEST 4 ══ */
  section('TEST 4 — a feature that fails costs nothing, because nothing costs');
  {
    /* This used to be the refund case: charge, forward, the feature 500s,
       refund. With no charge there is nothing to refund and nothing to get
       wrong — the failure is passed through and that is the whole story. */
    const bad = await founder.go(`/f/prototypes/api/prototype/${PROTO_FAIL}/download/zip`);
    check('the feature failure is passed through', bad.status >= 500, `status ${bad.status}`);
    check('no payment route was consulted',
      (await founder.go('/api/credits/wallet')).status === 404);
  }

  /* ═══════════════════════════════════════════════════════════ TEST 5 ══ */
  section('TEST 5 — APIs are free');
  {
    /* The APIs process is not running in this suite, so the proxy answers
       502 — which is the point: whatever comes back, no gate stood in front
       of it. There is no metered table left for this route to be absent
       from, which is a stronger guarantee than being absent from one. */
    const a = await founder.go('/f/apis-api/api/recommend', { method: 'POST', body: { idea: 'anything at all' } });
    const b = await founder.go('/f/apis-api/health');
    check('nothing answers 402', a.status !== 402 && b.status !== 402, `${a.status} / ${b.status}`);
    check('nothing answers 401 either', a.status !== 401 && b.status !== 401, `${a.status} / ${b.status}`);
  }

  /* ═══════════════════════════════════════════════════════════ TEST 6 ══ */
  section('TEST 6 — a ₹1,000 expert');
  {
    const q = (await founder.go('/api/expert/quote?mentorId=mentor_a')).body.quote;
    check('expert fee is ₹1,000', q.expertBasePaise === 100000, `${q.display.expertFee}`);
    check('platform fee is ₹200', q.platformFeePaise === 20000, `${q.display.platformFee}`);
    check('founder pays ₹1,000 — the price the mentor listed', q.founderTotalPaise === 100000, `${q.display.total}`);
    check('mentor payout is ₹800 — 80% of it', q.mentorPayoutPaise === 80000, `${q.display.payout}`);
    check('the fee percentage is stated', q.platformFeePct === 20, `${q.platformFeePct}%`);
    check('the quote never mentions credits',
      !JSON.stringify(q).toLowerCase().includes('credit'),
      JSON.stringify(q.display));
    /* The inclusive split, which is the arrangement the product sells: the
       founder pays the listed price and the platform's cut comes out of it.
       `feeModel: 'additive'` is still supported and is the other half of this
       assertion — see the config header. */
    check('the fee comes OUT of the price, not on top of it',
      q.feeModel === 'inclusive'
      && q.founderTotalPaise === q.expertBasePaise
      && q.mentorPayoutPaise + q.platformFeePaise === q.founderTotalPaise,
      `payout ${q.mentorPayoutPaise} + fee ${q.platformFeePaise} = total ${q.founderTotalPaise}`);
    check('the two halves add up to exactly the whole',
      q.mentorPayoutPaise + q.platformFeePaise === q.founderTotalPaise,
      `${q.mentorPayoutPaise} + ${q.platformFeePaise} vs ${q.founderTotalPaise}`);
  }

  /* ═══════════════════════════════════════════════════════════ TEST 7 ══ */
  section('TEST 7 — a paid session must actually be paid for');
  {
    const booked = await founder.go('/api/expert/book', { method: 'POST', body: { mentorId: 'mentor_a' } });
    check('a paid booking is created unpaid', booked.body?.booking?.paymentStatus === 'payment_pending',
      `status ${booked.body?.booking?.paymentStatus}`);
    check('the booking response mentions no credits',
      !JSON.stringify(booked.body ?? {}).toLowerCase().includes('credit'));

    /* And the gate on the Experts feature itself. */
    const gated = await founder.go('/f/experts/api/bookings', {
      method: 'POST', body: { mentorId: 'mentor_a', goal: 'test', options: [{ date: '2026-09-01', utcHour: 9 }] },
    });
    check('an unpaid expert booking is refused with 402', gated.status === 402, `status ${gated.status}`);
    check('the refusal states the price', String(gated.body?.detail ?? '').includes('₹'),
      gated.body?.detail ?? '');
    check('the refusal does not mention credits',
      !String(gated.body?.detail ?? '').toLowerCase().includes('credit'),
      gated.body?.detail ?? '');

    /* A mentor who charges nothing is not gated at all. */
    const free = await founder.go('/f/experts/api/bookings', {
      method: 'POST', body: { mentorId: 'mentor_free', goal: 'test', options: [{ date: '2026-09-01', utcHour: 9 }] },
    });
    check('a free mentor is not gated', free.status !== 402, `status ${free.status}`);
  }

  /* ═══════════════════════════════════════════════════════════ TEST 8 ══ */
  section('TEST 8 — a ₹1,500 expert');
  {
    const q = (await founder.go('/api/expert/quote?mentorId=mentor_b')).body.quote;
    check('expert fee is ₹1,500', q.expertBasePaise === 150000, `${q.display.expertFee}`);
    check('platform fee is ₹300', q.platformFeePaise === 30000, `${q.display.platformFee}`);
    check('founder pays ₹1,500', q.founderTotalPaise === 150000, `${q.display.total}`);
    check('mentor payout is ₹1,200', q.mentorPayoutPaise === 120000, `${q.display.payout}`);

    const free = (await founder.go('/api/expert/quote?mentorId=mentor_free')).body.quote;
    check('a free mentor stays free', free.founderTotalPaise === 0 && free.isPaid === false,
      `${free.display.total}`);
  }

  /* ═══════════════════════════════════════════════════════════ TEST 9 ══ */
  section('TEST 9 — a duplicate payment callback');
  {
    const booked = await founder.go('/api/expert/book', {
      method: 'POST', body: { mentorId: 'mentor_b', idempotencyKey: 'dup-test-key' },
    });
    const bookingId = booked.body.booking.id;
    const orderId = booked.body.payment.orderId;

    /* The same booking request twice — one booking, not two. */
    const again = await founder.go('/api/expert/book', {
      method: 'POST', body: { mentorId: 'mentor_b', idempotencyKey: 'dup-test-key' },
    });
    check('a replayed booking returns the same booking', again.body?.booking?.id === bookingId,
      `${bookingId} vs ${again.body?.booking?.id}`);

    const first = await founder.go('/api/payments/confirm', { method: 'POST', body: { orderId, paymentId: 'pay_test_1' } });
    const second = await founder.go('/api/payments/confirm', { method: 'POST', body: { orderId, paymentId: 'pay_test_1' } });
    check('the first callback settles the payment', first.status === 200 && first.body?.ok === true,
      JSON.stringify(first.body).slice(0, 90));
    check('the second callback is a no-op', second.body?.duplicate === true, JSON.stringify(second.body).slice(0, 90));

    const all = (await founder.go('/api/expert/bookings')).body.bookings.filter((b) => b.id === bookingId);
    check('exactly ONE booking record exists', all.length === 1, `${all.length} records`);
    check('it is paid exactly once', all[0]?.paymentStatus === 'paid', `status ${all[0]?.paymentStatus}`);
    const paidEvents = (all[0]?.events ?? []).filter((e) => e.what === 'paid');
    check('one payment event, not two', paidEvents.length === 1, `${paidEvents.length} events`);

    /* A callback naming an order that belongs to nothing is a no-op rather
       than an error — there is no second kind of purchase left for it to
       have been. */
    const orphan = await founder.go('/api/payments/confirm', {
      method: 'POST', body: { orderId: 'order_that_does_not_exist', paymentId: 'pay_nope' },
    });
    check('a callback for an unknown order settles nothing',
      orphan.body?.outcome?.ok === false || orphan.status >= 400,
      JSON.stringify(orphan.body).slice(0, 90));
  }

  /* ═══════════════════════════════════════════════════════════ TEST 10 ══ */
  section('TEST 10 — unauthorised pricing and payout changes');
  {
    const me = (await founder.go('/api/auth/me')).body.founder;

    /* A second founder, who must not be able to touch the first one's money. */
    await other.go('/api/auth/founder/register', {
      method: 'POST', body: { name: 'Other', email: 'other@test.dev', password: 'another-password' },
    });
    /* The second founder accepts too, so the checks below test authorisation
       between two founders rather than the terms gate stopping one of them. */
    {
      const d = await other.go('/api/terms?role=founder');
      await other.go('/api/terms/accept', { method: 'POST', body: { version: d.body?.terms?.version } });
    }

    const anon = new Client();

    const anonPricing = await anon.go('/api/admin/pricing', { method: 'PATCH', body: { expertPlatformFeePct: 0 } });
    check('an anonymous caller cannot change pricing', anonPricing.status === 401, `status ${anonPricing.status}`);

    const founderPricing = await founder.go('/api/admin/pricing', { method: 'PATCH', body: { expertPlatformFeePct: 0 } });
    check('a founder cannot change pricing', founderPricing.status === 403, `status ${founderPricing.status}`);

    /* Payouts. The paying side must not be able to release the paid side's
       money by asserting the meeting happened. */
    const booking = (await founder.go('/api/expert/bookings')).body.bookings.find((b) => b.paymentStatus === 'paid');
    const complete = await founder.go(`/api/expert/${booking.id}/complete`, { method: 'POST' });
    check('a founder cannot complete a booking (and release a payout)', complete.status === 403,
      `status ${complete.status}`);

    const payout = await founder.go(`/api/expert/${booking.id}/payout`, { method: 'POST' });
    check('a founder cannot mark a payout paid', payout.status === 403, `status ${payout.status}`);

    const anonPayout = await anon.go(`/api/expert/${booking.id}/payout`, { method: 'POST' });
    check('an anonymous caller cannot mark a payout paid', anonPayout.status === 401, `status ${anonPayout.status}`);

    /* An admin completing it does NOT immediately make it payable. */
    /* An administrator completing a booking with no meeting record behind it
       has to say so. Without `force` the server judges the evidence, and the
       evidence for a session that was never in a room is "not yet knowable" —
       which is the whole point of the completion rules. */
    const guessed = await admin.go(`/api/expert/${booking.id}/complete`, { method: 'POST' });
    check('completing without evidence is not granted', guessed.status === 202, `status ${guessed.status}`);
    const done = await admin.go(`/api/expert/${booking.id}/complete`, {
      method: 'POST', body: { force: true, outcome: 'completed', reason: 'delivered outside the product' },
    });
    check('an administrator can force it, on the record', done.status === 200, `status ${done.status}`);
    /* ── what "completed" now means for the money ──────────────────────
       These three used to assert the Route arrangement: the payout stayed
       PENDING behind a 72-hour dispute window, and releasing it early was
       refused. Payouts are made by hand now (config.js `payoutMode`), the
       promise to mentors is 48 hours, and a 72-hour hold inside a 48-hour
       promise is two rules that cannot both be kept — so the hold is zero and
       a delivered session is owed immediately.

       The protection that mattered did not move; it changed shape. Nothing is
       PAID until a person has actually sent the money AND typed the reference
       for it, and that is what the last two checks here are about. The window
       a dispute needs is the one before somebody presses Record payment. */
    check('completing makes the payout owed rather than paid',
      done.body?.booking?.payoutStatus === 'eligible', `payout ${done.body?.booking?.payoutStatus}`);

    const owed = await admin.go('/api/payouts/due');
    check('the payout queue is in manual mode', owed.body?.payoutMode === 'manual',
      `mode ${owed.body?.payoutMode}`);
    const queued = (owed.body?.payouts ?? []).find((r) => r.bookingId === booking.id);
    check('the owed session is on the queue', Boolean(queued), queued ? 'listed' : 'missing');
    check('a deadline was recorded with it', Number(queued?.dueAt) > Date.now(),
      queued?.dueAt ? new Date(queued.dueAt).toISOString() : 'none');

    /* The one that guards real money: an administrator cannot mark a mentor
       paid without saying how they paid them. */
    const noRef = await admin.go(`/api/expert/${booking.id}/payout`, { method: 'POST' });
    check('a payout with no reference is refused', noRef.status === 400, `status ${noRef.status}`);

    const recorded = await admin.go(`/api/expert/${booking.id}/payout`, {
      method: 'POST', body: { manual: true, reference: 'UPI-TEST-9911' },
    });
    check('recording the transfer with its reference pays it out',
      recorded.status === 200 && recorded.body?.booking?.payoutStatus === 'paid',
      `status ${recorded.status} · payout ${recorded.body?.booking?.payoutStatus}`);
    check('the reference is kept against the session',
      recorded.body?.booking?.payoutReference === 'UPI-TEST-9911',
      recorded.body?.booking?.payoutReference ?? 'none');

    const after = await admin.go('/api/payouts/due');
    check('a paid payout leaves the queue',
      !(after.body?.payouts ?? []).some((r) => r.bookingId === booking.id), 'gone');
  }

  /* ═══════════════════════════════════ one room, both sides ══ */
  section('ROOM — one canonical id, one canonical Meet link');
  {
    /* The reported failure: two participants in one meeting were handed two
       different rooms and each sat alone. The rule that fixed it has outlived
       the conference server it was written for — whatever identifies the room,
       the gateway mints it once and stores it, and neither browser computes
       anything.

       What identifies the room now is a Google Meet URL. On this deploy there
       are no Google credentials, so it is the mentor's own pasted link; with
       credentials it is a space this product created. Either way it is ONE
       string, on ONE record, that both sides read.
       (scripts/test-meet.js is where the Google path is proved.) */
    const mc = new Client();
    await mc.go('/api/auth/mentor/register', {
      method: 'POST', body: { name: 'Room Mentor', email: 'room.mentor@test.dev', password: 'mentor-password-9' },
    });
    const rm = (await mc.go('/api/auth/me')).body.mentor;
    await approveAndSign(mc, rm.id);
    await mc.go(`/api/mentors/${rm.id}`, {
      method: 'PATCH',
      body: { availableUntil: Date.now() + 3600000, meetLink: 'meet.google.com/qwe-rtyu-iop' },
    });

    /* A pasted link is normalised, not merely stored. */
    const shaped = (await mc.go('/api/auth/me')).body.mentor;
    check('a bare meet.google.com link is normalised to https',
      shaped?.meetLink === 'https://meet.google.com/qwe-rtyu-iop', shaped?.meetLink ?? 'none');

    /* And a link that is not Google Meet is not a Meet link, however
       confidently it was pasted. A Join button is only worth rendering if it
       goes where it says. */
    await mc.go(`/api/mentors/${rm.id}`, { method: 'PATCH', body: { meetLink: 'https://zoom.us/j/123456789' } });
    check('a non-Meet link is refused rather than stored',
      (await mc.go('/api/auth/me')).body.mentor?.meetLink === '',
      (await mc.go('/api/auth/me')).body.mentor?.meetLink ?? 'none');
    await mc.go(`/api/mentors/${rm.id}`, { method: 'PATCH', body: { meetLink: 'meet.google.com/qwe-rtyu-iop' } });

    const ask = await founder.go('/api/instant/request', { method: 'POST', body: { mentorId: rm.id, goal: 'Same room' } });
    await mc.go(`/api/instant/${ask.body.request.id}/confirm`, { method: 'POST' });
    const acc = await mc.go(`/api/instant/${ask.body.request.id}/start`, { method: 'POST' });
    const meetingId = acc.body.meetingId;

    /* Both participants fetch the room independently, as two browsers would. */
    const asFounder = await founder.go(`/api/meetings/${meetingId}`);
    const asMentor = await mc.go(`/api/meetings/${meetingId}`);

    check('both are served the SAME meeting id',
      asFounder.body?.meeting?.id === asMentor.body?.meeting?.id && Boolean(meetingId),
      `${asFounder.body?.meeting?.id} vs ${asMentor.body?.meeting?.id}`);
    check('the room carries a real meet.google.com link',
      /^https:\/\/meet\.google\.com\//.test(asFounder.body?.meeting?.googleMeetUrl
        || asFounder.body?.meeting?.meetLink || ''),
      asFounder.body?.meeting?.googleMeetUrl || asFounder.body?.meeting?.meetLink || 'none');
    check('both are served the SAME link',
      (asFounder.body?.meeting?.googleMeetUrl || asFounder.body?.meeting?.meetLink)
        === (asMentor.body?.meeting?.googleMeetUrl || asMentor.body?.meeting?.meetLink),
      `${asFounder.body?.meeting?.googleMeetUrl || asFounder.body?.meeting?.meetLink} vs `
      + `${asMentor.body?.meeting?.googleMeetUrl || asMentor.body?.meeting?.meetLink}`);

    /* Both /join routes agree with each other and with the record. */
    const fj = await founder.go(`/api/meetings/${meetingId}/join`, { method: 'POST' });
    const mj = await mc.go(`/api/meetings/${meetingId}/join`, { method: 'POST' });
    check('and /join hands both of them that same url',
      Boolean(fj.body?.meeting?.joinUrl) && fj.body?.meeting?.joinUrl === mj.body?.meeting?.joinUrl,
      `${fj.body?.meeting?.joinUrl} vs ${mj.body?.meeting?.joinUrl}`);

    /* And it never moves, however many times the record is written — a room
       two people are already sitting in cannot be relocated underneath them by
       a mentor editing their profile mid-session. */
    const first = fj.body.meeting.joinUrl;
    await mc.go(`/api/mentors/${rm.id}`, { method: 'PATCH', body: { meetLink: 'meet.google.com/zxc-vbnm-asd' } });
    await founder.go(`/api/meetings/${meetingId}`, { method: 'PATCH', body: { notes: 'typed in the room' } });
    const after = await founder.go(`/api/meetings/${meetingId}/join`, { method: 'POST' });
    check('the room link survives later writes', after.body?.meeting?.joinUrl === first,
      `${first} → ${after.body?.meeting?.joinUrl}`);

    /* Nobody else's room. */
    const stranger = new Client();
    await stranger.go('/api/auth/mentor/register', {
      method: 'POST', body: { name: 'Stranger', email: 'stranger@test.dev', password: 'mentor-password-8' },
    });
    check('another mentor cannot open it', (await stranger.go(`/api/meetings/${meetingId}`)).status === 403);
    check('another founder cannot open it', (await other.go(`/api/meetings/${meetingId}`)).status === 403);
    check('a link-holder still can', (await new Client().go(`/api/meetings/${meetingId}`)).status === 200);
  }

  /* ═══════════════════════════════════ the instant handshake ══ */
  section('REQUEST — the founder asks, the mentor answers');
  {
    /* A founder used to walk into a stranger's room and hope. Now they ask,
       and the mentor answers — and because payment happens at request time,
       "accept" has nothing to wait for. */
    const mentorC = new Client();
    await mentorC.go('/api/auth/mentor/register', {
      method: 'POST', body: { name: 'Live Mentor', email: 'live.mentor@test.dev', password: 'mentor-password-2' },
    });
    const lm = (await mentorC.go('/api/auth/me')).body.mentor;
    await approveAndSign(mentorC, lm.id);

    /* Not available → asking is refused with a next step, not a shrug. */
    const closed = await founder.go('/api/instant/request', { method: 'POST', body: { mentorId: lm.id } });
    check('a mentor who is not available cannot be asked', closed.status === 409, `status ${closed.status}`);
    check('and the refusal says what to do instead',
      String(closed.body?.detail ?? '').includes('Book a time'), closed.body?.detail ?? '');

    /* The mentor goes available (their own record, so they may set it). */
    await mentorC.go(`/api/mentors/${lm.id}`, {
      method: 'PATCH',
      body: { availableUntil: Date.now() + 3600000, meetLink: 'meet.google.com/liv-emen-tor' },
    });

    const asked = await founder.go('/api/instant/request', { method: 'POST', body: { mentorId: lm.id, goal: 'Pricing' } });
    check('a free mentor can be asked', asked.status === 201, `status ${asked.status}`);
    check('the request starts pending', asked.body?.request?.status === 'pending', asked.body?.request?.status);
    check('it carries an expiry', Number(asked.body?.request?.expiresAt) > Date.now(),
      asked.body?.request?.expiresAt ? 'yes' : 'none');
    check('the room id is minted up front', Boolean(asked.body?.request?.meetingId),
      asked.body?.request?.meetingId ?? 'none');

    /* Asking twice while unanswered is the same question. */
    const again = await founder.go('/api/instant/request', { method: 'POST', body: { mentorId: lm.id, goal: 'Pricing' } });
    check('asking twice does not make a second request', again.body?.request?.id === asked.body.request.id,
      `${asked.body.request.id} vs ${again.body?.request?.id}`);

    /* The mentor sees it. */
    const inbox = await mentorC.go('/api/instant/inbox');
    check('the mentor sees the request', (inbox.body?.requests ?? []).some((r) => r.id === asked.body.request.id));
    /* A founder HAS an inbox now — mentors can ring founders too, and that is
       what lands in it. So the property worth asserting is no longer "founders
       are refused" but the one that actually protects anybody: the inbox is
       your own. It is keyed off the session, there is no id to pass, and a
       founder asking for theirs never sees a request addressed to a mentor —
       including the one this founder just sent. */
    const founderInbox = await founder.go('/api/instant/inbox');
    check('a founder gets their own inbox, not the mentor\'s',
      founderInbox.status === 200
      && !(founderInbox.body?.requests ?? []).some((r) => r.id === asked.body.request.id),
      `${founderInbox.status} · ${(founderInbox.body?.requests ?? []).length} rows`);

    /* Only the mentor it was addressed to may answer. */
    const otherMentor = new Client();
    await otherMentor.go('/api/auth/mentor/register', {
      method: 'POST', body: { name: 'Nosy', email: 'nosy@test.dev', password: 'mentor-password-3' },
    });
    const stolen = await otherMentor.go(`/api/instant/${asked.body.request.id}/accept`, { method: 'POST' });
    check('another mentor cannot accept it', stolen.status === 403, `status ${stolen.status}`);
    check('a founder cannot accept their own request',
      (await founder.go(`/api/instant/${asked.body.request.id}/accept`, { method: 'POST' })).status === 403);

    /* Confirm → the founder waits for the start; Start → the room exists, so
       joining is immediate. */
    const accepted = await mentorC.go(`/api/instant/${asked.body.request.id}/confirm`, { method: 'POST' });
    check('the mentor confirms', accepted.status === 200 && accepted.body?.request?.status === 'accepted',
      accepted.body?.request?.status ?? `status ${accepted.status}`);
    check('and confirming does not open the room yet', accepted.body?.meetingId === null,
      String(accepted.body?.meetingId));
    const notYet = await founder.go(`/api/meetings/${asked.body.request.meetingId}`);
    check('so the founder cannot get in before the start', notYet.status === 404, `status ${notYet.status}`);
    const startedNow = await mentorC.go(`/api/instant/${asked.body.request.id}/start`, { method: 'POST' });
    check('the mentor starts it, and the room is built', startedNow.status === 200 && Boolean(startedNow.body?.meetingId),
      startedNow.body?.meetingId ?? `status ${startedNow.status}`);
    const room = await founder.go(`/api/meetings/${startedNow.body.meetingId}`);
    check('the founder can join it immediately', room.status === 200, `status ${room.status}`);
    check('both sides are named on it',
      room.body?.meeting?.mentorId === lm.id && Boolean(room.body?.meeting?.founderId),
      `${room.body?.meeting?.mentorName} / ${room.body?.meeting?.founderName}`);

    /* Answering twice is a no-op, not a second room. */
    const twice = await mentorC.go(`/api/instant/${asked.body.request.id}/confirm`, { method: 'POST' });
    check('confirming twice changes nothing', twice.body?.request?.status === 'accepted' && twice.body?.replayed === true,
      twice.body?.request?.status);

    /* ── a decline refunds ── */
    const bookedC = await founder.go('/api/expert/book', { method: 'POST', body: { mentorId: 'mentor_a', idempotencyKey: `req-${Date.now()}` } });
    await founder.go('/api/payments/confirm', { method: 'POST', body: { orderId: bookedC.body.payment.orderId, paymentId: 'pay_req_1' } });

    const mentorA = new Client();
    await mentorA.go('/api/auth/mentor/register', {
      method: 'POST', body: { name: 'Paid Mentor', email: 'paid.mentor@test.dev', password: 'mentor-password-4' },
    });
    /* Point the paid request at the seeded paid mentor by making that mentor
       available; the session belongs to mentor_a in mentors.json, which the
       admin may edit. */
    await admin.go('/api/mentors/mentor_a', { method: 'PATCH', body: { availableUntil: Date.now() + 3600000 } });

    const paidAsk = await founder.go('/api/instant/request', { method: 'POST', body: { mentorId: 'mentor_a', goal: 'Paid ask' } });
    check('a paid mentor can be asked once the session is paid for', paidAsk.status === 201, `status ${paidAsk.status}`);
    check('the request holds the paid ticket', Boolean(paidAsk.body?.request?.expertBookingId),
      paidAsk.body?.request?.expertBookingId ?? 'none');

    /* Asking a paid mentor with nothing paid for is refused with the price. */
    const unpaid = await other.go('/api/instant/request', { method: 'POST', body: { mentorId: 'mentor_a' } });
    check('an unpaid founder is asked to pay first', unpaid.status === 402, `status ${unpaid.status}`);
    check('with the full breakdown', unpaid.body?.quote?.founderTotalPaise === 100000,
      unpaid.body?.quote?.display?.total ?? 'none');
  }

  /* ═══════════════════════════════════════════ instant meetings ══ */
  section('INSTANT — the second door into a paid room');
  {
    /* POST /api/meetings creates a room, and a room with a paid mentor in it
       IS the thing being sold. This route was open — correct while every
       meeting was free, and a hole the moment expert sessions cost money: the
       "Start now" button posts here directly and never touches the booking
       route the paywall was watching. Two doors, one ticket. */
    const anon = new Client();
    const anonRoom = await anon.go('/api/meetings', {
      method: 'POST',
      body: { id: `mt-now-anon-${Date.now()}`, mentorId: 'mentor_a', topic: 'Instant meeting', status: 'live' },
    });
    check('a stranger cannot open a paid mentor\'s room', anonRoom.status === 401, `status ${anonRoom.status}`);

    const blocked = await founder.go('/api/meetings', {
      method: 'POST',
      body: { id: `mt-now-unpaid-${Date.now()}`, mentorId: 'mentor_a', topic: 'Instant meeting', status: 'live' },
    });
    check('an unpaid founder is refused with 402', blocked.status === 402, `status ${blocked.status}`);
    check('the refusal carries the full price', blocked.body?.quote?.founderTotalPaise === 100000,
      blocked.body?.quote?.display?.total ?? 'no quote');
    check('and says what it costs, in rupees', String(blocked.body?.detail).includes('₹'),
      blocked.body?.detail ?? '');
    check('and does not mention credits',
      !String(blocked.body?.detail).toLowerCase().includes('credit'),
      blocked.body?.detail ?? '');
    check('it is marked as the instant flow', blocked.body?.instant === true);

    /* A FREE mentor's room still opens with no ceremony — the capability has
       always been holding the id, and that has not changed. */
    const free = await founder.go('/api/meetings', {
      method: 'POST',
      body: { id: `mt-now-free-${Date.now()}`, mentorId: 'mentor_free', topic: 'Instant meeting', status: 'live' },
    });
    check('a free mentor\'s room still opens', free.status === 201, `status ${free.status}`);

    /* Pay, then walk in. */
    const booked = await founder.go('/api/expert/book', { method: 'POST', body: { mentorId: 'mentor_a', idempotencyKey: `inst-${Date.now()}` } });
    await founder.go('/api/payments/confirm', { method: 'POST', body: { orderId: booked.body.payment.orderId, paymentId: 'pay_instant_1' } });

    const roomId = `mt-now-paid-${Date.now()}`;
    const opened = await founder.go('/api/meetings', {
      method: 'POST',
      body: { id: roomId, mentorId: 'mentor_a', topic: 'Instant meeting', status: 'live' },
    });
    check('after paying, the room opens', opened.status === 201, `status ${opened.status}`);
    check('the room records which booking paid for it',
      Boolean(opened.body?.meeting?.expertBookingId), opened.body?.meeting?.expertBookingId ?? 'none');

    /* One payment, one room. The classic double-click. */
    const second = await founder.go('/api/meetings', {
      method: 'POST',
      body: { id: `mt-now-second-${Date.now()}`, mentorId: 'mentor_a', topic: 'Instant meeting', status: 'live' },
    });
    check('the same payment cannot open a SECOND room', second.status === 402, `status ${second.status}`);

    /* A founder must not be able to name somebody else's payment. */
    const forged = await other.go('/api/meetings', {
      method: 'POST',
      body: { id: `mt-now-forged-${Date.now()}`, mentorId: 'mentor_a', topic: 'Instant meeting',
              expertBookingId: opened.body?.meeting?.expertBookingId },
    });
    check('naming another founder\'s booking does not let you in', forged.status === 402, `status ${forged.status}`);

    /* The room's own heartbeat must still work — it upserts constantly, and
       gating that would break every meeting in the product. */
    const beat = await founder.go('/api/meetings', {
      method: 'POST', body: { id: roomId, mentorId: 'mentor_a', notes: 'a note typed in the room' },
    });
    check('an existing room can still be updated', beat.status === 200, `status ${beat.status}`);
    check('the update did not need a second payment', beat.body?.meeting?.notes === 'a note typed in the room');
  }

  /* ═══════════════════════════════════════════════ meeting rooms ══ */
  section('MEETING — a room the Experts booking flow promised');
  {
    /* features/experts/server/meet.js hands out /meeting?id=mt-x-<code> for
       every booking. That room lives in the gateway's store, and nothing ever
       created it — so every meeting link the booking flow produced was dead
       on arrival with "This meeting could not be opened". */
    const room = await founder.go(`/api/meetings/mt-x-${MEET_CODE}`);
    check('the room opens from the booking that owns the code', room.status === 200, `status ${room.status}`);
    check('it carries the mentor', room.body?.meeting?.mentorId === 'mentor_a', room.body?.meeting?.mentorName ?? '');
    check('it carries the brief', room.body?.meeting?.goal === 'How do I price this?', room.body?.meeting?.goal ?? '');
    check('and the session length from the mentor', room.body?.meeting?.durationMin === 30,
      `${room.body?.meeting?.durationMin} min`);

    /* Created once, not on every open — or two people joining would each get
       their own room and never see each other. */
    const again = await founder.go(`/api/meetings/mt-x-${MEET_CODE}`);
    check('opening it twice is the same room', again.body?.meeting?.id === room.body?.meeting?.id);

    /* A code nobody booked stays a 404. The Experts store is the authority on
       whether a room is real, not the URL. */
    const fake = await founder.go('/api/meetings/mt-x-zzz-zzzz-zzz');
    check('an unbooked code is still refused', fake.status === 404, `status ${fake.status}`);
    check('and says why, not just the status', String(fake.body?.detail ?? '').length > 20,
      fake.body?.detail ?? 'no detail');

    /* An id that is not meet.js's shape is not its to answer for. */
    const other2 = await founder.go('/api/meetings/mt-something-else');
    check('an unrelated id is untouched', other2.status === 404, `status ${other2.status}`);
  }

  /* ═══════════════════════════════════════════ administrator accounts ══ */
  section('ADMIN — the shipped accounts, and what overrides them');
  {
    /* This suite runs with VWP_ADMIN_USER/PASSWORD set, so the built-in pair
       must NOT be seeded. That is the property worth testing: a real deploy
       that configured its own administrator must not ALSO have two public
       ones quietly working alongside it. A default that cannot be turned off
       is a backdoor. */
    const a = new Client();
    const builtin1 = await a.go('/api/auth/admin/login', { method: 'POST', body: { user: '000001', password: '15081947' } });
    check('configured credentials shadow the built-in accounts', builtin1.status === 401,
      `000001 answered ${builtin1.status} on a box with VWP_ADMIN_PASSWORD set`);

    const b = new Client();
    const configured = await b.go('/api/auth/admin/login', { method: 'POST', body: { user: ADMIN_USER, password: ADMIN_PASSWORD } });
    check('the configured administrator signs in', configured.status === 200, `status ${configured.status}`);

    const c = new Client();
    const wrong = await c.go('/api/auth/admin/login', { method: 'POST', body: { user: ADMIN_USER, password: `${ADMIN_PASSWORD}x` } });
    check('a wrong password is refused', wrong.status === 401, `status ${wrong.status}`);

    /* The password never comes back out, however it is asked for. */
    const me = await b.go('/api/auth/me');
    check('the session reveals no password material',
      !JSON.stringify(me.body).includes('pass') && me.body?.role === 'admin',
      JSON.stringify(me.body).slice(0, 80));
  }

  /* ═══════════════════════════════════════ mentor sees the booking ══ */
  section('CONNECT — the founder and the mentor land in the same room');
  {
    /* The mentor console used to seed one synthetic booking into React state
       and read nothing, so a founder could book a mentor and that mentor
       would never learn of it. The two sides also built DIFFERENT room ids
       for the same session — mt-x-<meetCode> on the founder's side,
       mt-<mentorId>-<bookingId> on the mentor's — which is why two browsers
       sat in two empty Jitsi calls waiting for each other. */
    const mentorClient = new Client();
    await mentorClient.go('/api/auth/mentor/register', {
      method: 'POST', body: { name: 'Expert A', email: 'expert.a@test.dev', password: 'mentor-password-1' },
    });
    const meM = (await mentorClient.go('/api/auth/me')).body.mentor;

    /* Point a booking at this mentor's real id, the way a founder's would. */
    const listBefore = await mentorClient.go('/api/mentor/bookings');
    check('a mentor can read their own bookings', listBefore.status === 200, `status ${listBefore.status}`);

    const anon2 = new Client();
    check('a stranger cannot', (await anon2.go('/api/mentor/bookings')).status === 401);
    check('nor can a founder', (await founder.go('/api/mentor/bookings')).status === 403);

    /* Give the stub a booking for this mentor and read it back. */
    expertsBookings.push({
      id: 'bk-connect', mentorId: meM.id, meet: 'con-nect-abc', status: 'pending',
      topic: 'Pricing', goal: 'What should I charge?', date: '2026-09-02', utcHour: 10,
      _mentor: { id: meM.id, name: 'Expert A', sessionMins: 30 },
    });
    const list = await mentorClient.go('/api/mentor/bookings');
    const b = (list.body?.bookings ?? []).find((x) => x.id === 'bk-connect');
    check('the mentor now SEES the founder\'s booking', Boolean(b), b ? b.topic : 'the console still cannot see it');

    /* The one thing that makes two browsers meet. */
    check('the booking carries ONE room id', b?.roomId === 'mt-x-con-nect-abc', b?.roomId ?? 'none');
    check('and it is the id the founder\'s link uses', b?.roomId === `mt-x-${b?.meet}`,
      `${b?.roomId} vs mt-x-${b?.meet}`);

    /* Both sides open that id and get the same room. */
    const asMentor = await mentorClient.go(`/api/meetings/${b.roomId}`);
    const asFounder = await founder.go(`/api/meetings/${b.roomId}`);
    check('the mentor opens the room', asMentor.status === 200, `status ${asMentor.status}`);
    check('the founder opens the SAME room', asFounder.status === 200
      && asFounder.body?.meeting?.id === asMentor.body?.meeting?.id,
      `${asMentor.body?.meeting?.id} vs ${asFounder.body?.meeting?.id}`);

    /* Accepting is taking the founder's brief on: an approved mentor, under
       the NDA, confirmed for this booking's room (gateway/security.js). */
    await approveAndSign(mentorClient, meM.id);
    const early = await mentorClient.go('/api/mentor/bookings/bk-connect/confirm', {
      method: 'POST', body: { slot: { date: '2026-09-02', utcHour: 10 } },
    });
    check('accepting before confirming the NDA for this booking is refused', early.status === 428,
      `status ${early.status}`);
    await mentorClient.go('/api/security/nda/sign', { method: 'POST', body: { scope: `room:${b.roomId}` } });

    /* Accepting must reach the founder's store, not just the mentor's screen. */
    const confirmed = await mentorClient.go('/api/mentor/bookings/bk-connect/confirm', {
      method: 'POST', body: { slot: { date: '2026-09-02', utcHour: 10 } },
    });
    check('accepting writes through to the founder\'s store', confirmed.status === 200, `status ${confirmed.status}`);
    check('the booking really is confirmed now',
      expertsBookings.find((x) => x.id === 'bk-connect')?.status === 'confirmed',
      expertsBookings.find((x) => x.id === 'bk-connect')?.status ?? '');

    /* A mentor cannot act on somebody else's booking. */
    const notMine = await mentorClient.go('/api/mentor/bookings/bk1/confirm', { method: 'POST', body: {} });
    check('a mentor cannot confirm another mentor\'s booking', notMine.status === 404, `status ${notMine.status}`);
  }

  /* ═══════════════════════════════════════════ founder isolation ══ */
  section('ISOLATION — one founder is not another');
  {
    /* The Experts feature is single-tenant: its bookings carry no founder id
       and its account.json names one person. That was fine when a founder was
       a role. With real accounts it means every founder saw every other
       founder's bookings, and every meeting room was labelled with the same
       name whoever actually booked it. */

    /* Founder A pays for and opens a room. */
    const bookedA = await founder.go('/api/expert/book', { method: 'POST', body: { mentorId: 'mentor_b', idempotencyKey: `iso-a-${Date.now()}` } });
    await founder.go('/api/payments/confirm', { method: 'POST', body: { orderId: bookedA.body.payment.orderId, paymentId: 'pay_iso_a' } });
    const roomA = `mt-now-iso-a-${Date.now()}`;
    const openedA = await founder.go('/api/meetings', {
      method: 'POST', body: { id: roomA, mentorId: 'mentor_b', topic: 'Instant meeting', founderName: 'SPOOFED' },
    });
    check('the room opens for founder A', openedA.status === 201, `status ${openedA.status}`);

    const meA = (await founder.go('/api/auth/me')).body.founder;
    check('the room records WHICH founder owns it', openedA.body?.meeting?.founderId === meA.founderId,
      openedA.body?.meeting?.founderId ?? 'none');
    check('the name comes from the account, not the request body',
      openedA.body?.meeting?.founderName === meA.name,
      `${openedA.body?.meeting?.founderName} (request said "SPOOFED")`);

    /* Founder B must not be able to open it. */
    const peek = await other.go(`/api/meetings/${roomA}`);
    check('another founder cannot open that room', peek.status === 403, `status ${peek.status}`);
    check('and is told why', String(peek.body?.detail ?? '').includes('different founder'),
      peek.body?.detail ?? '');

    /* But a guest holding the link still can — that is the capability the
       whole product runs on, and breaking it would break every mentor's
       "copy founder link". */
    const guest = new Client();
    const asGuest = await guest.go(`/api/meetings/${roomA}`);
    check('a guest holding the link still gets in', asGuest.status === 200, `status ${asGuest.status}`);

    /* Bookings made through the Experts feature are scoped on the way back. */
    /* A FREE mentor: this is about who owns the row, not about paying for it,
       and a paid mentor would meet the paywall before the booking is ever
       created — which the INSTANT section already covers. */
    const madeA = await founder.go('/f/experts/api/bookings', { method: 'POST', body: { mentorId: 'mentor_free', goal: 'A', options: [{ date: '2026-09-01', utcHour: 9 }] } });
    check('founder A can book a free mentor', madeA.status === 201, `status ${madeA.status}`);
    const listA = await founder.go('/f/experts/api/bookings');
    const listB = await other.go('/f/experts/api/bookings');
    const idsA = (listA.body ?? []).map((b) => b.id);
    const idsB = (listB.body ?? []).map((b) => b.id);
    const ownedByA = idsA.filter((id) => String(id).startsWith('bk-new-'));
    check('founder A sees the booking they made', ownedByA.length > 0, idsA.join(', ') || 'none');
    check('founder B does NOT see it', !idsB.some((id) => ownedByA.includes(id)),
      `B sees ${idsB.join(', ') || 'nothing'}`);
    check('legacy bookings stay visible to everyone',
      idsB.includes('bk1') && idsA.includes('bk1'),
      'a booking made before ownership existed was hidden from somebody');
  }

  /* ═══════════════════════════════════════════════════ no language model ══ */
  section('NO LLM — nothing in this product calls a model');
  {
    /* The one check in this suite that reads a module instead of the wire,
       and deliberately so: this is a claim about CONFIGURATION, not about
       behaviour. "The product made no network call to OpenAI during this run"
       is trivially true of any run where nobody set a key — proving it stays
       true means asserting the key can never be present, and that lives in
       gateway/config.js. */
    const { SERVICES } = await import('../gateway/config.js');
    const apis = SERVICES.find((x) => x.id === 'apis-server');
    check('the API engine is started with no LLM key', apis?.env?.LLM_API_KEY === '',
      `LLM_API_KEY=${JSON.stringify(apis?.env?.LLM_API_KEY)}`);
    check('and no OpenAI key either', apis?.env?.OPENAI_API_KEY === '',
      `OPENAI_API_KEY=${JSON.stringify(apis?.env?.OPENAI_API_KEY)}`);
    check('and the model path is switched off outright', apis?.env?.LLM_ENABLED === 'false',
      `LLM_ENABLED=${JSON.stringify(apis?.env?.LLM_ENABLED)}`);

    /* Blanked rather than merely unset. An operator with OPENAI_API_KEY
       exported for something else would otherwise have had it inherited by
       this child process and quietly spent on their own account. */
    check('the keys are BLANKED, not just absent',
      'LLM_API_KEY' in (apis?.env ?? {}) && 'OPENAI_API_KEY' in (apis?.env ?? {}),
      'a key merely left unset would be inherited from the operator\'s shell');

    /* No other supervised process is given one. */
    const leaky = SERVICES.filter((x) => Object.entries(x.env ?? {})
      .some(([k, v]) => /LLM|OPENAI|ANTHROPIC/i.test(k) && v && v !== 'false'));
    check('no service anywhere is handed a model key', leaky.length === 0,
      leaky.map((x) => x.id).join(', '));
  }

  /* ═════════════════════════════════════════════════ separation, asserted ══ */
  section('SEPARATION — money is money, and nothing else is');
  {
    check('data/expert_bookings.json exists', existsSync(join(DATA, 'expert_bookings.json')));
    /* The two files the credit system wrote. Neither should ever appear
       again: no code path creates them, so their existence would mean
       something was reintroduced. */
    check('no wallets file is created', !existsSync(join(DATA, 'wallets.json')));
    check('no credit ledger is created', !existsSync(join(DATA, 'credit_ledger.json')));
    check('no credit orders file is created', !existsSync(join(DATA, 'credit_orders.json')));

    const bookings = JSON.parse(readFileSync(join(DATA, 'expert_bookings.json'), 'utf8'));
    check('no expert booking carries a credit amount',
      bookings.bookings.every((b) => b.currency === 'INR' && !('credits' in b)));
    check('every expert amount is an integer of paise',
      bookings.bookings.every((b) => Number.isInteger(b.expertBasePaise) && Number.isInteger(b.platformFeePaise)
        && Number.isInteger(b.founderTotalPaise) && Number.isInteger(b.mentorPayoutPaise)));
    /* Both fee models have to hold here, because a store can contain
       bookings sold under either one — that is the whole reason `feeModel` is
       stamped on the row rather than read from the live price list. */
    check('every booking\'s arithmetic still adds up',
      bookings.bookings.every((b) => (b.feeModel === 'additive'
        ? b.expertBasePaise + b.platformFeePaise === b.founderTotalPaise && b.mentorPayoutPaise === b.expertBasePaise
        : b.mentorPayoutPaise + b.platformFeePaise === b.founderTotalPaise)));
    check('nothing is paid out that the founder did not pay in',
      bookings.bookings.every((b) => b.mentorPayoutPaise + b.platformFeePaise <= b.founderTotalPaise
        || b.feeModel === 'additive'));
  }

  /* ═══════════════════════════════════════════ password resets ══ */
  section('RESET — a founder or mentor who forgot their password');
  {
    const anon = new Client();

    /* The property that matters most, and the easy one to lose: the answer
       must not differ between an address that exists and one that does not.
       Same status, and the same body once the loopback dev echo (which only
       exists because there is no mail server) is taken out. */
    const known = await anon.go('/api/auth/forgot', {
      method: 'POST', body: { role: 'founder', email: 'founder@test.dev' },
    });
    const unknown = await anon.go('/api/auth/forgot', {
      method: 'POST', body: { role: 'founder', email: 'nobody-at-all@test.dev' },
    });
    check('a known address gets 200', known.status === 200, `status ${known.status}`);
    check('an unknown address gets 200 too', unknown.status === 200, `status ${unknown.status}`);
    check('both say exactly the same thing', known.body?.detail === unknown.body?.detail,
      `"${known.body?.detail}" vs "${unknown.body?.detail}"`);
    check('neither confirms the account exists',
      known.body?.exists === undefined && unknown.body?.exists === undefined);

    const bad = await anon.go('/api/auth/forgot', { method: 'POST', body: { role: 'founder', email: 'not-an-email' } });
    check('a malformed address is refused', bad.status === 400, `status ${bad.status}`);

    /* The token itself. Only reachable here because the suite runs over
       loopback — which is exactly the condition the echo is gated on. */
    const token = known.body?.dev?.token;
    check('a reset token is issued over loopback', typeof token === 'string' && token.length > 20,
      token ? `${token.slice(0, 8)}…` : 'none');

    if (token) {
      const peek = await anon.go(`/api/auth/reset?token=${encodeURIComponent(token)}`);
      check('the token names the right account', peek.body?.email === 'founder@test.dev', `${peek.body?.email}`);
      check('the token names the right role', peek.body?.role === 'founder', `${peek.body?.role}`);

      const short = await anon.go('/api/auth/reset', { method: 'POST', body: { token, password: 'short' } });
      check('a short password is refused', short.status === 400, `status ${short.status}`);
      check('and the token survives a refused attempt',
        (await anon.go(`/api/auth/reset?token=${encodeURIComponent(token)}`)).status === 200);

      const set = await anon.go('/api/auth/reset', { method: 'POST', body: { token, password: 'a-brand-new-password' } });
      check('the password is changed', set.status === 200, `status ${set.status}`);
      check('the reset does NOT sign you in', !set.headers.get('set-cookie'),
        String(set.headers.get('set-cookie')).slice(0, 40));

      const reuse = await anon.go('/api/auth/reset', { method: 'POST', body: { token, password: 'yet-another-one' } });
      check('the token cannot be used twice', reuse.status === 400, `status ${reuse.status}`);

      const old = new Client();
      const oldTry = await old.go('/api/auth/founder/login', {
        method: 'POST', body: { email: 'founder@test.dev', password: 'a-good-password' },
      });
      check('the old password no longer works', oldTry.status === 401, `status ${oldTry.status}`);

      const fresh = new Client();
      const newTry = await fresh.go('/api/auth/founder/login', {
        method: 'POST', body: { email: 'founder@test.dev', password: 'a-brand-new-password' },
      });
      check('the new password works', newTry.status === 200, `status ${newTry.status}`);

      /* Every session the account had is somebody who knows the OLD
         password. If a reset left them alive it would hand the account
         straight back to whoever it was being taken from. */
      const stale = await founder.go('/api/auth/me');
      check('sessions opened before the reset are dropped', stale.body?.role === null,
        `role ${stale.body?.role}`);
      /* Re-establish the client the rest of the suite is using. */
      await founder.go('/api/auth/founder/login', {
        method: 'POST', body: { email: 'founder@test.dev', password: 'a-brand-new-password' },
      });
    }

    /* Administrators are deliberately not resettable: their password comes
       from VWP_ADMIN_ACCOUNTS and is re-seeded on every boot. */
    const adminTry = await anon.go('/api/auth/forgot', {
      method: 'POST', body: { role: 'admin', email: 'admin@test.dev' },
    });
    check('an admin reset mints nothing', !adminTry.body?.dev, JSON.stringify(adminTry.body?.dev ?? null));
  }

  /* ═══════════════════════════════════════════════════ the inbox ══ */
  section('INBOX — founders and mentors talk to each other');
  {
    const mentor = new Client();
    await mentor.go('/api/auth/mentor/register', {
      method: 'POST',
      body: { name: 'Inbox Mentor', email: 'inbox-mentor@test.dev', password: 'mentor-password', band: '6–9 yrs' },
    });
    const mid = (await mentor.go('/api/auth/me')).body?.mentor?.id;
    await admin.go(`/api/mentors/${mid}`, { method: 'PATCH', body: { status: 'active' } });

    const opened = await founder.go('/api/threads', { method: 'POST', body: { mentorId: mid } });
    check('a founder can open a conversation', opened.status === 200, `status ${opened.status}`);
    const tid = opened.body?.thread?.id;
    check('the thread names the mentor', opened.body?.thread?.mentorId === mid);
    check('the founder is told which side they are on', opened.body?.thread?.side === 'founder');

    /* Idempotent on the pair. Two tabs, a double click, or a second booking
       must not produce a second inbox. */
    const again = await founder.go('/api/threads', { method: 'POST', body: { mentorId: mid } });
    check('opening it twice returns the same thread', again.body?.thread?.id === tid,
      `${tid} vs ${again.body?.thread?.id}`);

    const sent = await founder.go(`/api/threads/${tid}/messages`, {
      method: 'POST', body: { text: 'Is Thursday any good?' },
    });
    check('the founder can send', sent.status === 201, `status ${sent.status}`);
    check('the message is attributed to the founder side', sent.body?.message?.from === 'founder');

    const mInbox = await mentor.go('/api/threads');
    check('the mentor sees the thread', (mInbox.body?.threads ?? []).some((t) => t.id === tid));
    check('the mentor has one unread', mInbox.body?.unread === 1, `unread ${mInbox.body?.unread}`);
    check('the mentor is told which side they are on',
      mInbox.body?.threads?.[0]?.side === 'mentor');
    check('and who they are talking to',
      mInbox.body?.threads?.[0]?.withName === 'Test Founder',
      `${mInbox.body?.threads?.[0]?.withName}`);

    const replied = await mentor.go(`/api/threads/${tid}/messages`, {
      method: 'POST', body: { text: 'Thursday works.' },
    });
    check('the mentor can reply', replied.status === 201, `status ${replied.status}`);
    check('writing marks your own side read',
      (await mentor.go('/api/threads')).body?.unread === 0);
    check('the founder now has one unread',
      (await founder.go('/api/threads')).body?.unread === 1);
    await founder.go(`/api/threads/${tid}/read`, { method: 'POST' });
    check('marking read clears it', (await founder.go('/api/threads')).body?.unread === 0);

    const empty = await founder.go(`/api/threads/${tid}/messages`, { method: 'POST', body: { text: '   ' } });
    check('an empty message is refused', empty.status === 400, `status ${empty.status}`);

    /* Isolation. A thread id is not a capability. */
    const stranger = new Client();
    await stranger.go('/api/auth/founder/register', {
      method: 'POST', body: { name: 'Stranger', email: 'stranger@test.dev', password: 'stranger-password' },
    });
    check('a stranger reading it gets 404, not 403',
      (await stranger.go(`/api/threads/${tid}`)).status === 404);
    check('a stranger cannot post into it',
      (await stranger.go(`/api/threads/${tid}/messages`, { method: 'POST', body: { text: 'hello' } })).status === 404);
    check('a stranger\'s inbox is empty',
      ((await stranger.go('/api/threads')).body?.threads ?? []).length === 0);
    check('signed out, the inbox is closed', (await new Client().go('/api/threads')).status === 401);

    /* An administrator may read for support, and may not speak as anybody. */
    check('an administrator can read a thread', (await admin.go(`/api/threads/${tid}`)).status === 200);
    check('an administrator cannot write in one',
      (await admin.go(`/api/threads/${tid}/messages`, { method: 'POST', body: { text: 'from support' } })).status === 403);
  }

  /* ═════════════════════════════ the mentor owns the room ══ */
  section('HOST — the room is the mentor\'s, and it closes when they leave');
  {
    /* A mentor with no Meet link cannot hold an instant session, and is told
       so BEFORE any money moves. The old behaviour reached for a Google
       space under the platform's account, which made the platform the host
       of somebody else's conversation. */
    await admin.go('/api/mentors/mentor_host', {
      method: 'PATCH', body: { meetLink: '', availableUntil: Date.now() + 600000 },
    });
    const noRoom = await founder.go('/api/instant/request', { method: 'POST', body: { mentorId: 'mentor_host' } });
    check('no mentor link means no instant session', noRoom.status === 409, `status ${noRoom.status}`);
    check('and the reason names the room, not our OAuth',
      String(noRoom.body?.error) === 'no_video', `${noRoom.body?.error}`);

    /* With a link, the room IS that link — not something this product made. */
    await admin.go('/api/mentors/mentor_host', {
      method: 'PATCH', body: { meetLink: 'https://meet.google.com/hhh-hhhh-hhh' },
    });
    const started = await founder.go('/api/instant/request', { method: 'POST', body: { mentorId: 'mentor_host' } });
    check('an instant session starts once they have a room',
      started.status === 200 || started.status === 201, `status ${started.status}`);
    /* The founder is not shown the link until the mentor starts the
       meeting, so the room is read off the stored request. */
    const stored = JSON.parse(readFileSync(join(DATA, 'instant_requests.json'), 'utf8'))
      .requests.find((r) => r.id === started.body?.request?.id);
    const url = stored?.meet?.url;
    check('the room is the mentor\'s own link', url === 'https://meet.google.com/hhh-hhhh-hhh',
      `${url} · ${JSON.stringify(started.body).slice(0, 140)}`);
    check('and the founder is not handed it before the start',
      !started.body?.meeting?.googleMeetUrl && !started.body?.request?.meet?.url,
      JSON.stringify(started.body?.meeting ?? null).slice(0, 140));

    /* And the ending. */
    const roomId = `mt-end-${Date.now().toString(36)}`;
    const made = await founder.go('/api/meetings', {
      method: 'POST', body: { id: roomId, mentorId: 'mentor_free', status: 'scheduled' },
    });
    check('the room is created', made.status === 200 || made.status === 201,
      `status ${made.status} · ${JSON.stringify(made.body).slice(0, 120)}`);
    const live = await founder.go(`/api/meetings/${roomId}`);
    check('a live meeting has a join url', Boolean(live.body?.meeting?.joinUrl),
      `${live.body?.meeting?.joinUrl}`);

    const ended = await founder.go(`/api/meetings/${roomId}/end`, { method: 'POST' });
    check('either side can end it', ended.status === 200, `status ${ended.status}`);
    check('the record is marked done', ended.body?.meeting?.status === 'done');
    check('an end time is recorded', Number(ended.body?.meeting?.endedAt) > 0);

    const after = await founder.go(`/api/meetings/${roomId}`);
    check('the join url is withheld', !after.body?.meeting?.joinUrl,
      `${after.body?.meeting?.joinUrl}`);
    check('the mentor link is withheld too', !after.body?.meeting?.meetLink,
      `${after.body?.meeting?.meetLink}`);
    check('and the google url', !after.body?.meeting?.googleMeetUrl,
      `${after.body?.meeting?.googleMeetUrl}`);
    check('the workspace survives — chat is still there',
      Array.isArray(after.body?.meeting?.chat));
    check('the workspace survives — files are still there',
      Array.isArray(after.body?.meeting?.files));

    const rejoin = await founder.go(`/api/meetings/${roomId}/join`, { method: 'POST' });
    check('rejoining an ended meeting is refused', rejoin.status === 409, `status ${rejoin.status}`);
    check('and says why', rejoin.body?.error === 'meeting_ended', `${rejoin.body?.error}`);

    const activeList = await founder.go('/api/meetings/my-active');
    check('an ended meeting is not live any more',
      !(activeList.body?.meetings ?? []).some((m) => m.id === roomId));
  }

  /* ─────────────────────────────────────────────────────────────────────── */
  console.log(`\n${'─'.repeat(62)}`);
  if (failed === 0) {
    console.log(`\x1b[32m  ${passed} checks passed.\x1b[0m  Payments, access, messaging and meeting`);
    console.log('  lifecycle all behave as specified — and Product Credits stay gone.');
  } else {
    console.log(`\x1b[31m  ${failed} failed\x1b[0m, ${passed} passed.`);
    console.log('\n  Gateway output:\n');
    console.log(gatewayLog.split('\n').slice(-25).join('\n'));
  }
  console.log(`${'─'.repeat(62)}\n`);

  cleanup();
  process.exit(failed === 0 ? 0 : 1);
}

process.on('SIGINT', () => { cleanup(); process.exit(130); });

run().catch((err) => {
  console.error('\nThe suite itself failed:', err);
  console.log(gatewayLog.split('\n').slice(-30).join('\n'));
  cleanup();
  process.exit(1);
});

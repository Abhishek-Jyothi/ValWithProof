/* ─────────────────────────────────────────────────────────────────────────
   The manual payout desk — Admin → Payouts.

   Seeds a data directory with two mentors (one with a UPI id, one without)
   and a handful of bookings in every payout state, boots a gateway on it,
   and checks what the administrator's per-mentor page says and does:

     • the summary groups by mentor and adds up what is owed, pending, paid
     • overdue is counted, and a mentor owed money with no UPI id is flagged
     • pay-all needs a reference AND a team member's name
     • pay-all refuses when the amount the page showed is no longer right
     • pay-all records every due session under one batch, with who paid
     • a second press finds nothing due (nobody is paid twice)
     • the CSV carries the reference and the payer, and cannot become a formula
     • none of it answers anybody but an administrator

     node scripts/test-payouts.js --boot
   ───────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(import.meta.url);
const ROOT = join(HERE.slice(0, HERE.lastIndexOf('/')), '..');
const PORT = Number(process.env.PORT || 8171);
const BASE = `http://127.0.0.1:${PORT}`;
const ADMIN_USER = '000001';
const ADMIN_PASSWORD = 'payout-desk-pw-1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let pass = 0; let fail = 0;
const ok = (label, cond, detail = '') => {
  if (cond) { pass += 1; console.log(`  \x1b[32m✓\x1b[0m ${label}`); return true; }
  fail += 1; console.log(`  \x1b[31m✗\x1b[0m ${label}${detail ? `  \x1b[2m${detail}\x1b[0m` : ''}`); return false;
};

/* ── the seed ─────────────────────────────────────────────────────────── */
const DATA = mkdtempSync(join(tmpdir(), 'vwp-payouts-'));
const now = Date.now();
const H = 3600000;
const mentor = (id, name, email) => ({ id, name, email, status: 'verified', appliedAt: now - 30 * 24 * H, decidedAt: now - 29 * 24 * H });
writeFileSync(join(DATA, 'mentors.json'), JSON.stringify([
  mentor('m_asha', 'Asha Rao', 'asha@example.test'),
  mentor('m_noupi', '=HYPERLINK("x")', 'noupi@example.test'),
  mentor('m_ready', 'Ravi Ready', 'ravi@example.test'),
]));
writeFileSync(join(DATA, 'mentor_payouts.json'), JSON.stringify({ mentors: {
  m_asha: { method: 'upi', upiId: 'asha.rao@okicici', holderName: 'Asha Rao', updatedAt: now - 5 * 24 * H },
  m_ready: { method: 'upi', upiId: 'ravi@ybl', holderName: 'Ravi R', updatedAt: now - 2 * 24 * H },
} }));
const booking = (id, mentorId, payoutStatus, mentorPaise, extra = {}) => ({
  id, founderId: 'f_1', mentorId, mentorName: mentorId, source: 'test', sessionMins: 30,
  founderTotalPaise: Math.round(mentorPaise / 0.8), platformFeePaise: Math.round(mentorPaise / 0.8) - mentorPaise,
  mentorPayoutPaise: mentorPaise, paymentStatus: 'paid', sessionStatus: 'completed', outcome: 'delivered',
  payoutStatus, payoutEligibleAt: payoutStatus === 'pending' ? now + 48 * H : now - 72 * H,
  paidAt: now - 96 * H, createdAt: now - 100 * H, events: [], refundedPaise: 0, ...extra,
});
writeFileSync(join(DATA, 'expert_bookings.json'), JSON.stringify({ bookings: [
  booking('eb_a1', 'm_asha', 'eligible', 80000),
  booking('eb_a2', 'm_asha', 'eligible', 40000),
  booking('eb_a3', 'm_asha', 'paid', 80000, { payoutPaidAt: now - 10 * 24 * H, payoutReference: 'OLD1' }),
  booking('eb_a4', 'm_asha', 'pending', 20000),
  booking('eb_n1', 'm_noupi', 'eligible', 16000),
] }));

const child = spawn(process.execPath, [join(ROOT, 'gateway', 'server.js')], {
  cwd: ROOT,
  env: {
    ...process.env,
    VWP_SERVICES: 'none', VWP_DATA_DIR: DATA,
    GATEWAY_PORT: String(PORT), PORT: String(PORT), HOST: '127.0.0.1',
    VWP_ADMIN_USER: ADMIN_USER, VWP_ADMIN_PASSWORD: ADMIN_PASSWORD, VWP_ADMIN_ACCOUNTS: '',
    VWP_SETTLE_SWEEP_MS: '86400000', VWP_PAYOUT_MODE: 'manual', VWP_STATE_SYNC: 'off',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let boot = '';
child.stdout.on('data', (d) => { boot += d; });
child.stderr.on('data', (d) => { boot += d; });
const done = (code) => { child.kill('SIGTERM'); process.exit(code); };

let up = false;
for (const until = Date.now() + 30000; Date.now() < until && !up;) {
  try { up = (await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(1500) })).ok; } catch { /* not yet */ }
  if (!up) await sleep(250);
}
if (!up) { console.log(`\n  the gateway did not come up on ${PORT}.\n${boot}`); done(1); }

let jar = '';
async function call(method, path, body, { anon = false } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method, redirect: 'manual',
    headers: { 'content-type': 'application/json', ...(!anon && jar ? { cookie: jar } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const set = res.headers.getSetCookie?.() ?? [];
  if (!anon && set.length) jar = set.map((c) => c.split(';')[0]).join('; ');
  const text = await res.text();
  let data = text; try { data = JSON.parse(text); } catch { /* csv */ }
  return { status: res.status, data, headers: res.headers };
}

try {
  console.log('\n\x1b[1mADMIN → PAYOUTS\x1b[0m\n  ─────────────────────────────────────────────');
  ok('a signed-out caller is refused the summary', (await call('GET', '/api/admin/payouts/mentors', undefined, { anon: true })).status === 401);
  ok('a signed-out caller is refused the CSV', (await call('GET', '/api/admin/payouts/history.csv', undefined, { anon: true })).status === 401);
  ok('a signed-out caller cannot record a payment',
    (await call('POST', '/api/admin/payouts/mentor/m_asha/pay', { reference: 'X', paidBy: 'Y' }, { anon: true })).status === 401);

  const login = await call('POST', '/api/auth/admin/login', { user: ADMIN_USER, password: ADMIN_PASSWORD });
  if (!ok('an administrator signs in', login.status === 200, `status ${login.status}`)) done(1);

  let s = await call('GET', '/api/admin/payouts/mentors');
  ok('the summary answers', s.status === 200, JSON.stringify(s.data).slice(0, 200));
  const byId = (id) => s.data.mentors.find((m) => m.mentorId === id);
  const asha = byId('m_asha');
  ok('Asha is owed ₹1,200 over two sessions', asha?.owedPaise === 120000 && asha?.owedCount === 2, JSON.stringify(asha));
  ok('her UPI id and account name come through whole', asha?.upiId === 'asha.rao@okicici' && asha?.holderName === 'Asha Rao');
  ok('her pending and paid totals are separate', asha?.pendingPaise === 20000 && asha?.paidPaise === 80000 && asha?.paidCount === 1);
  ok('a mentor owed money with no UPI id is flagged', byId('m_noupi')?.upiId === '' && s.data.totals.missingUpi === 1);
  ok('a mentor with a UPI id and nothing owed is still listed', byId('m_ready')?.owedPaise === 0 && byId('m_ready')?.upiId === 'ravi@ybl');
  ok('totals add up', s.data.totals.owedPaise === 136000 && s.data.totals.mentorsOwed === 2);
  ok('the payout mode is manual', s.data.payoutMode === 'manual');

  let r = await call('POST', '/api/admin/payouts/mentor/m_asha/pay', { paidBy: 'Abhishek' });
  ok('no reference → refused', r.status === 400 && r.data.error === 'reference_required');
  r = await call('POST', '/api/admin/payouts/mentor/m_asha/pay', { reference: '4271' });
  ok('no team member → refused', r.status === 400 && r.data.error === 'paid_by_required');
  r = await call('POST', '/api/admin/payouts/mentor/m_asha/pay', { reference: '4271', paidBy: 'Abhishek', expectedPaise: 80000 });
  ok('a stale amount → refused with the real total', r.status === 409 && r.data.error === 'amount_changed' && r.data.totalPaise === 120000);

  r = await call('POST', '/api/admin/payouts/mentor/m_asha/pay',
    { reference: '=4271UTR', paidBy: 'Abhishek', bookingIds: ['eb_a1', 'eb_a2'], expectedPaise: 120000 });
  ok('pay-all records both sessions', r.status === 200 && r.data.paid.length === 2 && r.data.paidPaise === 120000, JSON.stringify(r.data));
  const batch = r.data.batchId;

  r = await call('POST', '/api/admin/payouts/mentor/m_asha/pay', { reference: 'again', paidBy: 'Abhishek' });
  ok('a second press finds nothing due', r.status === 409 && r.data.error === 'nothing_due');

  s = await call('GET', '/api/admin/payouts/mentors');
  const after = s.data.mentors.find((m) => m.mentorId === 'm_asha');
  ok('Asha now owes nothing and has ₹2,000 paid', after.owedPaise === 0 && after.paidPaise === 200000 && after.paidCount === 3);

  const csv = await call('GET', '/api/admin/payouts/history.csv');
  ok('the CSV downloads as a file', csv.status === 200 && /text\/csv/.test(csv.headers.get('content-type')) && /attachment/.test(csv.headers.get('content-disposition')));
  const lines = String(csv.data).trim().split(/\r\n/);
  ok('one header and three paid rows', lines.length === 4, `${lines.length} lines`);
  ok('the rows carry the reference, payer and batch',
    lines.filter((l) => l.includes('"Abhishek"') && l.includes(batch)).length === 2);
  ok('a reference starting with = cannot become a formula', lines.some((l) => l.includes(`"'=4271UTR"`)));

  const nf = await call('POST', '/api/admin/payouts/mentor/m_ready/pay', { reference: 'Z', paidBy: 'Abhishek' });
  ok('a mentor with nothing due cannot be "paid"', nf.status === 409 && nf.data.error === 'nothing_due');
} catch (err) {
  fail += 1; console.log(`  \x1b[31m✗\x1b[0m threw: ${err.stack}`);
}

console.log(`\n  ${pass} passed, ${fail} failed\n`);
if (fail) console.log(boot.split('\n').slice(-30).join('\n'));
done(fail ? 1 : 0);

/* ─────────────────────────────────────────────────────────────────────────
   Remove the mentor profiles the test harness left behind.

   `Priya Raman`, `Paid Mentor`, `Slot Mentor`, `Live Mentor` — these are
   fixtures. They are created by scripts/test-booking-flow.js and its
   siblings, which are supposed to run against a throwaway VWP_DATA_DIR and
   at some point ran against the real one instead. They then sit in the
   registry looking like applications, and a founder browsing mentors sees
   them.

   Deleting the rows in mentors.json is the obvious move and the wrong one on
   its own. Each fixture also has a credential, live sessions, bookings, a
   message thread, notifications and sometimes payout details. Removing the
   mentor and leaving those behind gives you a booking whose mentor does not
   exist, which is a worse state than the one you started in: the registry
   looks clean and the console throws.

   So this walks the whole graph.

   ── how a fixture is recognised ──────────────────────────────────────────

   By its email address ending in `@example.com`, and by nothing else.

   Not by name — a real Priya Raman may sign up tomorrow. Not by a `seed`
   flag, because the test scripts do not set one; they go through the same
   registration route a person does, which is what makes them useful tests
   and what makes them indistinguishable here by any other means.

   `example.com` is reserved by RFC 2606 precisely so it can never be
   somebody's real address. That makes it the one marker that cannot have a
   false positive.

     node scripts/purge-fixtures.js            what it WOULD do
     node scripts/purge-fixtures.js --apply    do it

   ⚠ STOP THE GATEWAY FIRST. It reads these files at boot and writes them
     back whole. A purge applied underneath a running server is overwritten
     the next time anybody books anything.
   ───────────────────────────────────────────────────────────────────────── */

import { existsSync, readFileSync, writeFileSync, mkdirSync, cpSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(import.meta.url);
const ROOT = join(HERE.slice(0, HERE.lastIndexOf('/')), '..');
const DATA = process.env.VWP_DATA_DIR || join(ROOT, 'data');

const APPLY = process.argv.includes('--apply');

/* Anything else that should go with them, named explicitly.

   Deliberately by id and never by a pattern. `example.com` is a marker that
   cannot be somebody's real address; "the account called asdfghjk" is a
   judgement, and a judgement encoded as a regex in a delete script is how a
   real person's profile disappears six months from now because their company
   was called Test Labs.

     node scripts/purge-fixtures.js --also=mmssh...,mmssi...  */
const ALSO = new Set(
  (process.argv.find((a) => a.startsWith('--also=')) || '')
    .slice('--also='.length).split(',').map((s) => s.trim()).filter(Boolean),
);

const read = (name) => {
  const p = join(DATA, name);
  if (!existsSync(p)) return null;
  try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; }
};
const write = (name, value) => {
  writeFileSync(join(DATA, name), `${JSON.stringify(value, null, 2)}\n`);
};

const plan = [];
const record = (file, what, before, after) => {
  if (before !== after) plan.push({ file, what, removed: before - after, left: after });
};

/* ── who is going ──────────────────────────────────────────────────────── */

const mentors = read('mentors.json');
if (!Array.isArray(mentors)) {
  console.log(`\n  No mentors.json under ${DATA} — nothing to do.\n`);
  process.exit(0);
}

const isFixture = (m) => String(m?.email ?? '').trim().toLowerCase().endsWith('@example.com')
  || ALSO.has(String(m?.id ?? ''));
const doomed = mentors.filter(isFixture);
const ids = new Set(doomed.map((m) => m.id));

const missed = [...ALSO].filter((id) => !mentors.some((m) => m.id === id));
if (missed.length) {
  console.log(`\n  ⚠ --also named ${missed.length} id(s) that are not in the registry: ${missed.join(', ')}`);
}

if (!doomed.length) {
  console.log('\n  No fixture mentors in the registry. Nothing to do.\n');
  process.exit(0);
}

console.log(`\n  ${APPLY ? 'Purging' : 'Would purge'} ${doomed.length} fixture mentor${doomed.length === 1 ? '' : 's'}`);
console.log('  ─────────────────────────────────────────────');
const byName = {};
for (const m of doomed) byName[m.name] = (byName[m.name] ?? 0) + 1;
for (const [name, n] of Object.entries(byName).sort((a, b) => b[1] - a[1])) {
  console.log(`  ${String(n).padStart(4)} × ${name}`);
}

const keeping = mentors.filter((m) => !isFixture(m));
console.log(`\n  Keeping ${keeping.length}: ${keeping.map((m) => m.name).join(', ') || '(none)'}`);

/* Anything that mentions one of these ids anywhere inside it goes too. Used
   for the records whose link to a mentor is not a top-level field. */
const mentions = (row) => {
  const s = JSON.stringify(row);
  for (const id of ids) if (s.includes(id)) return true;
  return false;
};

/* ── the cascade ───────────────────────────────────────────────────────── */

const next = {};

next['mentors.json'] = keeping;
record('mentors.json', 'mentors', mentors.length, keeping.length);

const creds = read('credentials.json');
if (creds?.mentors) {
  const before = Object.keys(creds.mentors).length;
  creds.mentors = Object.fromEntries(
    Object.entries(creds.mentors).filter(([, c]) => !ids.has(c?.mentorId)),
  );
  next['credentials.json'] = creds;
  record('credentials.json', 'credentials', before, Object.keys(creds.mentors).length);
}

const sessions = read('sessions.json');
if (Array.isArray(sessions)) {
  const kept = sessions.filter((s) => !(s?.role === 'mentor' && ids.has(s?.sub)));
  next['sessions.json'] = kept;
  record('sessions.json', 'sessions', sessions.length, kept.length);
}

const bookings = read('expert_bookings.json');
if (Array.isArray(bookings?.bookings)) {
  const before = bookings.bookings.length;
  const kept = bookings.bookings.filter((b) => !ids.has(b?.mentorId));
  bookings.bookings = kept;
  next['expert_bookings.json'] = bookings;
  record('expert_bookings.json', 'bookings', before, kept.length);
}

const threads = read('threads.json');
if (Array.isArray(threads)) {
  const kept = threads.filter((t) => !ids.has(t?.mentorId));
  next['threads.json'] = kept;
  record('threads.json', 'threads', threads.length, kept.length);
}

const notes = read('notifications.json');
if (Array.isArray(notes?.items)) {
  /* Both directions: what a fixture was told, and what a founder was told
     ABOUT a fixture. The second only shows up inside the body, which is why
     this one is a deep match rather than a field check. */
  const kept = notes.items.filter((n) => !mentions(n));
  const before = notes.items.length;
  notes.items = kept;
  next['notifications.json'] = notes;
  record('notifications.json', 'notifications', before, kept.length);
}

/* ── the ledger ──────────────────────────────────────────────────────────
   Purging a fixture mentor has to take their money records with them, or the
   admin console keeps showing payouts owed to somebody who does not exist and
   the totals never balance again.

   Keyed by mentor where the row has one and by booking where it does not — a
   refund names a booking, not a mentor, so the set of bookings being removed
   above is what decides. */
const goneBookings = new Set(
  (read('expert_bookings.json')?.bookings ?? []).filter((b) => ids.has(b?.mentorId)).map((b) => b.id),
);

for (const [file, key] of [['payments.json', 'payments'], ['payouts.json', 'payouts'], ['refunds.json', 'refunds']]) {
  const doc = read(file);
  if (!Array.isArray(doc?.rows)) continue;
  const before = doc.rows.length;
  doc.rows = doc.rows.filter((r) => !ids.has(r?.mentorId) && !goneBookings.has(r?.bookingId));
  next[file] = doc;
  record(file, key, before, doc.rows.length);
}

const ledgerAudit = read('money_audit.json');
if (Array.isArray(ledgerAudit?.rows)) {
  const before = ledgerAudit.rows.length;
  ledgerAudit.rows = ledgerAudit.rows.filter((r) => !goneBookings.has(r?.bookingId));
  next['money_audit.json'] = ledgerAudit;
  record('money_audit.json', 'audit lines', before, ledgerAudit.rows.length);
}

const payoutAccounts = read('payout_accounts.json');
if (payoutAccounts?.mentors) {
  const before = Object.keys(payoutAccounts.mentors).length;
  payoutAccounts.mentors = Object.fromEntries(
    Object.entries(payoutAccounts.mentors).filter(([id]) => !ids.has(id)),
  );
  next['payout_accounts.json'] = payoutAccounts;
  record('payout_accounts.json', 'payout accounts', before, Object.keys(payoutAccounts.mentors).length);
}

const payouts = read('mentor_payouts.json');
if (payouts?.mentors) {
  const before = Object.keys(payouts.mentors).length;
  payouts.mentors = Object.fromEntries(
    Object.entries(payouts.mentors).filter(([id]) => !ids.has(id)),
  );
  next['mentor_payouts.json'] = payouts;
  record('mentor_payouts.json', 'payout details', before, Object.keys(payouts.mentors).length);
}

const meetings = read('meetings.json');
if (Array.isArray(meetings)) {
  const kept = meetings.filter((m) => !ids.has(m?.mentorId));
  next['meetings.json'] = kept;
  record('meetings.json', 'meetings', meetings.length, kept.length);
}

/* ── report ────────────────────────────────────────────────────────────── */

console.log('\n  The cascade');
console.log('  ─────────────────────────────────────────────');
for (const p of plan) {
  console.log(`  ${p.file.padEnd(24)} −${String(p.removed).padStart(3)} ${p.what}, ${p.left} left`);
}

if (!APPLY) {
  console.log('\n  ─────────────────────────────────────────────');
  console.log('  Nothing was written. Stop the gateway, then run:');
  console.log('    node scripts/purge-fixtures.js --apply\n');
  process.exit(0);
}

/* ── write, behind a backup ────────────────────────────────────────────── */

const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const backup = join(ROOT, `_backup-purge-${stamp}`);
mkdirSync(backup, { recursive: true });
cpSync(DATA, join(backup, 'data'), { recursive: true });

for (const [name, value] of Object.entries(next)) write(name, value);

console.log('\n  ─────────────────────────────────────────────');
console.log(`  Written. The whole of data/ was copied to ${backup.slice(ROOT.length + 1)}/ first.`);
console.log('  Start the gateway and the registry is clean.\n');

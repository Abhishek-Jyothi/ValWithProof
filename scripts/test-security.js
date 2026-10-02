/* ─────────────────────────────────────────────────────────────────────────
   The security layer that protects a founder's idea — tested over real HTTP.

   Seven promises, in the order a founder meets them:

     ROLES        the Experts engine is not open to strangers any more, and
                  one founder's pitches and briefs never reach another
     VERIFIED     a mentor nobody has approved cannot browse ideas
     NDA          a mentor reads an idea, a brief or a room only after signing
                  the agreement AND confirming it for that founder
     PRIVATE      the founder's email waits for a confirmed meeting, and a
                  forwarded room link does not carry the founder's material
     RECORDS      every confirmation and opening lands in a hash-chained log
                  the founder can read, and a tampered line is detected
     REPORTS      founders and mentors can report each other, once per
                  complaint, and hear back when it is worked
     SUSPENSION   an administrator can suspend a mentor: hidden, signed out,
                  and every upcoming session called off — and reinstate them

     node scripts/test-security.js --boot

   Exits non-zero on the first failure.
   ───────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const BOOT = process.argv.includes('--boot');
const PORT = Number(process.env.PORT || (BOOT ? 8141 : 8080));
const BASE = `http://127.0.0.1:${PORT}`;

let passed = 0;
const failures = [];
const ok = (label, cond, detail = '') => {
  if (cond) { passed += 1; console.log(`  ✓ ${label}`); return true; }
  failures.push(`${label}${detail ? ` — ${detail}` : ''}`);
  console.log(`  ✗ ${label}${detail ? `\n      ${detail}` : ''}`);
  return false;
};
const head = (t) => console.log(`\n  ${t}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* One cookie jar per person. Only the shared session cookie is kept — it is
   the one every route honours for its own role. */
const jars = new Map();
async function call(who, method, path, body, headers = {}) {
  const jar = who ? jars.get(who) ?? '' : '';
  const res = await fetch(BASE + path, {
    method,
    headers: {
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(jar ? { cookie: jar } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'manual',
  });
  for (const c of res.headers.getSetCookie?.() ?? []) {
    const bit = c.split(';')[0];
    if (who && bit.startsWith('vwp_sess=')) jars.set(who, bit);
  }
  const text = await res.text();
  let data = null;
  if (text) { try { data = JSON.parse(text); } catch { data = text; } }
  return { status: res.status, data, headers: res.headers };
}
const brief = (r) => `HTTP ${r.status} ${JSON.stringify(r.data).slice(0, 180)}`;

const dayAt = (n) => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

async function waitForBoot(ms = 25000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try {
      const r = await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(1500) });
      if (r.ok) return true;
    } catch { /* not yet */ }
    await sleep(250);
  }
  return false;
}

/* ═══════════════════════════════════════════════ the log, in isolation ══
   Tampering is only observable on the store itself, so the chain is checked
   here against the memory driver, in this process, before anything boots. */
async function unit() {
  head('THE LOG — a hash chain that notices an edit');
  process.env.VWP_STORE = 'memory';
  const sec = await import('../gateway/security.js');
  const store = await import('../gateway/money/store.js');

  for (let i = 0; i < 4; i += 1) {
    await sec.record({ actor: { role: 'mentor', sub: 'm1', name: 'M' }, action: 'idea.read', target: { kind: 'idea', id: `i${i}` }, founderId: 'f1' });
  }
  const clean = await sec.verifyAudit();
  ok('four appended lines verify', clean.ok && clean.checked === 4, JSON.stringify(clean));

  const once1 = await sec.record({ actor: { role: 'mentor', sub: 'm1' }, action: 'meeting.opened', target: { kind: 'meeting', id: 'x' }, once: 60_000 });
  const once2 = await sec.record({ actor: { role: 'mentor', sub: 'm1' }, action: 'meeting.opened', target: { kind: 'meeting', id: 'x' }, once: 60_000 });
  ok('a polled event is written once per window', Boolean(once1) && once2 === null);

  const live = await store.readJson('security_audit', {});
  live.entries[1].meta = { edited: true };
  const tampered = await sec.verifyAudit();
  ok('editing a line breaks the chain at that line', !tampered.ok && tampered.brokenAt === 2, JSON.stringify(tampered));

  head('THE NDA — versioned, scoped, idempotent');
  await ok('a room cannot be confirmed before the agreement is signed',
    await sec.signNda('m9', { scope: 'room:mt-1' }).then(() => false, (e) => e.code === 'NDA_REQUIRED'));
  await ok('an outdated version is refused',
    await sec.signNda('m9', { version: '1999-01-01' }).then(() => false, (e) => e.code === 'VERSION_CHANGED'));
  const first = await sec.signNda('m9', {});
  const again = await sec.signNda('m9', {});
  ok('signing twice returns the first signature', again.replayed && again.signature.id === first.signature.id);
  ok('the synchronous cache knows', sec.platformSignedSync('m9'));
  await sec.signNda('m9', { scope: 'room:mt-1' });
  ok('a room confirmation counts only for that room',
    await sec.hasScopeNda('m9', 'room:mt-1') && !await sec.hasScopeNda('m9', 'room:mt-2'));
  ok('a scope with a path in it is not a scope', !sec.validScope('room:../../etc'));

  head('THE PROXY POLICY');
  const d = (m, p, role) => sec.expertsProxyDecision(m, p, role ? { role, sub: 'x' } : null);
  ok('the engine UI stays public', d('GET', '/f/experts/js/app.js', null) === null);
  ok('health stays public', d('GET', '/f/experts/api/health', null) === null);
  ok('a stranger cannot read bookings', d('GET', '/f/experts/api/bookings', null)?.status === 401);
  ok('a founder cannot delete a mentor', d('DELETE', '/f/experts/api/mentors/m1', 'founder')?.status === 403);
  ok('a founder cannot read the engine’s shared inbox', d('GET', '/f/experts/api/threads', 'founder')?.status === 403);
  ok('an investor cannot run the founder matcher', d('POST', '/f/experts/api/match', 'investor')?.status === 403);
  ok('a founder can', d('POST', '/f/experts/api/match', 'founder') === null);

  const v = sec.verificationOf({ status: 'active', idVerified: true });
  ok('the badge says only what was checked', v.label === 'ID verified' && v.level === 'partial', v.label);
  ok('and says so when nothing was', sec.verificationOf({}).label === 'Verification in progress');
  delete process.env.VWP_STORE;
}

/* ═════════════════════════════════════════════════════════ over HTTP ══ */
async function run() {
  const stamp = Math.random().toString(36).slice(2, 8);
  const MEET = 'https://meet.google.com/abc-defg-hij';

  head('HEADERS AND THE ENGINE DOOR');
  const anonState = await call(null, 'GET', '/f/experts/api/state');
  ok('a stranger cannot read the engine state (every founder’s bookings)', anonState.status === 401, brief(anonState));
  ok('responses refuse to be framed by another site', anonState.headers.get('x-frame-options') === 'SAMEORIGIN');
  ok('and keep room URLs out of other sites’ Referer',
    anonState.headers.get('referrer-policy') === 'strict-origin-when-cross-origin');
  const anonDel = await call(null, 'DELETE', '/f/experts/api/mentors/whatever');
  ok('a stranger cannot delete engine mentors', anonDel.status === 401, brief(anonDel));

  head('SETUP');
  const adm = await call('a', 'POST', '/api/auth/admin/login', {
    user: process.env.VWP_ADMIN_USER || '000001', password: process.env.VWP_ADMIN_PASS || '15081947',
  });
  ok('an administrator signs in', adm.status === 200, brief(adm));

  const avail = { [dayAt(2)]: [7, 8, 9], [dayAt(3)]: [7, 8] };
  const reg = await call('m', 'POST', '/api/auth/mentor/register', {
    name: 'Nadia Sec', email: `nadia.${stamp}@example.test`, password: 'mentor-pass-1234',
    occupation: 'Operator', company: 'Northwind', band: '6-9 yrs', expertise: ['Growth'], domains: ['SaaS'],
    meetLink: MEET,
    /* New mentors now start on Paid; this suite books the free path. */
    priceMode: 'free', sessionPriceInr: 0,
  });
  ok('a mentor applies', reg.status === 201 || reg.status === 200, brief(reg));
  const mentorId = reg.data?.mentor?.id;

  const regF = await call('f', 'POST', '/api/auth/founder/register', {
    name: 'Farah Founder', email: `farah.${stamp}@example.test`, password: 'founder-pass-1234',
  });
  ok('a founder signs up', regF.status === 201 || regF.status === 200, brief(regF));
  const founderId = regF.data?.founderId ?? regF.data?.founder?.id ?? regF.data?.user?.id;
  const regG = await call('g', 'POST', '/api/auth/founder/register', {
    name: 'Gopal Other', email: `gopal.${stamp}@example.test`, password: 'founder-pass-1234',
  });
  ok('a second founder signs up', regG.status === 201 || regG.status === 200, brief(regG));

  head('VERIFIED — an unapproved mentor reads nothing');
  const idea = await call('f', 'POST', '/api/idea', {
    idea: `Stealth idea ${stamp}: a ledger for village co-operatives that settles dairy payments daily.`,
  });
  ok('the founder writes an idea', idea.status === 200 || idea.status === 201, brief(idea));
  const mineIdeas = await call('f', 'GET', '/api/ideas');
  const ideaId = mineIdeas.data?.ideas?.[0]?.id;
  const opened = await call('f', 'PATCH', `/api/ideas/${ideaId}`, { open: true });
  ok('and opens it to mentors', opened.status === 200 && opened.data?.idea?.open === true, brief(opened));

  const pendingBrowse = await call('m', 'GET', '/api/ideas/browse');
  ok('a pending mentor is refused Browse founder ideas', pendingBrowse.status === 403
    && pendingBrowse.data?.error === 'not_verified', brief(pendingBrowse));

  const pendingFounders = await call('m', 'GET', '/api/founders/browse');
  ok('a pending mentor is refused Browse founders', pendingFounders.status === 403, brief(pendingFounders));
  const founderAsks = await call('f', 'GET', '/api/founders/browse');
  ok('a founder cannot list founders', founderAsks.status === 403, brief(founderAsks));

  const act = await call('a', 'PATCH', `/api/mentors/${mentorId}`, { status: 'active', idVerified: true });
  ok('the administrator approves them', act.status === 200, brief(act));
  await call('m', 'PATCH', `/api/mentors/${mentorId}`, { avail, meetLink: MEET });

  head('NDA — the agreement first');
  const unsignedBrowse = await call('m', 'GET', '/api/ideas/browse');
  ok('an approved mentor who has not signed is asked to (428)', unsignedBrowse.status === 428
    && unsignedBrowse.data?.error === 'nda_required', brief(unsignedBrowse));

  const doc = await call('m', 'GET', '/api/security/nda');
  ok('the agreement is served with its version', doc.status === 200 && doc.data?.document?.clauses?.length >= 5
    && doc.data?.signed === false, brief(doc));
  const founderSign = await call('f', 'POST', '/api/security/nda/sign', {});
  ok('a founder cannot sign the mentor agreement', founderSign.status === 403, brief(founderSign));
  const stale = await call('m', 'POST', '/api/security/nda/sign', { version: '2001-01-01' });
  ok('signing a version that is not current is refused with the new text', stale.status === 409
    && Boolean(stale.data?.document), brief(stale));
  const scopeFirst = await call('m', 'POST', '/api/security/nda/sign', { scope: `idea:${ideaId}` });
  ok('confirming for an idea before signing the agreement is refused', scopeFirst.status === 428, brief(scopeFirst));
  const signed = await call('m', 'POST', '/api/security/nda/sign', { version: doc.data?.version });
  ok('the mentor signs', signed.status === 201, brief(signed));
  const bad = await call('m', 'POST', '/api/security/nda/sign', { scope: 'room:../../x' });
  ok('a malformed scope is refused', bad.status === 400, brief(bad));
  const notMine = await call('m', 'POST', '/api/security/nda/sign', { scope: 'room:mt-not-a-real-room' });
  ok('a room that is not theirs cannot be confirmed', notMine.status === 404, brief(notMine));

  head('BROWSE FOUNDERS — who a verified mentor can find');
  const fl = await call('m', 'GET', '/api/founders/browse');
  const farah = fl.data?.founders?.find((x) => x.name === 'Farah Founder');
  ok('the catalog answers a verified mentor', fl.status === 200 && Array.isArray(fl.data?.founders), brief(fl));
  ok('a founder with an open idea is listed, with that idea', Boolean(farah) && farah.ideas?.some((i) => i.id === ideaId), brief(fl));
  ok('a founder with no open idea and no dealings is not', !fl.data?.founders?.some((x) => x.name === 'Gopal Other'));
  ok('no email or phone rides along', !JSON.stringify(fl.data ?? {}).includes('@example.test'));

  head('PAID BY DEFAULT — a new mentor starts on Paid');
  const fresh = await call('n', 'POST', '/api/auth/mentor/register', {
    name: 'Neha New', email: `neha.${stamp}@example.test`, password: 'mentor-pass-1234',
  });
  ok('a new mentor with no price chosen is Paid at ₹2,000', fresh.data?.mentor?.priceMode === 'paid'
    && fresh.data?.mentor?.sessionPriceInr === 2000, brief(fresh));
  ok('one who chose Free stays Free', reg.data?.mentor?.priceMode === 'free');

  head('NDA — an idea opens under it');
  const browse = await call('m', 'GET', '/api/ideas/browse');
  const row = browse.data?.ideas?.find((r) => r.id === ideaId);
  ok('the idea is listed with its title', browse.status === 200 && Boolean(row?.title), brief(browse));
  ok('but not its text', row && row.text === '' && row.locked === true, JSON.stringify(row).slice(0, 160));
  const offerEarly = await call('m', 'POST', `/api/ideas/${ideaId}/offer`, { note: 'hi' });
  ok('an offer on an unread idea is refused', offerEarly.status === 428, brief(offerEarly));
  const read = await call('m', 'POST', `/api/ideas/${ideaId}/view`);
  ok('"Read it" confirms the NDA and returns the text', read.status === 200
    && String(read.data?.text).includes(stamp) && read.data?.nda?.signed === true, brief(read));
  const browse2 = await call('m', 'GET', '/api/ideas/browse');
  ok('after which the list carries the text', browse2.data?.ideas?.find((r) => r.id === ideaId)?.text?.includes(stamp));
  const offer = await call('m', 'POST', `/api/ideas/${ideaId}/offer`, { note: 'Happy to help' });
  ok('and the mentor may offer', offer.status === 201 || offer.status === 200, brief(offer));

  head('RECORDS — the founder sees who read it');
  const act1 = await call('f', 'GET', '/api/security/activity');
  const actions = (act1.data?.activity ?? []).map((e) => e.action);
  ok('the founder’s record shows the confirmation and the read',
    actions.includes('nda.confirmed') && actions.includes('idea.read'), JSON.stringify(actions));
  ok('without the mentor’s connection details', (act1.data?.activity ?? []).every((e) => e.ip === undefined));
  const otherAct = await call('g', 'GET', '/api/security/activity');
  ok('another founder sees none of it', (otherAct.data?.activity ?? []).length === 0, brief(otherAct));

  head('TRUST CARD — what the founder profile page shows');
  const trust = await call('f', 'GET', `/api/security/trust/${mentorId}`);
  ok('the card reports the real verification', trust.status === 200
    && trust.data?.verification?.label === 'ID verified', brief(trust));
  ok('and that the mentor signed the NDA', trust.data?.nda?.signed === true && trust.data?.nda?.signedAt > 0);

  head('PRIVATE — a booking brief waits for the NDA');
  const book = await call('f', 'POST', '/f/experts/api/bookings', {
    mentorId, topic: 'Growth', goal: `Secret plan ${stamp}: pricing for the co-op pilot`,
    options: [{ date: dayAt(2), utcHour: 7 }],
  });
  ok('the founder requests a session', book.status === 201, brief(book));
  const bookingId = book.data?.id;
  const book2 = await call('f', 'POST', '/f/experts/api/bookings', {
    mentorId, topic: 'Hiring', goal: `Second secret ${stamp}`, options: [{ date: dayAt(3), utcHour: 8 }],
  });
  const bookingId2 = book2.data?.id;

  const queue = await call('m', 'GET', '/api/mentor/bookings');
  const q1 = queue.data?.bookings?.find((b) => b.id === bookingId);
  ok('the mentor sees the request', Boolean(q1), brief(queue));
  ok('without the brief', q1?.goal === '' && q1?.briefLocked === true, JSON.stringify(q1).slice(0, 200));
  ok('and without the founder’s email', q1?.founderEmail === '');

  const rawEngine = await call('m', 'GET', '/f/experts/api/bookings', undefined, { 'x-vwp-role': 'mentor' });
  ok('the engine route gives a mentor only their own rows, briefs withheld',
    rawEngine.status === 200 && Array.isArray(rawEngine.data)
      && rawEngine.data.every((b) => b.mentorId === mentorId && b.goal === ''), brief(rawEngine));

  const acceptEarly = await call('m', 'POST', `/api/mentor/bookings/${bookingId}/confirm`, { slot: { date: dayAt(2), utcHour: 7 } });
  ok('accepting before confirming the NDA is refused (428)', acceptEarly.status === 428, brief(acceptEarly));

  const sign1 = await call('m', 'POST', '/api/security/nda/sign', { scope: `room:${q1?.roomId}` });
  ok('the mentor confirms the NDA for this booking', sign1.status === 201, brief(sign1));
  const queue2 = await call('m', 'GET', '/api/mentor/bookings');
  const q1b = queue2.data?.bookings?.find((b) => b.id === bookingId);
  const q2b = queue2.data?.bookings?.find((b) => b.id === bookingId2);
  ok('and now reads that brief', q1b?.goal?.includes(stamp), JSON.stringify(q1b).slice(0, 160));
  ok('but only that one', q2b?.goal === '', JSON.stringify(q2b).slice(0, 160));
  ok('the email still waits for the meeting to be agreed', q1b?.founderEmail === '');

  const accept = await call('m', 'POST', `/api/mentor/bookings/${bookingId}/confirm`, { slot: { date: dayAt(2), utcHour: 7 } });
  ok('the mentor accepts', accept.status === 200 || accept.status === 201, brief(accept));
  const queue3 = await call('m', 'GET', '/api/mentor/bookings');
  ok('once confirmed, the founder’s email is shared',
    queue3.data?.bookings?.find((b) => b.id === bookingId)?.founderEmail?.includes('farah.'));

  head('PRIVATE — the room');
  const roomId = q1?.roomId;
  const room2 = q2b?.roomId;
  const mRoom = await call('m', 'GET', `/api/meetings/${encodeURIComponent(room2)}`, undefined, { referer: `${BASE}/meeting?id=${room2}&role=mentor` });
  ok('an unconfirmed room opens without the founder’s material', mRoom.status === 200
    && mRoom.data?.meeting?.redacted === 'nda' && mRoom.data?.meeting?.goal === ''
    && mRoom.data?.meeting?.nda?.signed === false, brief(mRoom));
  const mWrite = await call('m', 'POST', `/api/meetings/${encodeURIComponent(room2)}/chat`, { by: 'mentor', text: 'hello' },
    { referer: `${BASE}/meeting?id=${room2}&role=mentor` });
  ok('and the mentor cannot write in it yet', mWrite.status === 428, brief(mWrite));
  const mJoin = await call('m', 'POST', `/api/meetings/${encodeURIComponent(room2)}/join`, undefined,
    { referer: `${BASE}/meeting?id=${room2}&role=mentor` });
  ok('or join the call from it', mJoin.status === 428, brief(mJoin));

  const mRoom1 = await call('m', 'GET', `/api/meetings/${encodeURIComponent(roomId)}`, undefined, { referer: `${BASE}/meeting?id=${roomId}&role=mentor` });
  ok('the confirmed room opens in full', mRoom1.status === 200 && !mRoom1.data?.meeting?.redacted
    && String(mRoom1.data?.meeting?.goal).includes(stamp), brief(mRoom1));
  const fRoom = await call('f', 'GET', `/api/meetings/${encodeURIComponent(roomId)}`, undefined, { referer: `${BASE}/meeting?id=${roomId}&role=founder` });
  ok('the founder sees that the mentor confirmed, and when', fRoom.data?.meeting?.nda?.signed === true
    && fRoom.data?.meeting?.nda?.signedAt > 0, brief(fRoom));
  const anonRoom = await call(null, 'GET', `/api/meetings/${encodeURIComponent(roomId)}`);
  ok('a forwarded link opens the room but not the founder’s brief', anonRoom.status === 200
    && anonRoom.data?.meeting?.redacted === 'sign_in' && anonRoom.data?.meeting?.goal === '', brief(anonRoom));
  const anonChat = await call(null, 'POST', `/api/meetings/${encodeURIComponent(roomId)}/chat`, { by: 'founder', text: 'x' });
  ok('and cannot post into it', anonChat.status === 401, brief(anonChat));

  /* A file in the room follows the room's rule. */
  const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const up = await call('f', 'POST', '/api/files', { name: 'deck.png', dataUrl: PNG },
    { referer: `${BASE}/meeting?id=${roomId}&role=founder` });
  const fileId = up.data?.files?.[0]?.id;
  if (fileId) {
    await call('f', 'POST', `/api/meetings/${encodeURIComponent(roomId)}/chat`,
      { by: 'founder', text: 'deck', files: [{ id: fileId }] }, { referer: `${BASE}/meeting?id=${roomId}&role=founder` });
    const anonFile = await call(null, 'GET', `/api/files/${fileId}?meeting=${encodeURIComponent(roomId)}`);
    ok('a link holder cannot download a file from a founder’s room', anonFile.status === 404, `HTTP ${anonFile.status}`);
    const mFile = await call('m', 'GET', `/api/files/${fileId}?meeting=${encodeURIComponent(roomId)}`, undefined,
      { referer: `${BASE}/meeting?id=${roomId}&role=mentor` });
    ok('the mentor who confirmed the NDA can', mFile.status === 200, `HTTP ${mFile.status}`);
  } else {
    ok('a founder can attach a file to test with', false, brief(up));
  }
  await call('i', 'POST', '/api/auth/investor/register', {
    name: 'Ivy Investor', email: `ivy.${stamp}@example.test`, password: 'investor-pass-1234', firm: 'Fund',
  });
  const inv = await call('i', 'GET', `/api/meetings/${encodeURIComponent(roomId)}`, undefined,
    { 'x-vwp-role': 'investor' });
  ok('a session of another role is treated as a link holder', inv.data?.meeting?.redacted === 'sign_in', brief(inv));

  const hijack = await call('g', 'POST', '/api/meetings', { id: roomId, mentorId: 'someone-else' });
  ok('another founder cannot upsert somebody else’s room', hijack.status === 403, brief(hijack));
  const repoint = await call('f', 'POST', '/api/meetings', { id: roomId, mentorId: 'someone-else', goal: '' });
  const after = await call('f', 'GET', `/api/meetings/${encodeURIComponent(roomId)}`, undefined, { referer: `${BASE}/meeting?id=${roomId}&role=founder` });
  ok('the room’s own founder cannot re-point it at another mentor', repoint.status === 200
    && after.data?.meeting?.mentorId === mentorId, `${brief(repoint)} → ${after.data?.meeting?.mentorId}`);
  ok('and an empty goal does not wipe the brief', String(after.data?.meeting?.goal).includes(stamp));

  head('ROLES — founders are kept apart inside the engine');
  const noPhone = await call('f', 'POST', '/f/experts/api/pitches', {
    name: `Pitch ${stamp}`, line1: 'one', line2: 'two', file: { name: 'r.pdf' },
  });
  ok('a pitch without a mobile number is refused', noPhone.status === 400, brief(noPhone));
  const pitch = await call('f', 'POST', '/f/experts/api/pitches', {
    name: `Pitch ${stamp}`, phone: '98765 43210', line1: 'one', line2: 'two', file: { name: 'r.pdf' },
  });
  ok('a founder registers a pitch', pitch.status === 201 || pitch.status === 200, brief(pitch));
  const desk = await call('a', 'GET', '/api/admin/pitches');
  const onDesk = (desk.data?.pitches ?? []).find((p) => p.name === `Pitch ${stamp}`);
  ok('the admin portal lists the registered idea', Boolean(onDesk), brief(desk));
  ok('with its mobile number and founder', onDesk?.phone === '+919876543210' && Boolean(onDesk?.founderEmail), JSON.stringify(onDesk));
  const deskF = await call('f', 'GET', '/api/admin/pitches');
  ok('a founder cannot read the admin list', deskF.status === 403 || deskF.status === 401, brief(deskF));
  const fState = await call('f', 'GET', '/f/experts/api/state');
  const gState = await call('g', 'GET', '/f/experts/api/state');
  ok('it is in their state', (fState.data?.pitches ?? []).some((p) => p.name === `Pitch ${stamp}`), brief(fState));
  ok('and not in another founder’s', !(gState.data?.pitches ?? []).some((p) => p.name === `Pitch ${stamp}`));
  ok('the engine’s shared inbox (every brief) is not handed to founders', (gState.data?.threads ?? []).length === 0);
  ok('another founder does not see these bookings', !(gState.data?.bookings ?? []).some((b) => b.id === bookingId));
  const rate = await call('g', 'POST', `/f/experts/api/bookings/${bookingId}/rate`, { overall: 1, analysis: 1 });
  ok('another founder cannot rate this session', rate.status === 404, brief(rate));

  head('REPORTS');
  const noCat = await call('f', 'POST', '/api/security/reports', {
    against: { role: 'mentor', id: mentorId }, category: 'nonsense', details: 'something happened here',
  });
  ok('a report needs a real category', noCat.status === 400, brief(noCat));
  const rep = await call('f', 'POST', '/api/security/reports', {
    against: { role: 'mentor', id: mentorId }, category: 'off_platform',
    details: 'Asked me to pay them directly over UPI instead of booking.', context: { bookingId },
  });
  ok('a founder reports the mentor', rep.status === 201, brief(rep));
  const dup = await call('f', 'POST', '/api/security/reports', {
    against: { role: 'mentor', id: mentorId }, category: 'harassment', details: 'Again, the same person as before.',
  });
  ok('a second open report about the same person is not a second row', dup.status === 200 && dup.data?.replayed, brief(dup));
  const sideways = await call('f', 'POST', '/api/security/reports', {
    against: { role: 'founder', id: 'anyone' }, category: 'spam', details: 'founders cannot report founders here',
  });
  ok('a founder cannot file against a founder', sideways.status === 404, brief(sideways));
  const mRep = await call('m', 'POST', '/api/security/reports', {
    against: { role: 'founder', id: founderId }, category: 'spam', details: 'Kept sending the same message repeatedly.',
  });
  ok('a mentor can report a founder', mRep.status === 201 || !founderId, brief(mRep));
  const reportedAct = await call('f', 'GET', '/api/security/activity');
  ok('a reported founder is not told about the report in their access record',
    !(reportedAct.data?.activity ?? []).some((e) => e.action.startsWith('report.') && e.actor?.role === 'mentor'),
    JSON.stringify((reportedAct.data?.activity ?? []).map((e) => e.action)));
  const mine = await call('f', 'GET', '/api/security/reports');
  ok('the reporter can see their report and its status', mine.data?.reports?.[0]?.status === 'open', brief(mine));

  const notAdmin = await call('f', 'GET', '/api/admin/security');
  ok('the Trust & Safety console is administrators only', notAdmin.status === 403, brief(notAdmin));
  const console1 = await call('a', 'GET', '/api/admin/security');
  const listed = console1.data?.mentors?.find((m) => m.id === mentorId);
  ok('the administrator sees the report', console1.data?.reports?.some((r) => r.id === rep.data?.report?.id), brief(console1));
  ok('against the mentor, with their NDA date', listed?.openReports >= 1 && listed?.ndaSignedAt > 0, JSON.stringify(listed));
  ok('and the log verifies', console1.data?.chain?.ok === true, JSON.stringify(console1.data?.chain));
  const work = await call('a', 'PATCH', `/api/admin/security/reports/${rep.data?.report?.id}`, {
    status: 'investigating', note: 'Asked the mentor for their side.',
  });
  ok('a report can be worked', work.status === 200 && work.data?.report?.status === 'investigating', brief(work));
  const bell = await call('f', 'GET', '/api/notifications');
  ok('and the reporter is told', (bell.data?.notifications ?? bell.data?.items ?? []).some((n) => n.kind === 'report-update'),
    brief(bell));

  head('SUSPENSION');
  const direct = await call('a', 'PATCH', `/api/mentors/${mentorId}`, { status: 'suspended' });
  ok('a bare status change cannot suspend (it would skip the refunds)', direct.status === 409, brief(direct));
  const noReason = await call('a', 'POST', `/api/admin/security/mentors/${mentorId}/suspend`, {});
  ok('a suspension needs a reason', noReason.status === 400, brief(noReason));
  const sus = await call('a', 'POST', `/api/admin/security/mentors/${mentorId}/suspend`, {
    reason: 'Asked a founder to pay off-platform', reportId: rep.data?.report?.id,
  });
  ok('the administrator suspends the mentor', sus.status === 200 && sus.data?.status === 'suspended', brief(sus));
  ok('both upcoming sessions are called off', (sus.data?.cancelled ?? []).length === 2, JSON.stringify(sus.data?.cancelled));
  ok('and the mentor is signed out', sus.data?.sessionsDropped >= 1, JSON.stringify(sus.data));

  const fBookings = await call('f', 'GET', '/f/experts/api/bookings');
  const s1 = fBookings.data?.find?.((b) => b.id === bookingId);
  const s2 = fBookings.data?.find?.((b) => b.id === bookingId2);
  ok('the confirmed one is cancelled and the pending one declined',
    s1?.status === 'cancelled' && s2?.status === 'declined', `${s1?.status} / ${s2?.status}`);
  const fBell = await call('f', 'GET', '/api/notifications');
  ok('the founder is told', (fBell.data?.notifications ?? fBell.data?.items ?? [])
    .some((n) => String(n.title).includes('was cancelled')), brief(fBell));
  await sleep(4200);   // the engine's registry cache re-checks the file on this cadence
  const list = await call('f', 'GET', '/f/experts/api/mentors');
  ok('the mentor is no longer listed to founders', Array.isArray(list.data)
    && !list.data.some((m) => m.id === mentorId), brief(list));
  const trustGone = await call('f', 'GET', `/api/security/trust/${mentorId}`);
  ok('and their trust card is gone', trustGone.status === 404, brief(trustGone));
  const relogin = await call('m2', 'POST', '/api/auth/mentor/login', {
    email: `nadia.${stamp}@example.test`, password: 'mentor-pass-1234',
  });
  ok('the mentor cannot sign back in (423, with the reason)', relogin.status === 423
    && String(relogin.data?.detail).includes('Suspended'), brief(relogin));
  const repAfter = await call('a', 'GET', '/api/admin/security');
  ok('the linked report is closed as actioned',
    repAfter.data?.reports?.find((r) => r.id === rep.data?.report?.id)?.status === 'actioned');
  const again = await call('a', 'POST', `/api/admin/security/mentors/${mentorId}/suspend`, { reason: 'twice' });
  ok('suspending twice is refused', again.status === 409, brief(again));
  const audit = await call('a', 'GET', `/api/admin/security/audit?mentorId=${encodeURIComponent(mentorId)}`);
  ok('the suspension is in the log', (audit.data?.entries ?? []).some((e) => e.action === 'mentor.suspended'), brief(audit));

  const back = await call('a', 'POST', `/api/admin/security/mentors/${mentorId}/reinstate`, { note: 'Cleared after review' });
  ok('the administrator reinstates them', back.status === 200 && back.data?.status === 'active', brief(back));
  const relogin2 = await call('m2', 'POST', '/api/auth/mentor/login', {
    email: `nadia.${stamp}@example.test`, password: 'mentor-pass-1234',
  });
  ok('and they can sign in again', relogin2.status === 200, brief(relogin2));
  const final = await call('a', 'GET', '/api/admin/security');
  ok('the log still verifies after all of it', final.data?.chain?.ok === true, JSON.stringify(final.data?.chain));
}

let child = null;
let dataDir = null;

async function main() {
  await unit();
  if (BOOT) {
    dataDir = mkdtempSync(join(tmpdir(), 'vwp-sec-'));
    child = spawn(process.execPath, [join(ROOT, 'gateway', 'server.js')], {
      cwd: ROOT,
      env: {
        ...process.env,
        VWP_SERVICES: 'experts',
        VWP_DATA_DIR: dataDir,
        VWP_STORE: 'json',
        GATEWAY_PORT: String(PORT),
        PORT: String(PORT),
        HOST: '127.0.0.1',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let boot = '';
    child.stdout.on('data', (d) => { boot += d; });
    child.stderr.on('data', (d) => { boot += d; });
    if (!await waitForBoot()) {
      console.log(`\n  Gateway did not come up on ${PORT}.\n${boot}`);
      process.exit(1);
    }
  } else if (!await waitForBoot(3000)) {
    console.log(`\n  Nothing is answering on ${BASE}. Run this with --boot.\n`);
    process.exit(1);
  }
  try {
    await run();
  } catch (err) {
    failures.push(`the test itself threw: ${err.message}`);
    console.log(`\n  !! ${err.stack}`);
  }
}

main().finally(() => {
  if (child) child.kill();
  if (dataDir) { try { rmSync(dataDir, { recursive: true, force: true }); } catch { /* temp */ } }
  console.log('\n  ─────────────────────────────────────────────');
  if (failures.length) {
    console.log(`  ${passed} passed, ${failures.length} FAILED\n`);
    for (const f of failures) console.log(`    ✗ ${f}`);
    console.log('');
    process.exit(1);
  }
  console.log(`  ${passed} passed.\n`);
  process.exit(0);
});

/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — authentication.

   Until now the product admitted, in its own comments, that it had no real
   gate: the admin password was a SHA-256 digest sitting in the browser, a
   mentor's password was collected and checked by nothing, and /api/mentors
   and /api/meetings answered anyone who could reach the port. On a laptop
   behind 127.0.0.1 that was the same trust boundary as the files. On a public
   address it means a stranger can register themselves a mentor, flip it to
   verified, and read every meeting on the box.

   This module is the gate. Three things live here and nothing about them
   touches the browser:

     • Passwords are hashed with scrypt (a salt per password, a constant-time
       compare) and stored in DATA_DIR/credentials.json. The plaintext never
       leaves the login request and the digest never leaves the server.
     • A session is an opaque random token in an HttpOnly cookie. The token
       maps — server-side, in DATA_DIR/sessions.json — to a role and a subject.
       JavaScript in the page cannot read it, so an XSS bug cannot steal it.
     • Admin credentials are seeded from the environment (or generated once and
       printed), so there is no password of any kind in the shipped HTML.

   Founders are intentionally NOT here. A founder is a role, not an account —
   the same decision the product already made — so nothing a founder does needs
   a session. What a founder must not be able to do (enumerate every meeting,
   verify a mentor) is closed on the routes themselves, in server.js.
   ───────────────────────────────────────────────────────────────────────── */

import { createHash, scrypt as _scrypt, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { DATA_DIR, PUBLIC_URL } from './config.js';
/* These two files are the only state in the product that a restart on a
   disk-less host would take with it. schedulePush is a no-op unless
   Supabase is configured; see gateway/state-sync.js. */
import { schedulePush } from './state-sync.js';
import log from './log.js';

const scrypt = promisify(_scrypt);

const COOKIE = 'vwp_sess';

/* ── one browser, more than one role ──────────────────────────────────────
   There was a single cookie here, and a single cookie means a single person.
   That held for exactly as long as nobody was two things at once.

   They are. A founder who has shipped something is the mentor everybody
   else wants half an hour with, and the fastest way to find out whether the
   instant-meeting handshake works is to be both ends of it. Signing in at
   /mentor overwrote the founder's token in the one shared cookie, and the
   founder's tab did not notice: its live stream had already been accepted as
   the founder, so a ring still arrived and still drew a card. The Join button
   underneath it was a fresh request, carrying the mentor's session — and the
   gateway, correctly, answered "not your request" about a call the same human
   being had just been offered.

   So a session is filed under its role. `vwp_sess_founder` and
   `vwp_sess_mentor` are different cookies and neither can evict the other;
   signing in as one leaves the other exactly where it was.

   The shared name stays, holding whichever session was signed in last. It is
   the answer for a request that arrives with nothing to say which role it is
   speaking as — and it is what every session minted before this deploy still
   lives in, so nobody is signed out by shipping it.                          */
export const SESSION_ROLES = ['founder', 'mentor', 'investor', 'admin'];

const cookieFor = (role) => (SESSION_ROLES.includes(role) ? `${COOKIE}_${role}` : COOKIE);
const KEYLEN = 64;
/* Thirty days. Long enough that a mentor is not re-typing a password every
   time they check their verification, short enough that an abandoned token
   does not live forever. The cookie's Max-Age matches, so the browser forgets
   it on the same schedule the server does. */
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const CRED_FILE = join(DATA_DIR, 'credentials.json');
const SESS_FILE = join(DATA_DIR, 'sessions.json');

function ensureDir() {
  try { mkdirSync(DATA_DIR, { recursive: true }); } catch { /* surfaced on write */ }
}

/* ───────────────────────────────────────────────────────────── passwords ── */

/** scrypt with a fresh 16-byte salt. Returns "saltHex:hashHex" — everything
 *  needed to verify later, and nothing that reveals the password. */
export async function hashPassword(pw) {
  const salt = randomBytes(16);
  const hash = await scrypt(String(pw), salt, KEYLEN);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

/** Constant-time verify. Never throws — a malformed stored value is a failed
 *  login, not a crashed request. */
export async function verifyPassword(pw, stored) {
  try {
    const [saltHex, hashHex] = String(stored).split(':');
    if (!saltHex || !hashHex) return false;
    const expected = Buffer.from(hashHex, 'hex');
    const actual = await scrypt(String(pw), Buffer.from(saltHex, 'hex'), expected.length);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

/* A valid hash of a value nobody will ever send, verified against on the paths
   where the account does not exist. It makes "no such user" cost the same as
   "wrong password", so the failure time does not tell an attacker which of the
   two they hit. Filled in on first use so importing this module is cheap. */
let DUMMY = null;
export async function burnTime(pw) {
  if (!DUMMY) DUMMY = await hashPassword(randomBytes(12).toString('hex'));
  await verifyPassword(pw, DUMMY);
  return false;
}

/* ─────────────────────────────────────────────────────────── credentials ── */

let creds = { mentors: {}, admins: {}, founders: {}, investors: {} };
try {
  if (existsSync(CRED_FILE)) {
    const parsed = JSON.parse(readFileSync(CRED_FILE, 'utf8'));
    creds = {
      mentors: parsed && typeof parsed.mentors === 'object' ? parsed.mentors : {},
      admins: parsed && typeof parsed.admins === 'object' ? parsed.admins : {},
      /* Founders arrived later than the other two. An older credentials.json
         has no `founders` key at all, so it defaults to empty and the file
         gains the key on the first registration — no migration step. */
      founders: parsed && typeof parsed.founders === 'object' ? parsed.founders : {},
      /* And investors later still, on the same terms. */
      investors: parsed && typeof parsed.investors === 'object' ? parsed.investors : {},
    };
  }
} catch (err) {
  console.log(`  data/credentials.json could not be read (${err.message}) — starting with none.`);
}

function saveCreds() {
  ensureDir();
  try {
    writeFileSync(CRED_FILE, `${JSON.stringify(creds, null, 2)}\n`);
    schedulePush('credentials.json');
  } catch (err) {
    console.log(`  Could not write data/credentials.json: ${err.message}`);
  }
}

const normEmail = (e) => String(e ?? '').trim().toLowerCase();

/* ─────────────────────────────────────────────── three kinds, one shape ──
   Mentors, founders and investors are three buckets of the same record. They
   grew one at a time, each with its own getX/putX pair, and the third one
   arriving is the moment that stops being a series of small conveniences and
   starts being three copies of one thing that can drift.

   These two functions are the join. Everything below that is per-kind is
   per-kind because it genuinely differs — a founder's display name lives on
   the credential, a mentor's lives on their application — and everything that
   does not differ is written once.

   `subKey` is the only real difference between the buckets: the id field is
   named after the role it belongs to. That was worth keeping (a bare `id` in
   a credentials file tells you nothing about what it identifies) and it is
   the reason this indirection exists at all. */
export const ACCOUNT_KINDS = ['mentor', 'founder', 'investor'];

const bucketFor = (kind) => (
  kind === 'mentor' ? creds.mentors
    : kind === 'founder' ? creds.founders
      : kind === 'investor' ? creds.investors
        : null);

const subKey = (kind) => (
  kind === 'mentor' ? 'mentorId'
    : kind === 'founder' ? 'founderId'
      : kind === 'investor' ? 'investorId'
        : null);

/** The credential for one account id, with the email it is filed under.
 *  Null when there is no such account. */
export function credBySub(kind, sub) {
  const bucket = bucketFor(kind);
  const key = subKey(kind);
  if (!bucket || !key || !sub) return null;
  for (const [email, cred] of Object.entries(bucket)) {
    if (cred[key] === sub) return { email, cred };
  }
  return null;
}

export function getMentorCred(email) {
  return creds.mentors[normEmail(email)] || null;
}
export async function putMentorCred(email, mentorId, pw) {
  creds.mentors[normEmail(email)] = { mentorId, pass: await hashPassword(pw), since: Date.now() };
  saveCreds();
}
export function getAdminCred(user) {
  return creds.admins[String(user ?? '').trim()] || null;
}

/** Replace the password on an existing mentor or founder credential.
 *  Returns false for an email that has no account — a reset must never be
 *  able to CREATE one, or the reset route becomes a registration route with
 *  no email verification in front of it. */
export async function setPassword(kind, email, pw) {
  const bucket = bucketFor(kind);
  if (!bucket) return false;
  const cred = bucket[normEmail(email)];
  if (!cred) return false;
  cred.pass = await hashPassword(pw);
  cred.passwordChangedAt = Date.now();
  saveCreds();
  /* Every session this account had is now somebody who knows the OLD
     password. If the reset was because the account was taken, leaving those
     alive hands the account straight back. */
  dropSessionsFor(kind, cred[subKey(kind)]);
  return true;
}

/* ────────────────────────────────────────────────────────────── founders ──
   A founder used to be a role rather than an account — sign-in.html wrote
   {role:'founder'} into sessionStorage and that was the whole of it. That was
   the right call while nothing a founder did was worth anything: what a
   founder must not be able to do was closed on the routes themselves.

   Owning things changes the arithmetic. A paid booking, a meeting room and
   a private thread with a mentor all have to belong to somebody who survives
   a cleared tab — otherwise "yours" is whatever the browser last said.

   So founders become accounts, with exactly the mentor treatment: scrypt with
   a per-password salt, a constant-time compare, an opaque token in an
   HttpOnly cookie, and the same throttle on the login route. Nothing new was
   invented for them; the existing gate simply learned a third kind of
   subject. */

export function getFounderCred(email) {
  return creds.founders[normEmail(email)] || null;
}

export async function putFounderCred(email, founderId, pw, name) {
  creds.founders[normEmail(email)] = {
    founderId,
    pass: await hashPassword(pw),
    name: String(name ?? '').slice(0, 80),
    email: normEmail(email),
    since: Date.now(),
  };
  saveCreds();
}

/** The founder record behind a session subject, for /api/auth/me. */
export function founderById(founderId) {
  for (const cred of Object.values(creds.founders)) {
    if (cred.founderId === founderId) {
      /* Never the hash. This is what a route is allowed to hand back. */
      const { pass, ...safe } = cred;
      return safe;
    }
  }
  return null;
}

export function founderCount() {
  return Object.keys(creds.founders).length;
}

/**
 * Change a founder's display name.
 *
 * It lives on the credential rather than on the profile, because it is what
 * signs a booking and a message thread. Two copies of a person's name is how
 * somebody shows up as "Abhishek" in an inbox and "A. Jyothi" on the booking
 * beside it, and nobody can tell whether that is one person.
 */
export function renameFounder(founderId, name) {
  for (const cred of Object.values(creds.founders)) {
    if (cred.founderId !== founderId) continue;
    const next = String(name ?? '').trim().slice(0, 80);
    if (!next || next === cred.name) return false;
    cred.name = next;
    saveCreds();
    return true;
  }
  return false;
}

/**
 * Every founder account, without a hash among them.
 *
 * For the administrator's console, which is the only caller — a list of every
 * account on the platform is not something any other role gets to ask for.
 * The route checks that; this function only promises not to leak a password.
 */
export function listFounders() {
  return Object.values(creds.founders).map(({ pass, ...safe }) => safe);
}

/**
 * Remove a founder account.
 *
 * Their bookings, threads and payments are NOT touched, deliberately: money
 * that moved is a fact about the past, and a mentor who was paid stays paid.
 * What goes is the ability to sign in. Sessions are dropped alongside, so
 * removal takes effect on the next request rather than at the next login.
 */
export function removeFounderCred(founderId) {
  const found = credBySub('founder', founderId);
  if (!found) return false;
  delete creds.founders[found.email];
  saveCreds();
  dropSessionsFor('founder', founderId);
  return true;
}

/**
 * Create a founder account on somebody else's behalf.
 *
 * The administrator's "add a profile" button. It is the registration route
 * minus the part where the person chooses their own password — so it returns
 * one, generated here, for the administrator to hand over.
 *
 * Deliberately NOT a way to set a password an administrator knows. An account
 * whose password was chosen by somebody else is an account that person can
 * sign into, and "the admin made it for me" is not a defence anybody wants to
 * offer later. The generated one is printed once and then only exists as a
 * hash; the person changes it through the ordinary reset flow.
 */
export async function createFounderAccount({ email, name }) {
  const norm = normEmail(email);
  if (!/^\S+@\S+\.\S+$/.test(norm)) return { ok: false, error: 'a valid email is required' };
  if (creds.founders[norm]) return { ok: false, error: 'an account with that email already exists' };
  /* Same shape as money/store.js `id('f')`, which is what the registration
     route uses. Two id formats for one kind of thing is how a log stops being
     greppable. Not imported from there: this module is the gate and has no
     business depending on the money layer's storage. */
  const founderId = `f_${Date.now().toString(36)}${randomBytes(4).toString('hex')}`;
  const password = randomPassword(14);
  await putFounderCred(norm, founderId, password, name || norm.split('@')[0]);
  return { ok: true, founderId, email: norm, password };
}

/* ────────────────────────────────────────────────────────────── investors ──
   The third kind of person on the platform, and the newest.

   Deliberately shaped like a MENTOR rather than like a founder. A founder
   signs up and is immediately a founder: nothing they can do to anyone else
   depends on a claim about themselves being true. An investor's whole
   position rests on a claim — a firm, a fund, a cheque size — and a founder
   who takes a call on the strength of that claim is spending something they
   cannot get back. So an investor applies, lands pending, and is invisible
   until an administrator says otherwise, exactly as a mentor is.

   The credential holds nothing but the ability to sign in. Everything a
   founder would want to know about them lives in the registry the gateway
   keeps, alongside the mentors', where an administrator can see it. */

export function getInvestorCred(email) {
  return creds.investors[normEmail(email)] || null;
}

export async function putInvestorCred(email, investorId, pw) {
  creds.investors[normEmail(email)] = {
    investorId,
    pass: await hashPassword(pw),
    email: normEmail(email),
    since: Date.now(),
  };
  saveCreds();
}

export function investorCount() {
  return Object.keys(creds.investors).length;
}

/** Remove an investor's ability to sign in. Their registry entry is a
 *  separate decision, made by the caller — see removeFounderCred for why the
 *  two are not one act. */
export function removeInvestorCred(investorId) {
  const found = credBySub('investor', investorId);
  if (!found) return false;
  delete creds.investors[found.email];
  saveCreds();
  dropSessionsFor('investor', investorId);
  return true;
}

/* ─────────────────────────────────────────────── linking to Supabase ──
   A local credential can carry a Supabase user id, and that is the whole of
   the integration on this side.

   The credential remains the account. A person who signs in with Google is
   the same founder, with the same id, the same bookings and the same threads
   as the person who signs in with a password — because there is one record
   and two ways to reach it. The alternative, a parallel "social account"
   table, is how one human being ends up as two customers.

   ── a credential with no password ────────────────────────────────────────

   An account created by a Supabase sign-in has `pass` unset, deliberately.
   `verifyPassword` returns false for a missing hash without any special case,
   so a Supabase-only account simply cannot be signed into with a password —
   there is no password to guess, and no placeholder that somebody has to
   remember not to accept.

   They can add one later through the ordinary reset flow, which is the right
   way round: proving you can open the inbox is what a reset is FOR, and this
   is somebody who has already proved exactly that. */

/** The credential linked to a Supabase user id, or null. */
export function credBySupabase(kind, supabaseId) {
  const bucket = bucketFor(kind);
  if (!bucket || !supabaseId) return null;
  for (const [email, cred] of Object.entries(bucket)) {
    if (cred.supabaseId === supabaseId) return { email, cred };
  }
  return null;
}

/** The credential filed under a confirmed email, or null. */
export function credByEmail(kind, email) {
  const bucket = bucketFor(kind);
  const norm = normEmail(email);
  if (!bucket || !norm) return null;
  const cred = bucket[norm];
  return cred ? { email: norm, cred } : null;
}

/** The credential carrying a confirmed phone number, or null. */
export function credByPhone(kind, phone) {
  const bucket = bucketFor(kind);
  const p = String(phone ?? '').trim();
  if (!bucket || !p) return null;
  for (const [email, cred] of Object.entries(bucket)) {
    if (cred.phone === p) return { email, cred };
  }
  return null;
}

/**
 * Attach a Supabase identity to an account that already exists.
 *
 * Refuses to move a link that is already pointing somewhere else. That case
 * is not a merge — it is two people, or one person whose provider account
 * changed hands, and silently repointing it would hand the second one the
 * first one's session.
 */
export function linkSupabase(kind, sub, { supabaseId, phone = '' } = {}) {
  const found = credBySub(kind, sub);
  if (!found) return { ok: false, error: 'no such account' };
  const existing = credBySupabase(kind, supabaseId);
  if (existing && existing.cred !== found.cred) {
    return { ok: false, error: 'that sign-in is already attached to a different account' };
  }
  found.cred.supabaseId = supabaseId;
  found.cred.linkedAt = found.cred.linkedAt ?? Date.now();
  if (phone) found.cred.phone = String(phone).slice(0, 40);
  saveCreds();
  return { ok: true };
}

/**
 * Create a credential for somebody Supabase has just vouched for.
 *
 * No password. See the section header — a missing hash is a login that cannot
 * succeed, which is exactly right for an account that has never had one.
 *
 * `email` may be empty when somebody signed up with a phone number and
 * nothing else. The bucket is keyed on email, so those are filed under a
 * synthetic key derived from the Supabase id — ugly, and better than the two
 * alternatives: refusing phone-only sign-ups, or re-keying every bucket in
 * this file on something a person cannot read in a support conversation.
 */
export async function createSupabaseCred(kind, sub, { supabaseId, email = '', phone = '', name = '' }) {
  const bucket = bucketFor(kind);
  const key = subKey(kind);
  if (!bucket || !key) return { ok: false, error: 'unknown account kind' };
  const norm = normEmail(email);
  const fileUnder = norm || `supabase:${supabaseId}`;
  if (bucket[fileUnder]) return { ok: false, error: 'an account with that email already exists' };
  bucket[fileUnder] = {
    [key]: sub,
    /* No `pass`. Deliberate — see above. */
    supabaseId,
    email: norm,
    phone: String(phone ?? '').slice(0, 40),
    name: String(name ?? '').slice(0, 80),
    since: Date.now(),
    linkedAt: Date.now(),
  };
  saveCreds();
  return { ok: true, email: fileUnder };
}

/** Whether this account can be signed into with a password at all. */
export function hasPassword(kind, sub) {
  return Boolean(credBySub(kind, sub)?.cred?.pass);
}

/* ────────────────────────────────────────────────────────── locking ──
   An administrator's answer to a person who should not be signing in right
   now, and who should be able to sign in again later.

   There was only one lever before this: delete the credential. That is the
   right answer to a fraudulent account and the wrong answer to almost
   everything else — a mentor whose verification is being re-checked, a
   founder in a payment dispute, an investor whose firm has asked for their
   access to pause. Deletion cannot be undone, so an administrator faced with
   a temporary problem had a choice between a permanent fix and no fix.

   ── what a lock is ────────────────────────────────────────────────────────

   A flag on the credential and nothing else. The account keeps its id, its
   history, its bookings, its threads and its money. What it loses is the
   ability to hold a session.

   ── and when it takes effect ──────────────────────────────────────────────

   Now, not at next sign-in. That distinction is the whole value of the
   feature: an administrator locking an account because of something happening
   this minute cannot be told to wait thirty days for a cookie to expire.

   Enforced twice, on purpose:

     • every session for the account is dropped when the lock is applied, so
       an open tab stops working on its next request;
     • `getSession` re-checks the flag, so a session restored from a backup,
       or minted by a code path that forgets to ask, still cannot be used.

   The second is not redundancy for its own sake. The first is a loop over a
   Map at one moment in time; the second is an invariant. */

/** Whether this account may hold a session. */
export function isLocked(kind, sub) {
  return Boolean(credBySub(kind, sub)?.cred?.locked);
}

/** What an administrator is shown about a lock: when, by whom, and why. */
export function lockStateOf(kind, sub) {
  const cred = credBySub(kind, sub)?.cred;
  if (!cred) return null;
  return {
    locked: Boolean(cred.locked),
    lockedAt: cred.lockedAt ?? 0,
    lockedBy: cred.lockedBy ?? '',
    lockReason: cred.lockReason ?? '',
  };
}

/** Drop every session belonging to one account. Returns how many. */
export function dropSessionsFor(kind, sub) {
  let dropped = 0;
  for (const [token, s] of sessions) {
    if (s.role === kind && s.sub === sub) { sessions.delete(token); dropped += 1; }
  }
  if (dropped) saveSessions();
  return dropped;
}

/**
 * Lock or unlock one account.
 *
 * `by` is the administrator username and `reason` is what they typed. Both are
 * stored: a lock with no author and no reason is a mystery for whoever is on
 * duty next, and the person most likely to need the explanation is the
 * administrator who did not do it.
 *
 * Returns null for an account that does not exist — the caller answers 404
 * rather than reporting a success that changed nothing.
 */
export function setLock(kind, sub, { locked, by = '', reason = '' } = {}) {
  const found = credBySub(kind, sub);
  if (!found) return null;
  const { cred } = found;
  const next = Boolean(locked);

  if (next) {
    cred.locked = true;
    cred.lockedAt = Date.now();
    cred.lockedBy = String(by ?? '').slice(0, 60);
    cred.lockReason = String(reason ?? '').slice(0, 240);
  } else {
    /* Deleted rather than set false. A record that says `locked: false,
       lockReason: "chargeback"` reads, six months later, as an account that
       is somehow still in trouble. The fact worth keeping is the audit line,
       and that belongs in an audit log, not in the flag. */
    delete cred.locked;
    delete cred.lockedAt;
    delete cred.lockedBy;
    delete cred.lockReason;
    cred.unlockedAt = Date.now();
    cred.unlockedBy = String(by ?? '').slice(0, 60);
  }
  saveCreds();

  /* Only a lock drops sessions. Unlocking somebody does not sign them in. */
  const dropped = next ? dropSessionsFor(kind, sub) : 0;
  return { locked: next, sessionsDropped: dropped, email: found.email };
}

/* ────────────────────────────────────────────────────────────── sessions ── */

const sessions = new Map();
try {
  if (existsSync(SESS_FILE)) {
    const parsed = JSON.parse(readFileSync(SESS_FILE, 'utf8'));
    const now = Date.now();
    for (const s of Array.isArray(parsed) ? parsed : []) {
      if (s && s.token && s.exp > now) sessions.set(s.token, s);
    }
  }
} catch (err) {
  console.log(`  data/sessions.json could not be read (${err.message}) — everyone starts signed out.`);
}

function saveSessions() {
  ensureDir();
  try {
    writeFileSync(SESS_FILE, `${JSON.stringify([...sessions.values()], null, 2)}\n`);
    schedulePush('sessions.json');
  } catch (err) {
    console.log(`  Could not write data/sessions.json: ${err.message}`);
  }
}

/** Mint a session and persist it. `sub` is the mentor id or the admin
 *  username; `name` is only for display. */
export async function createSession(role, sub, name) {
  const token = randomBytes(32).toString('base64url');
  const now = Date.now();
  const s = { token, role, sub, name: String(name ?? ''), since: now, exp: now + SESSION_TTL_MS };
  sessions.set(token, s);
  saveSessions();
  return s;
}

export function destroySession(token) {
  if (token && sessions.delete(token)) saveSessions();
}

/** The live session for a token, or null. Prunes it if it has expired, so an
 *  expired token is indistinguishable from an unknown one.
 *
 *  A locked account's session is treated exactly the same way: pruned, and
 *  then indistinguishable from never having existed. This is the invariant
 *  half of the lock — `setLock` already dropped every session it could see,
 *  and this catches the ones it could not: a sessions.json restored from a
 *  backup taken before the lock, or a token minted by some future code path
 *  that forgets to ask. A check on the way IN cannot be forgotten. */
export function getSession(token) {
  if (!token) return null;
  const s = sessions.get(token);
  if (!s) return null;
  if (s.exp <= Date.now()) { sessions.delete(token); saveSessions(); return null; }
  if (ACCOUNT_KINDS.includes(s.role) && isLocked(s.role, s.sub)) {
    sessions.delete(token);
    saveSessions();
    return null;
  }
  return s;
}

/* ─────────────────────────────────────────────────────────────── cookies ── */

/** Pull one cookie's value out of the request without a dependency. */
function readCookie(req, name) {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() === name) return decodeURIComponent(part.slice(eq + 1).trim());
  }
  return null;
}

/* ── which role is this request speaking as? ──────────────────────────────
   Nothing has to be sent for this to work, which is the point: every document
   in this product already announces its role by the path it is served at.
   /mentor is the mentor console, /app and /f/<feature> are the founder's, and
   the meeting room says so in a query parameter because it is one document
   serving both sides.

   A browser attaches that path to every request the page makes, as `Referer`.
   So the answer to "who is asking" is already in the request, on the founder's
   fetch and the mentor's alike, without a line of client code.

   `x-vwp-role` is here for anything that later needs to be explicit — a
   background job, a client that strips referrers — and is read first for
   exactly that reason.

   A path this table does not recognise returns null rather than a guess, and
   the caller falls back to the last session signed in. That is what the
   product did for every request before this existed, so an unrecognised path
   is no worse off than it was.                                              */
function roleForUrl(raw) {
  if (!raw) return null;
  let u;
  try { u = new URL(raw, 'http://vwp.invalid'); } catch { return null; }
  const p = u.pathname.replace(/\/{2,}/g, '/').replace(/(.)\/$/, '$1');
  /* One room, two sides, and the side is in the link both of them were
     handed. */
  if (p === '/meeting') return u.searchParams.get('role') === 'mentor' ? 'mentor' : 'founder';
  if (p === '/mentor' || p.startsWith('/mentor/')) return 'mentor';
  if (p === '/admin' || p.startsWith('/admin/')) return 'admin';
  if (p === '/investor' || p.startsWith('/investor/')) return 'investor';
  /* The investor portal entered from the founder's side — same document, and
     the founder is who is reading it. */
  if (p === '/intros') return 'founder';
  if (p === '/app' || p.startsWith('/app/')) return 'founder';
  if (p === '/founder' || p.startsWith('/founder/')) return 'founder';
  /* Every framed feature. The mentor console frames none of them. */
  if (p === '/f' || p.startsWith('/f/')) return 'founder';
  return null;
}

/** The role this request is acting as, or null if nothing says. */
export function roleHintFromReq(req) {
  const stated = String(req.headers['x-vwp-role'] ?? '').trim().toLowerCase();
  if (SESSION_ROLES.includes(stated)) return stated;
  /* The request's own path first — that is a document being fetched, and it
     is its own best evidence. Then the page that asked for it. */
  return roleForUrl(req.url) ?? roleForUrl(req.headers.referer);
}

/** The session this request carries, or null. This is the whole auth check
 *  every guarded route makes.
 *
 *  `wanted` pins the role for a caller that already knows it and would rather
 *  not depend on a header; everything else lets the request answer for itself.
 *
 *  When the role IS known, a session of any other role is not a fallback —
 *  it is the bug this function exists to stop. A mentor's token reaching a
 *  founder's route must read as signed out, so the founder is asked to sign
 *  in again rather than quietly acting as somebody else. */
export function sessionFromReq(req, wanted = null) {
  const role = SESSION_ROLES.includes(wanted) ? wanted : roleHintFromReq(req);
  if (role) {
    const own = getSession(readCookie(req, cookieFor(role)));
    if (own && own.role === role) return own;
    /* Signed in before this deploy: the token is in the shared cookie and
       there is no per-role one yet. Honoured, but only for the role it
       actually is. */
    const shared = getSession(readCookie(req, COOKIE));
    return shared && shared.role === role ? shared : null;
  }
  /* Nothing said. Whoever signed in last, and failing that whoever is signed
     in at all — a single-role browser, which is nearly all of them, has one
     answer here either way. */
  const shared = getSession(readCookie(req, COOKIE));
  if (shared) return shared;
  for (const r of SESSION_ROLES) {
    const s = getSession(readCookie(req, cookieFor(r)));
    if (s) return s;
  }
  return null;
}

/** Whether to mark the cookie Secure. True behind TLS — which, deployed, is a
 *  reverse proxy that terminates HTTPS and forwards http with this header —
 *  or when the public URL is https. Left off on plain localhost so the cookie
 *  still sets during local development. */
export function secureFor(req) {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  return proto === 'https' || PUBLIC_URL.startsWith('https://');
}

/* Two cookies go out on a sign-in now, so this appends rather than assigns:
   setHeader would drop whichever one was written first. */
function appendCookie(res, value) {
  const prior = res.getHeader('Set-Cookie');
  const list = prior === undefined ? [] : (Array.isArray(prior) ? [...prior] : [String(prior)]);
  list.push(value);
  res.setHeader('Set-Cookie', list);
}

function cookieAttrs(name, value, secure, maxAge) {
  const attrs = [`${name}=${value}`, 'HttpOnly', 'Path=/', 'SameSite=Lax', `Max-Age=${maxAge}`];
  if (secure) attrs.push('Secure');
  return attrs.join('; ');
}

/**
 * Sign this browser in as one role, without signing it out of any other.
 *
 * Takes the session rather than its token, because the role is half of where
 * the token goes and a caller that only handed over a string could not say
 * which drawer to put it in. A bare token is still accepted — it lands in the
 * shared cookie alone, which is exactly what the product did before.
 */
export function setSessionCookie(res, session, secure) {
  const token = typeof session === 'string' ? session : session?.token;
  const role = typeof session === 'string' ? null : session?.role;
  if (!token) return;
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  if (SESSION_ROLES.includes(role)) {
    appendCookie(res, cookieAttrs(cookieFor(role), token, secure, maxAge));
  }
  /* Also the shared name: it is "most recently signed in", and it is what a
     request with no role to read gets answered from. */
  appendCookie(res, cookieAttrs(COOKIE, token, secure, maxAge));
}

/**
 * Sign out — of one role when one is named, of everything when none is.
 *
 * The shared cookie goes either way. It points at the token being destroyed,
 * and a pointer to a dead session is worth less than nothing: the per-role
 * cookies still hold every session that survives, and sessionFromReq finds
 * them without it.
 */
export function clearSessionCookie(res, secure, role = null) {
  const names = SESSION_ROLES.includes(role)
    ? [cookieFor(role), COOKIE]
    : [COOKIE, ...SESSION_ROLES.map(cookieFor)];
  for (const n of names) appendCookie(res, cookieAttrs(n, '', secure, 0));
}

/* ─────────────────────────────────────────────────────────── throttling ── */

/* A small in-memory brake on password guessing: after a burst of failures from
   one address, that address waits. Not a replacement for a rate limiter at the
   edge, but enough that the login endpoint is not a free oracle. */
const fails = new Map();
const MAX_FAILS = 8;
const WINDOW_MS = 60 * 1000;

export function clientIp(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || req.socket?.remoteAddress || 'unknown';
}
export function throttled(key) {
  if (Array.isArray(key)) return key.some(throttled);
  const f = fails.get(key);
  if (!f) return false;
  if (Date.now() - f.first > WINDOW_MS) { fails.delete(key); return false; }
  return f.n >= MAX_FAILS;
}
export function noteFail(key) {
  if (Array.isArray(key)) { key.forEach(noteFail); return; }
  /* The map is keyed partly by a client-supplied header, so it must not be a
     place an attacker can grow without bound. Expired entries are swept once
     it gets large. */
  if (fails.size > 10000) {
    const now = Date.now();
    for (const [k, v] of fails) if (now - v.first > WINDOW_MS) fails.delete(k);
  }
  const f = fails.get(key);
  if (!f || Date.now() - f.first > WINDOW_MS) fails.set(key, { n: 1, first: Date.now() });
  else f.n += 1;
}
export function clearFail(key) {
  if (Array.isArray(key)) { key.forEach(clearFail); return; }
  fails.delete(key);
}

/**
 * The keys one credential attempt counts against: the address it came from
 * AND the account it was aimed at.
 *
 * The address alone is not enough. It comes from X-Forwarded-For, whose first
 * entry is whatever the client wrote — a request sent straight to the Render
 * origin can put a fresh value there every time and never meet the brake. The
 * account key cannot be rotated that way, so guessing one account's password
 * stays limited however the requests are dressed.
 */
export function attemptKeys(req, kind, account) {
  const id = String(account ?? '').trim().toLowerCase();
  return id ? [clientIp(req), `acct:${kind}:${id}`] : [clientIp(req)];
}

/* ─────────────────────────────────────────────────────── password resets ──
   A reset token is a short-lived, single-use bearer credential: whoever holds
   it can set the password on one account. That is the whole security model,
   and it is only sound because of three things this module enforces rather
   than documents.

   ONLY THE HASH IS STORED. The token is returned once, at creation, and the
   only copy kept here is a SHA-256 of it. A reset store that leaks is then a
   list of hashes rather than a list of working keys — the same reason
   passwords are not stored either.

   ONE USE, THIRTY MINUTES. Consumed on the first successful reset and gone.
   An expired or already-spent token is indistinguishable from one that never
   existed.

   ONE LIVE TOKEN PER ACCOUNT. Requesting a second reset invalidates the
   first, so a token mailed to an address the user no longer controls stops
   working the moment they ask again from one they do.

   In memory on purpose. A reset that does not survive a restart is a mild
   inconvenience; a reset token that outlives the process that issued it, in
   a file, is a credential sitting on disk for no benefit.

   ── delivery ──────────────────────────────────────────────────────────────

   There is no mail server in this product, and pretending otherwise would
   mean a reset flow that silently does nothing. So the token goes to the
   server console, where the operator can read it, and — only on a request
   that arrived over plain loopback — back to the page as well, so local
   development is self-service. `VWP_RESET_ECHO=off` closes even that.

   Wiring real mail is one function: hand `deliverReset` an implementation
   and every route below keeps working unchanged. */

const resets = new Map();          // tokenHash -> { kind, email, exp }
const RESET_TTL_MS = 30 * 60 * 1000;
const RESET_MAX = 2000;

const hashToken = (t) => createHash('sha256').update(String(t)).digest('hex');

function pruneResets() {
  const now = Date.now();
  for (const [h, r] of resets) if (r.exp <= now) resets.delete(h);
}

/**
 * Mint a reset token for an account that exists.
 *
 * Returns null when the email has no account. Callers MUST answer the same
 * either way — see the routes in server.js. Whether an address is registered
 * is not something an unauthenticated caller gets to find out.
 */
export function createResetToken(kind, email) {
  pruneResets();
  const norm = normEmail(email);
  const cred = kind === 'mentor' ? creds.mentors[norm] : kind === 'founder' ? creds.founders[norm] : null;
  if (!cred) return null;
  if (resets.size >= RESET_MAX) return null;

  /* Supersede any token already outstanding for this account. */
  for (const [h, r] of resets) if (r.kind === kind && r.email === norm) resets.delete(h);

  const token = randomBytes(32).toString('base64url');
  resets.set(hashToken(token), { kind, email: norm, exp: Date.now() + RESET_TTL_MS });
  return { token, expiresAt: Date.now() + RESET_TTL_MS, ttlMinutes: RESET_TTL_MS / 60000 };
}

/** The account a token names, without spending it. Null if it is no good. */
export function peekResetToken(token) {
  pruneResets();
  const r = resets.get(hashToken(String(token ?? '')));
  if (!r || r.exp <= Date.now()) return null;
  return { kind: r.kind, email: r.email, expiresAt: r.exp };
}

/**
 * Spend a token and set the new password. One call does both, so there is no
 * window in which a token has been accepted but not yet consumed.
 */
export async function consumeResetToken(token, newPassword) {
  pruneResets();
  const key = hashToken(String(token ?? ''));
  const r = resets.get(key);
  if (!r || r.exp <= Date.now()) { resets.delete(key); return { ok: false, error: 'invalid_or_expired' }; }
  /* Deleted BEFORE the (async) hash, so two requests racing on one token
     cannot both get past this line. */
  resets.delete(key);
  const changed = await setPassword(r.kind, r.email, newPassword);
  if (!changed) return { ok: false, error: 'invalid_or_expired' };
  return { ok: true, kind: r.kind, email: r.email };
}

/**
 * Get the token to the person who asked for it.
 *
 * Always to the server log. Additionally back to the caller when the request
 * came over loopback and the echo has not been switched off — that is the
 * difference between a reset flow you can use on your laptop and one that
 * needs somebody watching a terminal.
 *
 * Returns what the ROUTE may include in its response, which is `null`
 * whenever the request did not qualify.
 */
export function deliverReset({ kind, email, token, link, ttlMinutes, local }) {
  /* ── who may see the link ────────────────────────────────────────────
     It used to be printed unconditionally, and that is a credential leak
     with a thirty-minute fuse: the token in that URL IS the account until it
     expires, so anybody with read access to a deploy's log stream — a
     teammate, a log shipper, a support ticket with a pasted log in it — had
     every reset link the product had ever issued.

     Now it is printed only when the request arrived over loopback, which is
     the laptop case it was written for: `npm start`, click "forgot
     password", read the terminal. That is a real convenience and it is safe,
     because the only person who can reach a loopback socket is the person
     sitting at the machine.

     Anywhere else — which is every deployment — the log records that a reset
     was issued and for whom, and nothing that can be used. If SMTP is not
     configured there the reset genuinely cannot reach anybody, and the line
     says so: a feature that is unconfigured is better news than a token in
     a log file.

     `log.banner` rather than console.log for the link itself, because this
     block is a deliberate exception to redaction — everything else that
     looks like a reset token is blanked on the way out, and it has to stay
     blanked for this exception to be worth anything. */
  const printable = local && process.env.VWP_RESET_ECHO !== 'off';

  if (!printable) {
    console.log(`  [AUTH] password reset issued for ${kind} ${email} — valid ${ttlMinutes} minutes`);
    return null;
  }

  log.banner('');
  log.banner('  ─────────────────────────────────────────────');
  log.banner(`  PASSWORD RESET  ${kind}  ${email}`);
  log.banner(`  Valid for ${ttlMinutes} minutes, once.`);
  log.banner('  ─────────────────────────────────────────────');
  /* Written straight to the stream, bypassing the redactor, which is the
     whole reason this one line is not a console.log like its neighbours. */
  process.stdout.write(`  ${link}\n\n`);
  return { token, link, ttlMinutes };
}

/** Whether this request reached us without crossing a network. */
export function isLoopback(req) {
  /* A forwarded header means a proxy stood in front of us, and the socket
     address is then the proxy rather than the client. Treat that as remote
     regardless of what the socket says. */
  if (req.headers['x-forwarded-for'] || req.headers['x-forwarded-proto']) return false;
  const a = String(req.socket?.remoteAddress || '');
  return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
}

/* ──────────────────────────────────────────────────────── admin seeding ── */

/* Base58 — no 0/O/I/l — so a generated password can be read off a terminal and
   typed back without a "was that a one or an ell" moment. */
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function randomPassword(len = 14) {
  const bytes = randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) out += B58[bytes[i] % B58.length];
  return out;
}

/* ── the two numbered accounts ─────────────────────────────────────────────
   The administrator logins this product has always used, and now the shipped
   default rather than something that has to be configured before the admin
   console can be opened at all.

   This IS a password in the source, which the previous design went out of its
   way to avoid — so here is the difference, because it is the whole reason
   this is acceptable and the reason it is still not safe.

   What was wrong before was not that the passwords were known. It was WHERE
   they were checked: a SHA-256 digest sat in the browser and the comparison
   happened in the page, so anybody who opened devtools walked straight past
   it. The gate was decorative.

   These are checked server-side, hashed with scrypt and a per-password salt,
   behind the same throttle and the same constant-time compare as every other
   credential in the product. The gate is real. What is weak is only the
   secret — and a weak secret behind a real gate can be fixed by changing one
   environment variable, where a fake gate could not be fixed at all.

   It is still a known credential on a known username, and an administrator
   can adjust any balance and release any mentor payout. `ensureAdminSeed`
   reports that this default is in use, and server.js prints a warning on
   every boot that says so, so it cannot quietly reach production unnoticed.

   Override with VWP_ADMIN_ACCOUNTS (or VWP_ADMIN_PASSWORD) and this is not
   consulted at all. */
const BUILTIN_ADMIN_ACCOUNTS = '000001:15081947,000002:15081948';

/** Parse a "user:password,user:password" list into seeded accounts. */
async function seedAccountList(list) {
  const seeded = [];
  for (const entry of String(list).split(',')) {
    const at = entry.indexOf(':');
    if (at < 1) continue;                       // a pair with no password is not an account
    const u = entry.slice(0, at).trim();
    const pw = entry.slice(at + 1).trim();
    if (!u || !pw) continue;
    creds.admins[u] = {
      pass: await hashPassword(pw),
      label: `Administrator ${u}`,
      since: creds.admins[u]?.since || Date.now(),
    };
    seeded.push(u);
  }
  if (seeded.length) saveCreds();
  return seeded;
}

/**
 * Make sure an administrator exists. Four cases, in order:
 *
 *   VWP_ADMIN_ACCOUNTS is set  → seed every user:password pair in it. The
 *                                environment is the single source of truth:
 *                                remove an account there and it is gone on
 *                                the next boot.
 *   VWP_ADMIN_PASSWORD is set  → one account, (re)set from it on every boot.
 *   neither                    → the two built-in numbered accounts, with a
 *                                warning printed on every boot.
 *   VWP_ADMIN_BUILTIN=off      → no built-ins; fall back to whatever was
 *                                seeded before, or generate one and print it
 *                                ONCE. This is the old behaviour, kept for
 *                                anyone who wants nothing known in the source.
 *
 * Returns what to tell the operator on the console.
 */
export async function ensureAdminSeed() {
  ensureDir();
  const user = (process.env.VWP_ADMIN_USER || 'admin').trim();
  const label = process.env.VWP_ADMIN_LABEL || 'Administrator';
  const envPw = process.env.VWP_ADMIN_PASSWORD;

  /* More than one administrator, from one variable:
     VWP_ADMIN_ACCOUNTS=000001:15081947,000002:15081948

     The product shipped with two numbered administrator accounts for most of
     its life, checked in the browser against a SHA-256 digest sitting in the
     page — which the README said in as many words was not a security boundary.
     Restoring the accounts without restoring that is the point of this branch:
     the usernames and passwords are the same, but they are scrypt-hashed
     server-side and checked behind the gate like every other credential.

     Passwords are re-hashed from the environment on every boot, so this
     variable is the single source of truth for who can administer this
     install. Remove an account here and it is gone on the next restart. */
  const list = (process.env.VWP_ADMIN_ACCOUNTS || '').trim();
  if (list) {
    const seeded = await seedAccountList(list);
    if (seeded.length) return { kind: 'env-list', users: seeded };
  }

  if (envPw) {
    creds.admins[user] = { pass: await hashPassword(envPw), label, since: creds.admins[user]?.since || Date.now() };
    saveCreds();
    return { kind: 'env', user };
  }

  /* Nothing configured — the two numbered accounts, so `npm start` on a fresh
     clone opens the admin console without a setup step. Re-seeded on every
     boot, deliberately: a fresh clone and a box that has been running for a
     month must agree on what the administrator password is, or "it works on
     mine" becomes a support conversation.

     VWP_ADMIN_BUILTIN=off turns this branch off entirely and restores the
     original behaviour — nothing known in the source, a password generated
     once and printed once. */
  if (String(process.env.VWP_ADMIN_BUILTIN || '').toLowerCase() !== 'off') {
    const seeded = await seedAccountList(BUILTIN_ADMIN_ACCOUNTS);
    if (seeded.length) return { kind: 'builtin', users: seeded };
  }

  if (Object.keys(creds.admins).length > 0) {
    return { kind: 'existing', user: Object.keys(creds.admins)[0] };
  }
  const pw = randomPassword();
  creds.admins[user] = { pass: await hashPassword(pw), label, since: Date.now() };
  saveCreds();
  return { kind: 'generated', user, password: pw };
}

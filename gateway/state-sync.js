/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — the state that does not go through the money store.

   `gateway/money/store.js` can already put its collections in Postgres, and
   on a host with no disk that is what keeps the ledger. It does not keep the
   accounts. `auth.js` reads DATA_DIR/credentials.json SYNCHRONOUSLY, at
   import time, before any await in this process can have happened — which is
   deliberate and is exactly why those two files stayed on the filesystem when
   everything else moved.

   So this does not try to make auth.js asynchronous. It mirrors the files
   instead, in the one window where an await is free: BEFORE the gateway
   process starts. `scripts/hydrate-state.js` pulls them down into DATA_DIR,
   the gateway then boots and reads a populated directory exactly as it would
   on a laptop, and every subsequent write is pushed back here.

   Shape: one row per file in the same `vwp_store` table the money driver
   uses, under its own collection name, holding the parsed document. Same
   table, same service-role key, same closed row-level security — nothing new
   to provision beyond the migration that is already in supabase/migrations.

   WHAT THIS IS NOT. There is no compare-and-swap and no critical section
   here, because there is no concurrency to protect against: one container,
   one gateway, one writer. Run two and they will overwrite each other's
   accounts. If this product ever scales past a single instance, auth.js
   becomes async and reads Postgres directly — this file is the thing that
   buys the time to do that properly.
   ───────────────────────────────────────────────────────────────────────── */

import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DATA_DIR } from './config.js';

const TABLE = 'vwp_store';
const TIMEOUT_MS = 8000;

/* Long enough that a burst of writes — a sign-up touches credentials and then
   sessions — is one round trip rather than three, short enough that a crash a
   second later has nothing interesting in it. */
const DEBOUNCE_MS = 400;

/* The mirrored files, and the collection each lives in.
 *
 * A short explicit list rather than "everything in DATA_DIR": these are the
 * documents whose loss is an account lost. Uploaded files are bytes and belong
 * in object storage; the money collections already have a driver of their own
 * and must not be mirrored here as well, or two writers would fight over them. */
export const TRACKED = {
  'credentials.json': 'datadir:credentials',
  'sessions.json': 'datadir:sessions',
  /* The registry a founder's shortlist is drawn from. It is written by
     server.js with writeFileSync, never through the money store, so on a
     disk-less host every verification an administrator performed is undone by
     the next spin-down — which is exactly what "0 verified mentors" in the
     founder portal was. */
  'mentors.json': 'datadir:mentors',
  /* The rooms those mentors are met in, the conversation around them, and the
     tickets raised about them. Same writer, same fate. */
  'meetings.json': 'datadir:meetings',
  'threads.json': 'datadir:threads',
  'support.json': 'datadir:support',
  /* Who is on the team and whether their ID card still verifies — see
     gateway/team.js. Losing it would re-seed, re-activating anyone switched off. */
  'team.json': 'datadir:team',
  /* The Experts engine's own store. It is a SEPARATE PROCESS and cannot call
     schedulePush, so these are polled rather than pushed — see mirror() at the
     foot of this file. They are here because a founder's brief and the booking
     it produced are the product working; losing them on a spin-down is the
     same failure as losing the mentor they booked. Reached through DATA_DIR
     only in a container, where config.js sets DATA_DIR_OVERRIDE for the child;
     on a laptop the engine keeps its own features/experts/data and none of
     this runs. */
  'experts/briefs.json': 'experts:briefs',
  'experts/bookings.json': 'experts:bookings',
  'experts/threads.json': 'experts:threads',
  'experts/pitches.json': 'experts:pitches',
};

/* Which of the tracked files nothing in THIS process writes. */
const POLLED = [
  'experts/briefs.json',
  'experts/bookings.json',
  'experts/threads.json',
  'experts/pitches.json',
];

const trim = (v) => String(v ?? '').trim();
const url = () => trim(process.env.SUPABASE_URL).replace(/\/+$/, '');

/* The service-role key, for the same reason the money driver needs it: the
   store table has row-level security on and no policies, so every other role
   is refused. */
const serviceKey = () => trim(process.env.SUPABASE_SERVICE_ROLE_KEY);

/* Asked for, explicitly — never inferred from the keys being present.

   config.js reads .env into process.env, so on the laptop of anyone who has
   ever run this against the shared Supabase project the keys ARE set. If
   that were enough to switch this on, `npm start` would quietly push a
   developer's local accounts over the deployed ones. The container turns it
   on for itself (see the Dockerfile); nothing else does. */
export function requested() {
  return trim(process.env.VWP_STATE_SYNC).toLowerCase() === 'on';
}

export function configured() {
  return Boolean(url() && serviceKey());
}

export function enabled() {
  return requested() && configured();
}

/** What is missing, for a caller that has decided this ought to be on. */
export function whatIsMissing() {
  const missing = [];
  if (!url()) missing.push('SUPABASE_URL');
  if (!serviceKey()) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  return missing;
}

async function rest(path, opts = {}) {
  const res = await fetch(`${url()}/rest/v1/${path}`, {
    ...opts,
    headers: {
      apikey: serviceKey(),
      authorization: `Bearer ${serviceKey()}`,
      'content-type': 'application/json',
      ...opts.headers,
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  if (!res.ok) {
    const detail = (body && (body.message || body.hint || body.details)) || res.statusText;
    const err = new Error(`state-sync: ${res.status} ${detail}`);
    err.status = res.status;
    throw err;
  }
  return body;
}

/**
 * Bring DATA_DIR up to what Supabase holds. Run BEFORE the gateway starts.
 *
 * A collection with no row yet is not an error and not a warning — it is the
 * first boot of a fresh install, and writing an empty file over it would be
 * worse than leaving it alone. Anything else throws, and the caller is
 * expected to refuse to start on it: booting with an empty credentials.json
 * would look like "all the accounts are gone" and then push that emptiness
 * over the good copy on the first sign-up.
 */
export async function pull() {
  const restored = [];
  for (const [file, collection] of Object.entries(TRACKED)) {
    const rows = await rest(
      `${TABLE}?collection=eq.${encodeURIComponent(collection)}&select=value`,
    );
    const row = Array.isArray(rows) && rows.length ? rows[0] : null;
    if (!row || row.value === null || row.value === undefined) continue;
    const path = join(DATA_DIR, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, `${JSON.stringify(row.value, null, 2)}\n`);
    restored.push(file);
  }
  return restored;
}

/** Write one file up, now, and wait for it. Throws on failure. */
export async function pushNow(file) {
  const collection = TRACKED[file];
  if (!collection) throw new Error(`state-sync: ${file} is not a tracked file`);
  const path = join(DATA_DIR, file);
  if (!existsSync(path)) return false;

  let value;
  try {
    value = JSON.parse(readFileSync(path, 'utf8'));
  } catch (err) {
    throw new Error(`state-sync: ${file} is not readable as JSON (${err.message})`);
  }

  /* `version` and `updated_at` are deliberately absent from the payload: on a
     conflict PostgREST updates only the columns it was given, so the money
     driver's version column is left alone and the table's trigger keeps
     updated_at honest. */
  await rest(`${TABLE}?on_conflict=collection`, {
    method: 'POST',
    headers: { prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({ collection, value }),
  });
  return true;
}

const timers = new Map();
const inflight = new Set();
let failures = 0;

/** True while the last attempt for any file failed. Read by /api/health. */
export function degraded() {
  return failures > 0;
}

function run(file) {
  const p = pushNow(file)
    .then(() => {
      if (failures) {
        console.log(`  state-sync: ${file} saved — recovered after ${failures} failure(s).`);
        failures = 0;
      }
    })
    .catch((err) => {
      failures += 1;
      /* Loud, and in the shape of the refusal banner, because a silent failure
         here is indistinguishable from working right up until the restart that
         takes the accounts with it. */
      console.log('');
      console.log('  ─────────────────────────────────────────────');
      console.log(`   STATE NOT SAVED — ${file} did not reach Supabase.`);
      console.log(`     ${err.message}`);
      console.log('     This deploy has no disk. Anything written since the last');
      console.log('     successful save is lost on the next restart. Fix it before');
      console.log('     anyone else signs up.');
      console.log('  ─────────────────────────────────────────────');
      console.log('');
    })
    .finally(() => inflight.delete(p));
  inflight.add(p);
  return p;
}

/** Note that a file changed. Coalesced, and never awaited by the caller. */
export function schedulePush(file) {
  if (!enabled()) return;
  const existing = timers.get(file);
  if (existing) clearTimeout(existing);
  timers.set(file, setTimeout(() => { timers.delete(file); run(file); }, DEBOUNCE_MS));
}

/**
 * Watch the files this process does not write, and push the ones that change.
 *
 * `schedulePush` is called from the write site, which is the right design and
 * is unavailable for the Experts engine: it is a child process with its own
 * copy of this module and its own DATA_DIR. Polling mtimes is the cheap,
 * portable half of the same job — four stat() calls every fifteen seconds
 * against a directory that is already in page cache.
 *
 * The first tick records a baseline WITHOUT pushing. At that point the files
 * are either what pull() just restored or the empty defaults the engine writes
 * on a first boot, and neither is worth a round trip.
 */
export function mirror(intervalMs = 15000) {
  if (!enabled()) return () => {};
  const seen = new Map();
  const tick = () => {
    for (const file of POLLED) {
      let mtime;
      try { mtime = statSync(join(DATA_DIR, file)).mtimeMs; } catch { continue; }
      if (seen.has(file) && seen.get(file) !== mtime) schedulePush(file);
      seen.set(file, mtime);
    }
  };
  tick();
  const timer = setInterval(tick, intervalMs);
  timer.unref?.();
  return () => clearInterval(timer);
}

/** Send anything still debounced and wait for every push to settle. */
export async function flush() {
  if (!enabled()) return;
  for (const [file, timer] of [...timers]) {
    clearTimeout(timer);
    timers.delete(file);
    run(file);
  }
  await Promise.allSettled([...inflight]);
}

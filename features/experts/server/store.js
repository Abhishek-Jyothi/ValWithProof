/* ─────────────────────────────────────────────────────────────
   JSON data layer.

   Files live in /data and are the source of truth. Writes go through a
   per-file serialized queue and land via atomic rename, so a crash or two
   concurrent requests can never leave a half-written file on disk.
   ───────────────────────────────────────────────────────────── */

import { readFile, writeFile, rename, mkdir, access } from 'node:fs/promises';
import { join } from 'node:path';
import { DATA_DIR } from './config.js';
import { verifiedMentors, registrySessions, invalidateRegistry, REGISTRY_API } from './registry.js';

const cache = new Map();   // name -> parsed JSON
const queues = new Map();  // name -> promise chain

const pathFor = name => join(DATA_DIR, `${name}.json`);

const DEFAULTS = {
  mentors: [],
  bookings: [],
  threads: [],
  pitches: [],
  briefs: [],
  tickets: [],
  account: {
    name: 'Abhishek Jyothi',
    company: 'Loomly Ops',
    email: 'sunnyabhishek556@gmail.com',
    phone: '+91 88866 40021',
    tz: 'IST (UTC+5:30)',
    tzOff: 5.5,
    workingHours: [9, 22]
  }
};

/* `wallet` was here. Meetings are free, so nothing creates or reads a wallet
   any more. An existing data/wallet.json is left alone rather than deleted —
   it is a real ledger, and deleting real records to tidy up is not a fix. */

export async function init() {
  await mkdir(DATA_DIR, { recursive: true });
  for (const name of Object.keys(DEFAULTS)) {
    try {
      await access(pathFor(name));
    } catch {
      await writeFile(pathFor(name), JSON.stringify(DEFAULTS[name], null, 2) + '\n', 'utf8');
    }
  }
}

export async function read(name) {
  if (cache.has(name)) return cache.get(name);
  let parsed;
  try {
    parsed = JSON.parse(await readFile(pathFor(name), 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') parsed = structuredClone(DEFAULTS[name] ?? null);
    else throw new Error(`data/${name}.json is not valid JSON: ${err.message}`);
  }
  cache.set(name, parsed);
  return parsed;
}

/* Serialize writes per file. Each mutation gets the current value, returns the
   next one, and the result is flushed to disk before the next mutation runs. */
export function update(name, mutator) {
  const prev = queues.get(name) ?? Promise.resolve();
  const next = prev.then(async () => {
    const current = await read(name);
    const value = await mutator(current);
    const out = value === undefined ? current : value;
    cache.set(name, out);
    await flush(name, out);
    return out;
  });
  queues.set(name, next.catch(() => {}));
  return next;
}

async function flush(name, value) {
  const target = pathFor(name);
  const tmp = `${target}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify(value, null, 2) + '\n', 'utf8');
  await rename(tmp, target);   // atomic on the same filesystem
}

/**
 * Mentors, from both places they can come from.
 *
 * `data/mentors.json` here is this app's own store — seeded fixtures, and
 * anything created through POST /api/mentors. The product registry is the
 * list an administrator verified in the admin console, which is where real
 * mentors actually come from now.
 *
 * Local records win on a clash: if something in this store carries the same
 * id, it has been edited here and that edit is the newer fact.
 *
 * Reads only. `update('mentors', …)` still writes to the local file alone —
 * nothing in this app is allowed to change somebody's verification.
 */
export async function mentors() {
  const local = await read('mentors');
  const registry = await verifiedMentors();
  if (!registry.length) return local;
  const seen = new Set(local.map(m => m.id));
  return [...local, ...registry.filter(m => !seen.has(m.id))];
}

/**
 * One write this app is allowed to make against the product registry: adding
 * a delivered session to a verified mentor's count, when a booking made here
 * is completed here. Everything else about a registry mentor — their profile,
 * and above all their verification — is the gateway's to change.
 *
 * Failure is swallowed on purpose. A booking that completed did complete; a
 * counter that could not be incremented is not a reason to fail the request.
 */
export async function bumpRegistrySessions(mentorId) {
  try {
    const res = await fetch(`${REGISTRY_API}/api/mentors/${encodeURIComponent(mentorId)}`, {
      method: 'PATCH',
      headers: {
        'content-type': 'application/json',
        /* The registry PATCH route is administrator-only now. This is not an
           administrator; it is the product recording its own bookkeeping, and
           the shared token is how it says so. Absent (unset token) the gateway
           will simply refuse, and the swallow below keeps that from failing a
           booking that did complete. */
        ...(process.env.VWP_INTERNAL_TOKEN ? { 'x-vwp-internal': process.env.VWP_INTERNAL_TOKEN } : {}),
      },
      body: JSON.stringify({ sessions: await registrySessions(mentorId) }),
    });
    if (!res.ok) throw new Error(`gateway answered ${res.status}`);
    invalidateRegistry();
  } catch (err) {
    console.log(`  could not record the session against the registry: ${err.message}`);
  }
}

/* Test/CLI helper — drop cached state so the next read hits disk. */
export function invalidate(name) {
  if (name) cache.delete(name); else cache.clear();
}

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

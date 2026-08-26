/* ─────────────────────────────────────────────────────────────────────────
   Storage driver — Supabase Postgres.

   The one to use when this product runs somewhere its filesystem is a lie.

   The JSON driver next door is correct and is the right default: one process,
   one disk, a promise chain per collection, an atomic rename. Every one of
   those properties is true on a laptop and on a single container with a
   volume attached. None of them survives the two things a deploy does —
   a container with an ephemeral filesystem, where the ledger is gone on the
   next restart, and a second instance, where two promise chains each believe
   they hold a lock that neither of them has.

   ── the critical section, without a transaction ──────────────────────────

   `mutate` has to guarantee that `fn` sees a value nothing else changes
   between its read and its write. In Postgres the direct way is
   `SELECT … FOR UPDATE` inside a transaction, and it is not available here:
   a transaction has to span a round trip while arbitrary JavaScript runs, and
   PostgREST — which is what Supabase exposes over HTTP — has no way to hold
   one open across two requests.

   So this uses compare-and-swap instead, which needs no transaction and is
   exactly as safe:

     1. read the row, and its `version`
     2. run `fn` on the value
     3. write the new value ONLY IF the version is still what was read
     4. if it is not, somebody else got there first — start again from 1

   Step 3 is one `PATCH` with `version=eq.<what we read>` in the filter.
   Postgres evaluates that predicate under the row lock it takes for the
   UPDATE, so two writers racing cannot both match. The loser updates zero
   rows, is told so, and retries against the value the winner wrote.

   That is a real mutual exclusion across any number of processes, which is
   the whole reason this driver exists. It costs a retry under contention;
   the JSON driver costs correctness.

   ── and what it does NOT cover ───────────────────────────────────────────

   `gateway/auth.js` — credentials and sessions — does not come through this
   module. It reads and writes DATA_DIR synchronously at import time, which is
   before any await in this process can have happened.

   Stated plainly rather than left to be discovered: **switching this driver on
   does not make the deployment stateless.** Everything money, notifications,
   investors, introductions and founder profiles touches becomes durable and
   multi-process-safe; who can sign in does not. A deployment still needs a
   persistent disk for DATA_DIR, or a restart forgets every account.

   ── the table ────────────────────────────────────────────────────────────

   One table, one row per collection. See supabase/migrations/. It is
   deliberately not one table per collection: the shape above this driver is
   "a named JSON document with a critical section", and modelling each one
   properly in SQL would mean rewriting every module that reads it. That is a
   worthwhile project and it is not this one.
   ───────────────────────────────────────────────────────────────────────── */

export const name = 'supabase';

const TABLE = 'vwp_store';
const MAX_ATTEMPTS = 8;
const TIMEOUT_MS = 8000;

const trim = (v) => String(v ?? '').trim();
const url = () => trim(process.env.SUPABASE_URL).replace(/\/+$/, '');

/* The SERVICE ROLE key, not the anon one. This table is not readable by
   anybody's browser — the migration turns row-level security on and writes no
   policies, which means every anon and authenticated request is refused and
   only the service role gets through. That key never leaves this process. */
const serviceKey = () => trim(process.env.SUPABASE_SERVICE_ROLE_KEY);

function assertConfigured() {
  if (!url() || !serviceKey()) {
    throw new Error(
      'VWP_STORE=supabase needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. '
      + 'The service-role key is required because this table is closed to every other role.',
    );
  }
}

function headers(extra) {
  return {
    apikey: serviceKey(),
    authorization: `Bearer ${serviceKey()}`,
    'content-type': 'application/json',
    ...extra,
  };
}

async function rest(path, opts = {}) {
  const res = await fetch(`${url()}/rest/v1/${path}`, {
    ...opts,
    headers: headers(opts.headers),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  if (!res.ok) {
    const detail = (body && (body.message || body.hint || body.details)) || res.statusText;
    const err = new Error(`Supabase store: ${res.status} ${detail}`);
    err.status = res.status;
    err.body = body;
    throw err;
  }
  return body;
}

/* A per-process cache of the last value read, and the version it came with.
   Not an optimisation that can go stale dangerously: `mutate` always re-reads
   before writing, and a failed compare-and-swap re-reads again. The cache
   only spares `read()` a round trip for callers that just want to look. */
const cache = new Map();     // collection -> { value, version }

/* One promise chain per collection, exactly as the JSON driver has. It is not
   the safety mechanism here — the compare-and-swap is — but it stops this
   process from racing against ITSELF and burning retries on contention it
   could simply have queued. */
const queues = new Map();

async function fetchRow(collection) {
  const rows = await rest(
    `${TABLE}?collection=eq.${encodeURIComponent(collection)}&select=value,version`,
  );
  return Array.isArray(rows) && rows.length ? rows[0] : null;
}

/**
 * Create the row if it is not there yet, and return whatever is there after.
 *
 * `resolution=ignore-duplicates` makes the insert a no-op when another
 * process created it first, which is the only outcome worth having: two
 * gateways booting together must not turn into one of them failing.
 */
async function ensureRow(collection, fallback) {
  await rest(`${TABLE}?on_conflict=collection`, {
    method: 'POST',
    headers: { prefer: 'resolution=ignore-duplicates,return=minimal' },
    body: JSON.stringify({ collection, value: fallback ?? {}, version: 1 }),
  });
  const row = await fetchRow(collection);
  if (!row) throw new Error(`Supabase store: could not create or read "${collection}"`);
  return row;
}

export async function read(collection, fallback) {
  assertConfigured();
  const hit = cache.get(collection);
  if (hit) return hit.value;
  let row = await fetchRow(collection);
  if (!row) row = await ensureRow(collection, structuredClone(fallback ?? {}));
  cache.set(collection, { value: row.value, version: row.version });
  return row.value;
}

/** Read past the cache. Every attempt inside `mutate` starts here. */
async function readFresh(collection, fallback) {
  let row = await fetchRow(collection);
  if (!row) row = await ensureRow(collection, structuredClone(fallback ?? {}));
  cache.set(collection, { value: row.value, version: row.version });
  return row;
}

export function mutate(collection, fallback, fn) {
  assertConfigured();
  const prev = queues.get(collection) ?? Promise.resolve();
  const next = prev.then(() => attempt(collection, fallback, fn, 0));
  /* The chain has to survive a rejected link, or one failed mutation wedges
     every later one on that collection. The rejection still reaches THIS
     caller — the same rule the JSON driver follows. */
  queues.set(collection, next.then(() => {}, () => {}));
  return next;
}

async function attempt(collection, fallback, fn, tries) {
  const row = await readFresh(collection, fallback);
  const result = await fn(row.value);

  /* Same envelope contract as the JSON driver: `{ value, out }` hands
     something back to the caller alongside the new contents, a bare value is
     the new collection, and `undefined` means nothing changed. */
  const isEnvelope = result && typeof result === 'object' && 'value' in result && 'out' in result;
  const value = isEnvelope ? result.value : result;
  const out = isEnvelope ? result.out : value;

  if (value === undefined) return out;

  /* The compare-and-swap. `version=eq.<what we read>` is evaluated under the
     row lock Postgres takes for the UPDATE, so of two writers racing on the
     same version exactly one matches a row. */
  const updated = await rest(
    `${TABLE}?collection=eq.${encodeURIComponent(collection)}&version=eq.${row.version}`,
    {
      method: 'PATCH',
      headers: { prefer: 'return=representation' },
      body: JSON.stringify({
        value,
        version: row.version + 1,
        updated_at: new Date().toISOString(),
      }),
    },
  );

  if (Array.isArray(updated) && updated.length === 1) {
    cache.set(collection, { value: updated[0].value, version: updated[0].version });
    return out;
  }

  /* Zero rows: somebody else wrote between the read and the write. Drop the
     cached version, and run `fn` again against what they wrote — NOT the
     value this attempt computed, which was derived from a state that is no
     longer the truth. */
  cache.delete(collection);
  if (tries + 1 >= MAX_ATTEMPTS) {
    throw new Error(
      `Supabase store: "${collection}" was changed by another writer ${MAX_ATTEMPTS} times running. `
      + 'Something is writing to it in a tight loop.',
    );
  }
  /* A short randomised back-off. Two processes retrying in lockstep collide
     again on the next attempt; a few milliseconds of jitter separates them. */
  await new Promise((r) => setTimeout(r, 5 + Math.floor(Math.random() * 25)));
  return attempt(collection, fallback, fn, tries + 1);
}

export function invalidate(collection) {
  if (collection) cache.delete(collection); else cache.clear();
}

/**
 * Is the table reachable, and does it behave?
 *
 * Called from the boot check rather than at import, so a misconfigured
 * deployment says which of the four likely things is wrong instead of
 * throwing a stack trace out of a route ten minutes later.
 */
export async function healthy() {
  try {
    assertConfigured();
    await read('__healthcheck', { ok: true });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err.message,
      hint: err.status === 404
        ? `The ${TABLE} table does not exist. Run supabase/migrations/0001_vwp_store.sql.`
        : err.status === 401 || err.status === 403
          ? 'The key was refused. This driver needs SUPABASE_SERVICE_ROLE_KEY, not the anon key.'
          : 'Check SUPABASE_URL, and that this host can reach it.',
    };
  }
}

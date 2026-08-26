/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — persistence for the things that must not be lost.

   THE ONLY MODULE IN THE MONEY LAYER THAT TOUCHES STORAGE.

   experts.js, razorpay.js and routes.js all come through here and
   know nothing about where the bytes end up — no file paths, no SQL, no
   imports from node:fs anywhere above this line. That is deliberate, and it
   is what makes moving off the filesystem a one-file change rather than a
   rewrite of everything that handles money.

   The driver is chosen by VWP_STORE:

     json      files in DATA_DIR, serialized per file, atomic rename  (default)
     memory    nothing on disk — tests and throwaway demos
     supabase  a row per collection in Postgres, compare-and-swap on a version
               column. The one to use where the filesystem does not survive a
               restart, or where more than one process is serving.

   The contract a driver has to meet is the three functions below and the
   critical-section guarantee described under them. `drivers/supabase.js` is
   the worked example of meeting it without a filesystem; its header explains
   why a compare-and-swap is used rather than SELECT … FOR UPDATE, and what
   the supabase driver does NOT make stateless (credentials and sessions,
   which are read synchronously at import time in auth.js and never come
   through here). docs/DEPLOY-PRODUCTION.md is the deployment guide.

   ── the critical section ─────────────────────────────────────────────────

   `mutate(collection, fallback, fn)` is the whole of the safety story.
   `fn(current)` runs with nothing else mutating that collection between its
   read and its write, and anything it throws leaves the collection exactly as
   it was — which is how a refused booking leaves no trace rather than
   half of one.

   The important caveat, stated here rather than buried: the `json` and
   `memory` drivers obtain that guarantee from a per-process promise chain. It
   is real in ONE Node process and worthless across two. Run this product
   behind more than one process on either of those and one payment can admit
   two sessions.

   `supabase` is the driver that holds up across processes, because its
   guarantee comes from Postgres rather than from a promise.
   ───────────────────────────────────────────────────────────────────────── */

import { randomBytes } from 'node:crypto';
import * as jsonDriver from './drivers/json.js';
import * as memoryDriver from './drivers/memory.js';
import * as supabaseDriver from './drivers/supabase.js';

const DRIVERS = { json: jsonDriver, memory: memoryDriver, supabase: supabaseDriver };

const requested = (process.env.VWP_STORE || 'json').trim().toLowerCase();
const driver = DRIVERS[requested];

if (!driver) {
  /* An unknown driver is a misconfiguration, and the failure mode of guessing
     is "your money went somewhere you did not intend". Refuse at boot. */
  throw new Error(
    `VWP_STORE="${requested}" is not a storage driver. Available: ${Object.keys(DRIVERS).join(', ')}. `
    + 'See gateway/money/drivers/README.md to add one.',
  );
}

/** Which driver is live, for /api/admin/money and the boot banner. */
export const storeName = driver.name;

/** Current value of a collection, or a clone of `fallback` if it has none. */
export const readJson = (collection, fallback) => driver.read(collection, fallback);

/** The critical section. See the header. */
export const mutate = (collection, fallback, fn) => driver.mutate(collection, fallback, fn);

/** Drop cached state so the next read hits the source. Test/CLI helper. */
export const invalidate = (collection) => driver.invalidate(collection);

/* ───────────────────────────────────────────────────────────────── ids ──── */

/* Prefixed, roughly sortable, and random enough that two never collide. The
   prefix is there so an id in a log says what kind of thing it names without
   anybody having to look it up. */
export const id = (prefix) =>
  `${prefix}_${Date.now().toString(36)}${randomBytes(4).toString('hex')}`;

# Storage drivers

`money/store.js` is the only module in the money layer that touches storage.
`experts.js`, `razorpay.js` and `routes.js` all go through it and
know nothing about where bytes end up. Swapping the backing store is therefore
one file, and this folder is where that file goes.

## The contract

A driver exports four things:

```js
export const name = 'json';

/** Current value of a collection, or a structural clone of `fallback`. */
export async function read(collection, fallback) { … }

/**
 * THE CRITICAL SECTION. Everything below depends on this being honest.
 *
 * Runs fn(current) with NOTHING ELSE mutating this collection between the
 * read and the write. fn returns either the next value, or an envelope
 * { value, out } when the caller needs something back (the transaction that
 * was just written, say) alongside the new contents.
 *
 * fn throwing must leave the collection EXACTLY as it was. That is how
 * a refused booking leaves no trace instead of half of one.
 */
export async function mutate(collection, fallback, fn) { … }

/** Drop any cache so the next read hits the source. */
export function invalidate(collection) { … }
```

## What "serialized" has to mean

This is the part that is easy to get wrong, and getting it wrong loses money
rather than throwing an error.

`mutate` must guarantee that no other writer observes the collection between
`fn`'s read and `fn`'s write. Two requests claiming the same payment at
the same instant must not both succeed.

| Runtime | How the guarantee is obtained |
|---|---|
| **One Node process** (the gateway today) | A promise chain per collection. There is one thread and no `await` between check and write, so nothing can interleave. Real, not approximate. |
| **Many processes / serverless** | A promise chain is **worthless** — each invocation has its own. The database must provide it: `SELECT … FOR UPDATE`, a conditional write, or an atomic `UPDATE … WHERE balance >= cost RETURNING`. |

A driver that cannot provide the guarantee must not pretend to. Better to fail
loudly at boot than to double-spend quietly in production.

## Shipped

| Driver | `VWP_STORE` | Use |
|---|---|---|
| `json.js` | `json` *(default)* | Files in `DATA_DIR`, serialized per file, written via `rename(2)`. Correct for the single-process gateway. |
| `memory.js` | `memory` | Nothing on disk. For tests and throwaway demos. |

## Writing a Postgres driver

The one you would add for a serverless deploy. Sketch, so the shape is not in
doubt:

```sql
create table money_collections (
  name text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
```

```js
export async function mutate(collection, fallback, fn) {
  return withTransaction(async (tx) => {
    // FOR UPDATE is the whole driver. Without it this is not a critical
    // section, it is a race with extra steps.
    const row = await tx.query(
      'select value from money_collections where name = $1 for update',
      [collection],
    );
    const current = row.rows[0]?.value ?? structuredClone(fallback);
    const result = await fn(current);
    const isEnvelope = result && typeof result === 'object' && 'value' in result && 'out' in result;
    const value = isEnvelope ? result.value : result;
    if (value !== undefined) {
      await tx.query(
        `insert into money_collections (name, value) values ($1, $2)
         on conflict (name) do update set value = $2, updated_at = now()`,
        [collection, value],
      );
    }
    return isEnvelope ? result.out : value;
  });
}
```

Two notes before you write it:

**No caching.** The JSON driver caches because it owns the file. A Postgres
driver has other writers and must read inside the transaction every time.

**A document per collection is a starting point, not the end.** One `jsonb`
row per collection keeps the driver a drop-in, but the whole ledger becomes
one row that every write rewrites. Past a few thousand transactions, give
`expert_bookings` and `payment_events` real tables with real indexes and let
those two collections use a specialised driver. The contract above is the
compatibility layer, not the target schema.

See `docs/DEPLOY-VERCEL.md` for what can and cannot move to serverless.

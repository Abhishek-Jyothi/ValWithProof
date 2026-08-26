/* ─────────────────────────────────────────────────────────────────────────
   Storage driver — JSON files.

   The default, and the right one for the gateway as it runs today: one Node
   process, one filesystem, no other writer.

   Two properties, and everything in experts.js depends on them:

     SERIALIZED   One promise chain per collection. Two requests claiming the
                  same payment at once do not interleave — the second
                  one's read happens after the first one's write. In a single
                  threaded process with no `await` between check and write,
                  that is a real guarantee rather than an approximation.

                  It is ALSO the reason this driver cannot be used behind more
                  than one process. A promise chain is per-process; two
                  gateways sharing a disk would both think they had the lock.
                  See drivers/README.md before deploying this anywhere plural.

     ATOMIC       Writes go to a temp file and are moved into place with
                  rename(2), atomic on one filesystem. A crash mid-write
                  leaves the previous complete file, never half of the new
                  one. A ledger that can be truncated by a power cut is not a
                  ledger.
   ───────────────────────────────────────────────────────────────────────── */

import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { DATA_DIR } from '../../config.js';

export const name = 'json';

const cache = new Map();
const queues = new Map();

const pathFor = (collection) => join(DATA_DIR, `${collection}.json`);

export async function read(collection, fallback) {
  if (cache.has(collection)) return cache.get(collection);
  let parsed;
  try {
    parsed = JSON.parse(await readFile(pathFor(collection), 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') {
      parsed = structuredClone(fallback);
    } else {
      /* A corrupt financial file is not something to paper over with an empty
         default — that would silently zero every balance on the box. Refuse
         loudly and let the operator decide. */
      throw new Error(`data/${collection}.json is not valid JSON (${err.message}). Refusing to start from empty — restore it or move it aside deliberately.`);
    }
  }
  cache.set(collection, parsed);
  return parsed;
}

export function mutate(collection, fallback, fn) {
  const prev = queues.get(collection) ?? Promise.resolve();
  const next = prev.then(async () => {
    const current = await read(collection, fallback);
    const result = await fn(current);
    /* A mutator may return { value, out } to hand something back to the
       caller alongside the new contents. A bare value means "this is the new
       collection". `value === undefined` means "nothing changed". */
    const isEnvelope = result && typeof result === 'object' && 'value' in result && 'out' in result;
    const value = isEnvelope ? result.value : result;
    if (value !== undefined) {
      cache.set(collection, value);
      await flush(collection, value);
    }
    return isEnvelope ? result.out : value;
  });
  /* The chain must survive a rejected link, or one failed mutation would
     wedge every later one on that collection. The rejection still reaches
     THIS caller. */
  queues.set(collection, next.then(() => {}, () => {}));
  return next;
}

async function flush(collection, value) {
  const target = pathFor(collection);
  await mkdir(DATA_DIR, { recursive: true });
  const tmp = `${target}.${process.pid}.tmp`;
  await writeFile(tmp, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
  await rename(tmp, target);   // atomic on the same filesystem
}

export function invalidate(collection) {
  if (collection) cache.delete(collection); else cache.clear();
}

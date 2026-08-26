/* ─────────────────────────────────────────────────────────────────────────
   Storage driver — memory.

   Nothing is written anywhere. The process exits and every balance goes with
   it, which is exactly right for a test or a throwaway demo and exactly wrong
   for anything else.

   It exists for two reasons worth the file:

     • It proves the driver seam is real. If the money layer can run on a
       store with no filesystem at all, then nothing above store.js has
       secretly grown a dependency on files — which is the thing a seam is
       supposed to guarantee and the thing that quietly stops being true.

     • It is the fast path for tests that do not care about persistence.

   The serialization guarantee is the same promise chain the JSON driver uses,
   and carries the same caveat: it is per-process and means nothing across
   more than one. See drivers/README.md.
   ───────────────────────────────────────────────────────────────────────── */

export const name = 'memory';

const store = new Map();
const queues = new Map();

export async function read(collection, fallback) {
  if (!store.has(collection)) store.set(collection, structuredClone(fallback));
  return store.get(collection);
}

export function mutate(collection, fallback, fn) {
  const prev = queues.get(collection) ?? Promise.resolve();
  const next = prev.then(async () => {
    const current = await read(collection, fallback);
    const result = await fn(current);
    const isEnvelope = result && typeof result === 'object' && 'value' in result && 'out' in result;
    const value = isEnvelope ? result.value : result;
    if (value !== undefined) store.set(collection, value);
    return isEnvelope ? result.out : value;
  });
  queues.set(collection, next.then(() => {}, () => {}));
  return next;
}

export function invalidate(collection) {
  if (collection) store.delete(collection); else store.clear();
}

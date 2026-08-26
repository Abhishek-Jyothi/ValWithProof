/**
 * In-process LRU with TTL.
 *
 * Recommendations are pure functions of (idea, options, catalogue), so the
 * same idea twice should not cost a second model call. In-process is the right
 * scope: this is a latency and cost optimisation, not shared state, and adding
 * Redis for it would trade a real dependency for an imagined problem. If the
 * service is ever running on more than one instance, the worst case is a cache
 * miss.
 */
export class TtlCache<T> {
  private readonly store = new Map<string, { value: T; expiresAt: number }>();

  constructor(
    private readonly ttlMs: number,
    private readonly maxEntries: number,
  ) {}

  get(key: string): T | undefined {
    const hit = this.store.get(key);
    if (!hit) return undefined;
    if (hit.expiresAt < Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    // Re-insert to move it to the end: Map preserves insertion order, which
    // gives LRU eviction for free.
    this.store.delete(key);
    this.store.set(key, hit);
    return hit.value;
  }

  set(key: string, value: T): void {
    if (this.store.size >= this.maxEntries) {
      const oldest = this.store.keys().next();
      if (!oldest.done) this.store.delete(oldest.value);
    }
    this.store.set(key, { value, expiresAt: Date.now() + this.ttlMs });
  }

  clear(): void {
    this.store.clear();
  }

  get size(): number {
    return this.store.size;
  }
}

/** Stable key regardless of property order in the request body. */
export function stableKey(input: unknown): string {
  return JSON.stringify(input, (_key, value) => {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return Object.keys(value as Record<string, unknown>)
        .sort()
        .reduce<Record<string, unknown>>((acc, key) => {
          acc[key] = (value as Record<string, unknown>)[key];
          return acc;
        }, {});
    }
    return value;
  });
}

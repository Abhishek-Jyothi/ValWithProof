/**
 * Deterministic helpers shared by every stage of the pipeline.
 * Nothing in here may use Math.random(), Date.now() or any I/O:
 * the same input must always produce byte-identical output.
 */

/** FNV-1a 32-bit hash -> stable short id. Used for build ids and node keys. */
export function hash(input) {
  const str = typeof input === 'string' ? input : stableStringify(input);
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36).padStart(7, '0');
}

/** JSON.stringify with sorted keys so hashes are order-independent. */
export function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return '[' + value.map(stableStringify).join(',') + ']';
  const keys = Object.keys(value).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + stableStringify(value[k])).join(',') + '}';
}

export function slug(text = '') {
  return String(text)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export function titleCase(text = '') {
  return String(text)
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Naive but deterministic pluraliser. Good enough for interface copy. */
export function plural(word = '') {
  const w = String(word).trim();
  if (!w) return w;
  if (/(s|x|z|ch|sh)$/i.test(w)) return w + 'es';
  if (/[^aeiou]y$/i.test(w)) return w.slice(0, -1) + 'ies';
  return w + 's';
}

export function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

/** Deep merge where arrays are replaced, objects merged. Right side wins. */
export function deepMerge(base, patch) {
  if (patch === undefined) return clone(base);
  if (base === null || typeof base !== 'object' || Array.isArray(base)) return clone(patch);
  if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) return clone(patch);
  const out = clone(base);
  for (const key of Object.keys(patch)) out[key] = deepMerge(base[key], patch[key]);
  return out;
}

/** Read `a.b.0.c` out of an object. Returns undefined when any hop is missing. */
export function get(obj, path, fallback = undefined) {
  if (!path) return fallback;
  let cur = obj;
  for (const part of String(path).split('.')) {
    if (cur === null || cur === undefined) return fallback;
    cur = cur[part];
  }
  return cur === undefined ? fallback : cur;
}

/** Union that preserves first-seen order and de-dupes by `key` (or identity). */
export function unionBy(list, key = null) {
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (item === undefined || item === null) continue;
    const id = key ? get(item, key) : item;
    const fingerprint = typeof id === 'object' ? stableStringify(id) : String(id);
    if (seen.has(fingerprint)) continue;
    seen.add(fingerprint);
    out.push(item);
  }
  return out;
}

export function uniq(list) {
  return unionBy(list);
}

/**
 * Interpolates `{{path}}` tokens against a scope object.
 * Runs at build time, so the emitted spec contains plain strings only.
 */
export function interpolate(value, scope) {
  if (typeof value === 'string') {
    return value.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (match, path) => {
      const resolved = get(scope, path);
      return resolved === undefined || resolved === null ? '' : String(resolved);
    });
  }
  if (Array.isArray(value)) return value.map((item) => interpolate(item, scope));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = interpolate(v, scope);
    return out;
  }
  return value;
}

/** Sort helper that is stable across engines: compares by rank then by id. */
export function byRankThenId(a, b) {
  const ra = a.order ?? a.priority ?? 0;
  const rb = b.order ?? b.priority ?? 0;
  if (ra !== rb) return ra - rb;
  return String(a.id ?? '').localeCompare(String(b.id ?? ''));
}

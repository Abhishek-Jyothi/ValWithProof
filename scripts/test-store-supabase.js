/* ─────────────────────────────────────────────────────────────────────────
   The Supabase store driver, and the one claim that matters.

   That claim is: two writers racing on the same collection cannot both win.
   It is the entire reason this driver exists — the JSON driver is faster,
   simpler and correct in one process, and the only thing it cannot do is
   survive a second one.

   So this test runs a stand-in PostgREST that implements exactly the piece
   the guarantee rests on — `PATCH … &version=eq.N` matching zero rows when N
   is stale — and then hammers it with concurrent mutations that would corrupt
   a store without a critical section. If the driver's compare-and-swap is
   wrong, the final count comes out low and this fails.

   The stand-in is single-threaded JavaScript, which makes its version check
   atomic for free. That is fine: what is being tested is the DRIVER's
   behaviour when a write is rejected, not Postgres's ability to lock a row.

     node scripts/test-store-supabase.js

   Exits non-zero on any failure.
   ───────────────────────────────────────────────────────────────────────── */

import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(import.meta.url);
const ROOT = join(HERE.slice(0, HERE.lastIndexOf('/')), '..');

const PORT = Number(process.env.STUB_PORT || 8141);
const BASE = `http://127.0.0.1:${PORT}`;
const KEY = 'stub-service-role-key';

let passed = 0;
const failures = [];
const ok = (label, cond, detail = '') => {
  if (cond) { passed += 1; console.log(`  ✓ ${label}`); return true; }
  failures.push(`${label}${detail ? ` — ${detail}` : ''}`);
  console.log(`  ✗ ${label}${detail ? `\n      ${detail}` : ''}`);
  return false;
};
const section = (t) => console.log(`\n  ${t}\n  ─────────────────────────────────────────────`);

/* ── the stand-in ─────────────────────────────────────────────────────── */

const rows = new Map();          // collection -> { value, version }
let refusedWrites = 0;           // how many compare-and-swaps lost
let sawAnonKey = false;

function body(req) {
  return new Promise((resolve) => {
    let b = '';
    req.on('data', (d) => { b += d; });
    req.on('end', () => { try { resolve(JSON.parse(b || 'null')); } catch { resolve(null); } });
  });
}

const stub = createServer(async (req, res) => {
  const u = new URL(req.url, BASE);
  const send = (code, obj) => {
    res.writeHead(code, { 'content-type': 'application/json' });
    res.end(JSON.stringify(obj));
  };

  /* The driver must present the SERVICE ROLE key. Anything else means the
     table would be refused by row-level security in a real project, and a
     test that accepts it would hide exactly that misconfiguration. */
  if (req.headers.apikey !== KEY) { sawAnonKey = true; return send(401, { message: 'invalid key' }); }
  if (!u.pathname.startsWith('/rest/v1/vwp_store')) return send(404, { message: 'no such table' });

  const eq = (name) => {
    const raw = u.searchParams.get(name);
    return raw && raw.startsWith('eq.') ? decodeURIComponent(raw.slice(3)) : null;
  };
  const collection = eq('collection');

  if (req.method === 'GET') {
    const row = rows.get(collection);
    return send(200, row ? [{ value: row.value, version: row.version }] : []);
  }

  if (req.method === 'POST') {
    const b = await body(req);
    /* resolution=ignore-duplicates: a second creator is a no-op, not an
       error. Two gateways booting together must not turn into one crash. */
    if (!rows.has(b.collection)) rows.set(b.collection, { value: b.value ?? {}, version: 1 });
    return send(201, []);
  }

  if (req.method === 'PATCH') {
    const wantVersion = Number(eq('version'));
    const row = rows.get(collection);
    const b = await body(req);
    /* THE line. In Postgres this predicate is evaluated under the row lock
       taken for the UPDATE; here it is evaluated on a single thread. Either
       way, of two writers holding the same version exactly one matches. */
    if (!row || row.version !== wantVersion) {
      refusedWrites += 1;
      return send(200, []);           // zero rows updated
    }
    row.value = b.value;
    row.version = b.version;
    return send(200, [{ value: row.value, version: row.version }]);
  }

  return send(405, { message: 'nope' });
});

async function main() {
  await new Promise((r) => stub.listen(PORT, '127.0.0.1', r));

  process.env.SUPABASE_URL = BASE;
  process.env.SUPABASE_SERVICE_ROLE_KEY = KEY;

  const driver = await import('../gateway/money/drivers/supabase.js');

  section('The basics');

  ok('the driver names itself', driver.name === 'supabase');

  const first = await driver.read('demo', { items: [] });
  ok('reading a collection that does not exist yet creates it',
    Array.isArray(first.items) && first.items.length === 0);
  ok('  and it presented the service-role key', sawAnonKey === false);

  const out = await driver.mutate('demo', { items: [] }, (cur) => ({
    value: { items: [...cur.items, 'one'] },
    out: 'handed back',
  }));
  ok('a mutation writes, and hands its `out` to the caller', out === 'handed back');
  driver.invalidate();
  ok('  and the value is really there',
    (await driver.read('demo', { items: [] })).items.join() === 'one');

  const unchanged = await driver.mutate('demo', { items: [] }, () => undefined);
  ok('returning undefined changes nothing', unchanged === undefined);
  driver.invalidate();
  ok('  the value is untouched',
    (await driver.read('demo', { items: [] })).items.join() === 'one');

  /* A mutator that throws must leave the collection exactly as it was —
     that is what makes a refused booking leave no trace rather than half of
     one. */
  let threw = false;
  try {
    await driver.mutate('demo', { items: [] }, () => { throw new Error('no'); });
  } catch { threw = true; }
  ok('a mutator that throws reaches the caller', threw);
  driver.invalidate();
  ok('  and leaves the collection alone',
    (await driver.read('demo', { items: [] })).items.join() === 'one');
  ok('  and does not wedge later mutations on that collection',
    await driver.mutate('demo', { items: [] }, (c) => ({
      value: { items: [...c.items, 'two'] }, out: true,
    })) === true);

  /* ══════════════════════════════════════════════ the actual claim ═══ */
  section('Two writers, one collection');

  /* Every one of these reads the list and appends to it. Without a critical
     section they interleave — several read length 4, several write length 5,
     and appends vanish. With one, all fifty land. */
  const N = 50;
  await driver.mutate('race', { n: [] }, () => ({ value: { n: [] }, out: true }));

  const before = refusedWrites;
  await Promise.all(Array.from({ length: N }, (_, i) =>
    driver.mutate('race', { n: [] }, (cur) => ({
      value: { n: [...cur.n, i] },
      out: i,
    }))));

  driver.invalidate();
  const final = await driver.read('race', { n: [] });
  ok(`ALL ${N} CONCURRENT APPENDS SURVIVE`, final.n.length === N,
    `only ${final.n.length} of ${N} landed — the critical section is not holding`);
  ok('  and none of them is a duplicate', new Set(final.n).size === N);
  ok('  every value that went in came out',
    Array.from({ length: N }, (_, i) => i).every((i) => final.n.includes(i)));

  /* Not strictly a requirement — the promise chain inside the driver may
     serialise these before they ever reach the wire — but if compare-and-swap
     never fired at all then this test has not exercised the thing it claims
     to. Reported rather than asserted. */
  console.log(`      (compare-and-swap rejected ${refusedWrites - before} write(s) along the way)`);

  /* ── a second "process" ─────────────────────────────────────────────
     Two independent module instances, each with its own cache and its own
     promise chain — which is exactly what two containers are. The promise
     chain cannot help here; only the version check can. */
  section('Two processes, one collection');

  const other = await import(`../gateway/money/drivers/supabase.js?instance=2`);
  ok('a second instance is genuinely separate', other !== driver);

  await driver.mutate('shared', { n: [] }, () => ({ value: { n: [] }, out: true }));
  await other.invalidate();

  const M = 30;
  const beforeTwo = refusedWrites;
  await Promise.all([
    ...Array.from({ length: M }, (_, i) => driver.mutate('shared', { n: [] },
      (c) => ({ value: { n: [...c.n, `a${i}`] }, out: true }))),
    ...Array.from({ length: M }, (_, i) => other.mutate('shared', { n: [] },
      (c) => ({ value: { n: [...c.n, `b${i}`] }, out: true }))),
  ]);

  driver.invalidate();
  const shared = await driver.read('shared', { n: [] });
  ok(`ALL ${M * 2} APPENDS FROM TWO SEPARATE INSTANCES SURVIVE`,
    shared.n.length === M * 2,
    `only ${shared.n.length} of ${M * 2} landed`);
  ok('  from both of them',
    shared.n.filter((x) => x.startsWith('a')).length === M
    && shared.n.filter((x) => x.startsWith('b')).length === M);
  ok('  and the version check is what saved it', refusedWrites > beforeTwo,
    'no write was ever rejected, so nothing proved the retry path works');

  /* ═══════════════════════════════════════════════ misconfiguration ═══ */
  section('When it is set up wrong');

  const health = await driver.healthy();
  ok('the health check passes when it is right', health.ok === true, JSON.stringify(health));

  const realKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.SUPABASE_SERVICE_ROLE_KEY = '';
  const noKey = await driver.healthy();
  ok('no key is reported, not thrown', noKey.ok === false);
  ok('  and it says which key is needed', /service.role/i.test(noKey.error));
  process.env.SUPABASE_SERVICE_ROLE_KEY = realKey;

  process.env.SUPABASE_SERVICE_ROLE_KEY = 'the-anon-key-by-mistake';
  driver.invalidate();
  const wrongKey = await driver.healthy();
  ok('a refused key is reported clearly', wrongKey.ok === false);
  ok('  with the fix in the hint',
    /service.role/i.test(wrongKey.hint ?? ''), wrongKey.hint);
  process.env.SUPABASE_SERVICE_ROLE_KEY = realKey;
  driver.invalidate();

  /* ═══════════════════════════════════════════ the product on top of it ═══
     A driver that passes its own unit tests and cannot actually run the
     product is a driver nobody should trust. This boots the real gateway with
     VWP_STORE=supabase pointed at the stub and drives the paths that write:
     an investor application, an administrator's decision, an introduction and
     a notification. Every one of those goes through mutate(). */
  section('The gateway running on it');

  const dataDir = mkdtempSync(join(tmpdir(), 'vwp-store-'));
  const gwPort = 8142;
  const gw = spawn(process.execPath, [join(ROOT, 'gateway', 'server.js')], {
    cwd: ROOT,
    env: {
      ...process.env,
      VWP_SERVICES: 'none',
      VWP_STORE: 'supabase',
      VWP_DATA_DIR: dataDir,
      GATEWAY_PORT: String(gwPort),
      PORT: String(gwPort),
      HOST: '127.0.0.1',
      SUPABASE_URL: BASE,
      SUPABASE_SERVICE_ROLE_KEY: KEY,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let gwLog = '';
  gw.stdout.on('data', (d) => { gwLog += d; });
  gw.stderr.on('data', (d) => { gwLog += d; });

  try {
    const gwBase = `http://127.0.0.1:${gwPort}`;
    const until = Date.now() + 20000;
    let up = false;
    while (Date.now() < until && !up) {
      try { up = (await fetch(`${gwBase}/api/health`, { signal: AbortSignal.timeout(1200) })).ok; }
      catch { await new Promise((r) => setTimeout(r, 250)); }
    }
    if (!ok('the gateway starts with VWP_STORE=supabase', up, gwLog.slice(-600))) return;

    const agent = () => {
      let cookie = '';
      return async (path, opts = {}) => {
        const r = await fetch(gwBase + path, {
          method: opts.method || 'GET',
          headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
          body: opts.body ? JSON.stringify(opts.body) : undefined,
        });
        const set = r.headers.get('set-cookie');
        if (set) cookie = set.split(';')[0];
        let j = null;
        try { j = await r.json(); } catch { /* empty */ }
        return { status: r.status, json: j };
      };
    };

    const stamp2 = Date.now();
    const admin = agent(); const investor = agent(); const founder = agent();

    await admin('/api/auth/admin/login', { method: 'POST', body: { user: '000001', password: '15081947' } });
    const reg = await founder('/api/auth/founder/register', {
      method: 'POST', body: { name: 'Arjun Mehta', email: `st.f.${stamp2}@example.test`, password: 'founder-pass-1234' },
    });
    const fid = reg.json?.founder?.founderId;
    await founder('/api/founder/profile', {
      method: 'PUT',
      body: {
        company: 'Northwind Labs', role: 'Co-founder', stage: 'MVP live', market: 'India',
        oneLiner: 'Inventory forecasting for small manufacturers.', domains: ['B2B SaaS'],
        about: 'We help small manufacturers forecast raw material demand from purchase records without a data team.',
        challenges: ['Pricing & packaging'],
        askingFor: 'Help pricing a seat-based model against usage-based competitors.',
      },
    });
    ok('a founder profile is written through the driver',
      rows.has('founder_profiles'), `collections: ${[...rows.keys()].join(', ')}`);

    const iv = await investor('/api/auth/investor/register', {
      method: 'POST',
      body: {
        name: 'Meera Iyer', email: `st.i.${stamp2}@example.test`, password: 'investor-pass-1234',
        firm: 'Coastline Capital', type: 'Micro VC',
      },
    });
    ok('an investor application lands in Postgres',
      iv.status === 201 && rows.has('investors'));

    await admin(`/api/investors/${encodeURIComponent(iv.json.investor.id)}`, {
      method: 'PATCH', body: { status: 'active' },
    });
    const ask = await investor('/api/intros', {
      method: 'POST',
      body: { founderId: fid, pitch: 'We back inventory software in India and know this pricing question well.' },
    });
    ok('an introduction is stored', ask.status === 201 && rows.has('investor_intros'));
    ok('  and the founder was notified through the same driver',
      rows.has('notifications')
      && (await founder('/api/notifications')).json.items.some((n) => n.kind === 'investor-intro'));

    /* The point of the whole exercise: the data is in Postgres, not on the
       container's disk. A restart with a WIPED disk must still find it. */
    gw.kill();
    await new Promise((r) => setTimeout(r, 400));
    rmSync(dataDir, { recursive: true, force: true });

    const gw2 = spawn(process.execPath, [join(ROOT, 'gateway', 'server.js')], {
      cwd: ROOT,
      env: {
        ...process.env,
        VWP_SERVICES: 'none',
        VWP_STORE: 'supabase',
        VWP_DATA_DIR: mkdtempSync(join(tmpdir(), 'vwp-store2-')),
        GATEWAY_PORT: String(gwPort),
        PORT: String(gwPort),
        HOST: '127.0.0.1',
        SUPABASE_URL: BASE,
        SUPABASE_SERVICE_ROLE_KEY: KEY,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    try {
      const until2 = Date.now() + 20000;
      let up2 = false;
      while (Date.now() < until2 && !up2) {
        try { up2 = (await fetch(`${gwBase}/api/health`, { signal: AbortSignal.timeout(1200) })).ok; }
        catch { await new Promise((r) => setTimeout(r, 250)); }
      }
      ok('it restarts on a wiped disk', up2);

      const admin2 = agent();
      await admin2('/api/auth/admin/login', { method: 'POST', body: { user: '000001', password: '15081947' } });
      const stillThere = await admin2('/api/investors');
      ok('THE INVESTOR SURVIVED THE FILESYSTEM BEING DELETED',
        (stillThere.json?.investors ?? []).some((x) => x.email === `st.i.${stamp2}@example.test`),
        `saw ${(stillThere.json?.investors ?? []).length} investor(s)`);
      const introsAfter = await admin2('/api/intros');
      ok('  and so did the introduction',
        (introsAfter.json?.intros ?? []).some((x) => x.founderId === fid));
    } finally {
      gw2.kill();
    }
  } finally {
    try { gw.kill(); } catch { /* already dead */ }
    try { rmSync(dataDir, { recursive: true, force: true }); } catch { /* temp */ }
  }
}

main()
  .catch((err) => {
    failures.push(`the test itself threw: ${err.message}`);
    console.log(`\n  !! ${err.stack}`);
  })
  .finally(() => {
    stub.close();
    console.log('\n  ─────────────────────────────────────────────');
    if (failures.length) {
      console.log(`  ${passed} passed, ${failures.length} FAILED\n`);
      for (const f of failures) console.log(`    ✗ ${f}`);
      console.log('');
      process.exit(1);
    }
    console.log(`  ${passed} passed.\n`);
    process.exit(0);
  });

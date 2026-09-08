/* ─────────────────────────────────────────────────────────────────────────
   Supabase sign-in, against a Supabase that is not there.

   The gateway's whole interaction with Supabase is one request: `GET
   /auth/v1/user`, with the token the browser handed over. So this test stands
   up a small HTTP server that answers exactly that, points SUPABASE_URL at
   it, and drives the real routes.

   That is not a shortcut around testing the real thing — it is the only way
   to test the parts that matter. The interesting cases here are an
   UNCONFIRMED email address, a token for a user who has been deleted, and a
   provider that is unreachable, and none of the three can be produced on
   demand against a live project. A stub can produce all of them in a
   millisecond.

   What it deliberately does not prove: that a real Supabase project answers
   in this shape. That is pinned by the endpoint being Supabase's documented
   one and by the field names being theirs.

     node scripts/test-supabase.js --boot

   Exits non-zero on any failure.
   ───────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(import.meta.url);
const ROOT = join(HERE.slice(0, HERE.lastIndexOf('/')), '..');

const PORT = Number(process.env.PORT || 8135);
const STUB_PORT = Number(process.env.STUB_PORT || 8136);
const BASE = `http://127.0.0.1:${PORT}`;
const ANON = 'stub-anon-key';

let passed = 0;
const failures = [];
const ok = (label, cond, detail = '') => {
  if (cond) { passed += 1; console.log(`  ✓ ${label}`); return true; }
  failures.push(`${label}${detail ? ` — ${detail}` : ''}`);
  console.log(`  ✗ ${label}${detail ? `\n      ${detail}` : ''}`);
  return false;
};
const section = (t) => console.log(`\n  ${t}\n  ─────────────────────────────────────────────`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ── the stand-in ────────────────────────────────────────────────────────
   Tokens are looked up in a table this test controls, so a case like "the
   user was deleted after the token was issued" is one delete away. */
const USERS = new Map();
let stubDown = false;
let stubSawApiKey = null;

const stub = createServer((req, res) => {
  if (stubDown) { req.socket.destroy(); return; }
  if (!req.url.startsWith('/auth/v1/user')) {
    res.writeHead(404).end('{}');
    return;
  }
  stubSawApiKey = req.headers.apikey ?? null;
  const auth = String(req.headers.authorization || '');
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const user = USERS.get(token);
  if (!user) {
    res.writeHead(401, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ message: 'invalid claim: missing sub claim' }));
    return;
  }
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify(user));
});

/* A token shaped like a JWT, because the gateway checks that before spending
   a network call and it is right to. */
const mkToken = (n) => `${Buffer.from('{"alg":"HS256"}').toString('base64url')}`
  + `.${Buffer.from(JSON.stringify({ sub: n })).toString('base64url')}.sig-${n}`;

function addUser(name, fields) {
  const token = mkToken(name);
  USERS.set(token, {
    id: `sb-${name}`,
    aud: 'authenticated',
    app_metadata: { provider: fields.provider ?? 'email' },
    user_metadata: { full_name: fields.fullName ?? '' },
    ...fields.raw,
  });
  return token;
}

function agent() {
  let cookie = '';
  const call = async (path, opts = {}) => {
    const res = await fetch(BASE + path, {
      method: opts.method || 'GET',
      headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}), ...(opts.headers || {}) },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    let json = null;
    const text = await res.text();
    try { json = text ? JSON.parse(text) : null; } catch { /* not json */ }
    return { status: res.status, json, text };
  };
  call.cookie = () => cookie;
  call.setCookie = (c) => { cookie = c; };
  return call;
}

async function waitForBoot(ms = 20000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try {
      const r = await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(1500) });
      if (r.ok) return true;
    } catch { /* not yet */ }
    await sleep(250);
  }
  return false;
}

async function run() {
  const stamp = Date.now();

  /* ═══════════════════════════════════════════════════════ the config ═══ */
  section('What the browser is told');

  const anon = agent();
  const cfg = await anon('/api/auth/supabase/config');
  ok('the config route answers', cfg.status === 200);
  ok('  it says Supabase is on', cfg.json?.enabled === true);
  ok('  it hands over the anon key', cfg.json?.anonKey === ANON);
  ok('  and never the service-role key',
    !JSON.stringify(cfg.json).includes('service_role')
    && !JSON.stringify(cfg.json).toLowerCase().includes('service-role'));
  ok('  it lists which ways in are on',
    cfg.json?.providers?.google === true && cfg.json?.providers?.phone === true
    && cfg.json?.providers?.linkedin === true,
    JSON.stringify(cfg.json?.providers));

  /* ══════════════════════════════════════════════════════ a new person ═══ */
  section('Somebody who has never been here');

  const gToken = addUser(`google-${stamp}`, {
    provider: 'google',
    fullName: 'Meera Iyer',
    raw: {
      email: `meera.${stamp}@example.test`,
      email_confirmed_at: new Date().toISOString(),
      user_metadata: { full_name: 'Meera Iyer', avatar_url: 'https://example.test/a.png' },
      app_metadata: { provider: 'google' },
    },
  });

  const a = agent();
  const first = await a('/api/auth/supabase', { method: 'POST', body: { accessToken: gToken, role: 'founder' } });
  ok('a Google sign-in creates a founder', first.status === 201,
    `HTTP ${first.status} ${first.text.slice(0, 200)}`);
  ok('  it says so', first.json?.created === true);
  ok('  it names the provider', first.json?.provider === 'google');
  ok('  and it hands back a session that works',
    (await a('/api/auth/me')).json?.role === 'founder');
  const founderId = first.json?.founder?.founderId;
  ok('  with a real founder id', Boolean(founderId));

  ok('the stub was asked with the anon key', stubSawApiKey === ANON, `saw: ${stubSawApiKey}`);

  /* ── LinkedIn ─────────────────────────────────────────────────────────
     The gateway does not know or care which OAuth provider issued a token,
     and that is the property worth pinning: LinkedIn had to add nothing on
     this side of the exchange. What IS specific to it is the photo — LinkedIn
     sends the standard OpenID `picture` claim rather than the `avatar_url`
     most Supabase providers write, and a build that only reads `avatar_url`
     drops it silently. */
  const liToken = addUser(`linkedin-${stamp}`, {
    provider: 'linkedin_oidc',
    fullName: 'Devika Rao',
    raw: {
      email: `devika.${stamp}@example.test`,
      email_confirmed_at: new Date().toISOString(),
      user_metadata: {
        name: 'Devika Rao',
        picture: 'https://media.example.test/li.png',
        email_verified: true,
      },
      app_metadata: { provider: 'linkedin_oidc' },
    },
  });

  const li = agent();
  const liIn = await li('/api/auth/supabase', { method: 'POST', body: { accessToken: liToken, role: 'founder' } });
  ok('a LinkedIn sign-in creates a founder', liIn.status === 201,
    `HTTP ${liIn.status} ${liIn.text.slice(0, 200)}`);
  ok('  it names the provider', liIn.json?.provider === 'linkedin_oidc',
    String(liIn.json?.provider));
  ok('  and hands back a session that works',
    (await li('/api/auth/me')).json?.role === 'founder');

  const liAgain = agent();
  ok('  signing in again is the same account',
    (await liAgain('/api/auth/supabase', { method: 'POST', body: { accessToken: liToken, role: 'founder' } }))
      .json?.founder?.founderId === liIn.json?.founder?.founderId);

  /* Signing in again is the SAME account, not a second one. */
  const b = agent();
  const second = await b('/api/auth/supabase', { method: 'POST', body: { accessToken: gToken, role: 'founder' } });
  ok('SIGNING IN AGAIN IS THE SAME ACCOUNT',
    second.status === 200 && second.json?.created === false
    && second.json?.founder?.founderId === founderId,
    `created=${second.json?.created} id=${second.json?.founder?.founderId}`);

  /* ═══════════════════════════════════════════ linking to a password ═══ */
  section('Attaching to an account that already exists');

  const pwEmail = `existing.${stamp}@example.test`;
  const existing = agent();
  const reg = await existing('/api/auth/founder/register', {
    method: 'POST', body: { name: 'Arjun Mehta', email: pwEmail, password: 'founder-pass-1234' },
  });
  const existingId = reg.json?.founder?.founderId;
  ok('a founder registers with a password', Boolean(existingId));

  const confirmed = addUser(`confirmed-${stamp}`, {
    provider: 'google',
    raw: {
      email: pwEmail,
      email_confirmed_at: new Date().toISOString(),
      user_metadata: { full_name: 'Arjun Mehta' },
      app_metadata: { provider: 'google' },
    },
  });
  const c = agent();
  const linked = await c('/api/auth/supabase', { method: 'POST', body: { accessToken: confirmed, role: 'founder' } });
  ok('a CONFIRMED address attaches to the existing account',
    linked.status === 200 && linked.json?.founder?.founderId === existingId,
    `created=${linked.json?.created} id=${linked.json?.founder?.founderId} (wanted ${existingId})`);
  ok('  and does not make a second one', linked.json?.created === false);
  ok('  the password still works too',
    (await agent()('/api/auth/founder/login', {
      method: 'POST', body: { email: pwEmail, password: 'founder-pass-1234' },
    })).status === 200);

  /* ── THE one that matters ──────────────────────────────────────────── */
  const victimEmail = `victim.${stamp}@example.test`;
  const victim = agent();
  const vreg = await victim('/api/auth/founder/register', {
    method: 'POST', body: { name: 'Priya Raman', email: victimEmail, password: 'victim-pass-1234' },
  });
  const victimId = vreg.json?.founder?.founderId;

  const unconfirmed = addUser(`unconfirmed-${stamp}`, {
    raw: {
      email: victimEmail,
      /* No email_confirmed_at. Anybody can type an address into a sign-up
         form; that is the whole reason this flag exists. */
      user_metadata: { full_name: 'Not Priya' },
      app_metadata: { provider: 'email' },
    },
  });
  const attacker = agent();
  const taken = await attacker('/api/auth/supabase', {
    method: 'POST', body: { accessToken: unconfirmed, role: 'founder' },
  });
  ok('AN UNCONFIRMED ADDRESS CANNOT CLAIM AN EXISTING ACCOUNT',
    taken.json?.founder?.founderId !== victimId,
    `it was handed ${taken.json?.founder?.founderId}, which is the other person's account`);
  ok('  it is refused outright', taken.status === 403, `HTTP ${taken.status}`);
  ok('  and told to confirm the address',
    /confirm/i.test(taken.json?.error ?? ''), taken.json?.error);
  /* The refusal must not double as a way to find out which addresses are
     registered here — so the sentence is identical whether or not one is. */
  const strangerToken = addUser(`stranger-${stamp}`, {
    raw: {
      email: `nobody.${stamp}@example.test`,
      user_metadata: {},
      app_metadata: { provider: 'email' },
    },
  });
  const stranger = await agent()('/api/auth/supabase', {
    method: 'POST', body: { accessToken: strangerToken, role: 'founder' },
  });
  ok('  AND IT IS NOT AN "IS THIS EMAIL REGISTERED" ORACLE',
    stranger.status === taken.status && stranger.json?.error === taken.json?.error,
    `registered: ${taken.status} "${taken.json?.error}" / unknown: ${stranger.status} "${stranger.json?.error}"`);
  ok('  and the real owner still owns theirs',
    (await agent()('/api/auth/founder/login', {
      method: 'POST', body: { email: victimEmail, password: 'victim-pass-1234' },
    })).json?.founder?.founderId === victimId);

  /* ═════════════════════════════════════════════════ phone sign-in ═══ */
  section('A phone number');

  const phone = `+91999${String(stamp).slice(-7)}`;
  const phoneToken = addUser(`phone-${stamp}`, {
    raw: {
      phone,
      phone_confirmed_at: new Date().toISOString(),
      user_metadata: {},
      app_metadata: { provider: 'phone' },
    },
  });
  const p = agent();
  const byPhone = await p('/api/auth/supabase', { method: 'POST', body: { accessToken: phoneToken, role: 'founder' } });
  ok('a phone-only sign-in works', byPhone.status === 201,
    `HTTP ${byPhone.status} ${byPhone.text.slice(0, 200)}`);
  ok('  even with no email at all', Boolean(byPhone.json?.founder?.founderId));
  const p2 = agent();
  ok('  and comes back to the same account the second time',
    (await p2('/api/auth/supabase', { method: 'POST', body: { accessToken: phoneToken, role: 'founder' } }))
      .json?.founder?.founderId === byPhone.json?.founder?.founderId);

  /* ══════════════════════════════════════════════ mentors and investors ═══ */
  section('The roles that need checking');

  const mToken = addUser(`mentor-${stamp}`, {
    raw: {
      email: `m.${stamp}@example.test`,
      email_confirmed_at: new Date().toISOString(),
      user_metadata: { full_name: 'Rohit Nair' },
      app_metadata: { provider: 'google' },
    },
  });
  const m = agent();
  const asMentor = await m('/api/auth/supabase', { method: 'POST', body: { accessToken: mToken, role: 'mentor' } });
  ok('a mentor can sign in with Google', asMentor.status === 201,
    `HTTP ${asMentor.status} ${asMentor.text.slice(0, 200)}`);
  /* The rule the whole marketplace rests on: proving an email address proves
     nothing about being an operator. */
  ok('  BUT THEY LAND PENDING', asMentor.json?.mentor?.status === 'pending',
    `status=${asMentor.json?.mentor?.status}`);
  ok('  with no verification flags set', asMentor.json?.mentor?.idVerified === false);

  /* LinkedIn is the provider that LOOKS like it verifies something. It does
     not, and a mentor arriving through it must land exactly where one
     arriving through Google lands — pending, with `linkedinVerified` off. */
  const liMentorToken = addUser(`li-mentor-${stamp}`, {
    provider: 'linkedin_oidc',
    raw: {
      email: `lim.${stamp}@example.test`,
      email_confirmed_at: new Date().toISOString(),
      user_metadata: { name: 'Arjun Menon', picture: 'https://media.example.test/am.png' },
      app_metadata: { provider: 'linkedin_oidc' },
    },
  });
  const lm = agent();
  const asLiMentor = await lm('/api/auth/supabase', { method: 'POST', body: { accessToken: liMentorToken, role: 'mentor' } });
  ok('a mentor can sign in with LinkedIn', asLiMentor.status === 201,
    `HTTP ${asLiMentor.status} ${asLiMentor.text.slice(0, 200)}`);
  ok('  THEY LAND PENDING TOO', asLiMentor.json?.mentor?.status === 'pending',
    `status=${asLiMentor.json?.mentor?.status}`);
  ok('  AND LINKEDIN IS NOT TREATED AS VERIFICATION',
    asLiMentor.json?.mentor?.linkedinVerified === false,
    `linkedinVerified=${asLiMentor.json?.mentor?.linkedinVerified}`);
  /* Not the provider's photo, and this is the existing rule rather than
     anything LinkedIn-specific: a profile photograph on this platform is a
     data URL on the record (see photoOf), so a remote avatar URL from ANY
     provider is dropped. Pinned here so that if photoOf is ever widened, the
     decision is made on purpose. */
  ok('  but the provider photo is NOT hotlinked in',
    !asLiMentor.json?.mentor?.photo,
    `photo=${asLiMentor.json?.mentor?.photo}`);
  ok('  and the name came from the `name` claim',
    asLiMentor.json?.mentor?.name === 'Arjun Menon',
    `name=${asLiMentor.json?.mentor?.name}`);

  const iToken = addUser(`investor-${stamp}`, {
    raw: {
      email: `iv.${stamp}@example.test`,
      email_confirmed_at: new Date().toISOString(),
      user_metadata: { full_name: 'Sana Qureshi' },
      app_metadata: { provider: 'google' },
    },
  });
  const iv = agent();
  const asInvestor = await iv('/api/auth/supabase', { method: 'POST', body: { accessToken: iToken, role: 'investor' } });
  ok('an investor can sign in with Google', asInvestor.status === 201);
  ok('  and also lands pending', asInvestor.json?.investor?.status === 'pending');
  ok('  seeing no founders yet', (await iv('/api/investors/founders')).status === 403);

  /* ═════════════════════════════════════════════════ things going wrong ═══ */
  section('When it does not work');

  ok('a token nobody issued is refused',
    (await agent()('/api/auth/supabase', {
      method: 'POST', body: { accessToken: mkToken('never-issued'), role: 'founder' },
    })).status === 401);

  ok('a string that is not a token is refused without a network call',
    (await agent()('/api/auth/supabase', {
      method: 'POST', body: { accessToken: 'hello', role: 'founder' },
    })).status === 401);

  ok('an unknown role is refused',
    (await agent()('/api/auth/supabase', {
      method: 'POST', body: { accessToken: gToken, role: 'admin' },
    })).status === 400);

  /* A locked account cannot be walked around by using a different door. */
  const admin = agent();
  await admin('/api/auth/auth/admin/login', { method: 'POST', body: {} }).catch(() => {});
  await admin('/api/auth/admin/login', { method: 'POST', body: { user: '000001', password: '15081947' } });
  await admin(`/api/admin/accounts/founder/${encodeURIComponent(founderId)}/lock`, {
    method: 'POST', body: { reason: 'testing the other door' },
  });
  const lockedTry = await agent()('/api/auth/supabase', {
    method: 'POST', body: { accessToken: gToken, role: 'founder' },
  });
  ok('A LOCKED ACCOUNT CANNOT SIGN IN THROUGH SUPABASE EITHER',
    lockedTry.status === 423, `HTTP ${lockedTry.status}`);
  ok('  and it says why', /testing the other door/.test(lockedTry.json?.detail ?? ''));
  await admin(`/api/admin/accounts/founder/${encodeURIComponent(founderId)}/unlock`, { method: 'POST', body: {} });

  /* Supabase being down is not the person's fault, and must not read as one. */
  stubDown = true;
  const outage = await agent()('/api/auth/supabase', {
    method: 'POST', body: { accessToken: gToken, role: 'founder' },
  });
  stubDown = false;
  ok('AN OUTAGE IS A 503, NOT A REJECTED CREDENTIAL', outage.status === 503,
    `HTTP ${outage.status} — a 401 here would send somebody to reset a password that was fine`);
  ok('  and it says a password still works',
    /password/i.test(outage.json?.detail ?? ''), outage.json?.detail);

  ok('and after it comes back, sign-in works again',
    (await agent()('/api/auth/supabase', {
      method: 'POST', body: { accessToken: gToken, role: 'founder' },
    })).status === 200);
}

/* ───────────────────────────────────────────────────────────────────────── */

let child = null;
let dataDir = null;

async function main() {
  await new Promise((r) => stub.listen(STUB_PORT, '127.0.0.1', r));

  dataDir = mkdtempSync(join(tmpdir(), 'vwp-supa-'));
  child = spawn(process.execPath, [join(ROOT, 'gateway', 'server.js')], {
    cwd: ROOT,
    env: {
      ...process.env,
      VWP_SERVICES: 'none',
      VWP_DATA_DIR: dataDir,
      GATEWAY_PORT: String(PORT),
      PORT: String(PORT),
      HOST: '127.0.0.1',
      SUPABASE_URL: `http://127.0.0.1:${STUB_PORT}`,
      SUPABASE_ANON_KEY: ANON,
      SUPABASE_AUTH_GOOGLE: 'on',
      SUPABASE_AUTH_LINKEDIN: 'on',
      SUPABASE_AUTH_PHONE: 'on',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let boot = '';
  child.stdout.on('data', (d) => { boot += d; });
  child.stderr.on('data', (d) => { boot += d; });
  if (!await waitForBoot()) {
    console.log(`\n  Gateway did not come up on ${PORT}.\n${boot}`);
    process.exit(1);
  }

  try {
    await run();
  } catch (err) {
    failures.push(`the test itself threw: ${err.message}`);
    console.log(`\n  !! ${err.stack}`);
  }
}

main().finally(() => {
  if (child) child.kill();
  stub.close();
  if (dataDir) { try { rmSync(dataDir, { recursive: true, force: true }); } catch { /* temp */ } }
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

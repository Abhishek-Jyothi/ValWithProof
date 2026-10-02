/* ─────────────────────────────────────────────────────────────────────────
   Hardening found in the October 2026 audit, pinned over real HTTP.

     the brake      sign-in attempts count against the ACCOUNT as well as the
                    address, so a fresh X-Forwarded-For per request no longer
                    buys unlimited guesses — and the mentor sign-in, which had
                    no brake at all, has one.
     the guard      a route that throws answers instead of hanging the socket;
                    a malformed escape in a path is a 400.
     the operator   /api/status and /api/logs/* answer an administrator (or
                    loopback), not the internet.
     the inbox      one address cannot be flooded with reset requests.

     node scripts/test-hardening.js --boot   (starts its own gateway)
     node scripts/test-hardening.js          (needs a gateway on BASE)
   ───────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(import.meta.url);
const ROOT = join(HERE.slice(0, HERE.lastIndexOf('/')), '..');
const BOOT = process.argv.includes('--boot');
const PORT = Number(process.env.PORT || (BOOT ? 8157 : 8080));
const BASE = process.env.BASE || `http://127.0.0.1:${PORT}`;
const ADMIN_USER = '000001';
const ADMIN_PASSWORD = 'hardening-admin-pw-1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let pass = 0;
let fail = 0;
const ok = (label, cond, detail = '') => {
  if (cond) { pass += 1; console.log(`  \x1b[32m✓\x1b[0m ${label}`); return true; }
  fail += 1; console.log(`  \x1b[31m✗\x1b[0m ${label}  \x1b[2m${detail}\x1b[0m`); return false;
};
const head = (t) => console.log(`\n\x1b[1m${t}\x1b[0m\n  ─────────────────────────────────────────────`);

let child = null;
if (BOOT) {
  child = spawn(process.execPath, [join(ROOT, 'gateway', 'server.js')], {
    cwd: ROOT,
    env: {
      ...process.env,
      VWP_SERVICES: 'none',
      VWP_DATA_DIR: mkdtempSync(join(tmpdir(), 'vwp-hardening-')),
      GATEWAY_PORT: String(PORT), PORT: String(PORT), HOST: '127.0.0.1',
      VWP_ADMIN_USER: ADMIN_USER, VWP_ADMIN_PASSWORD: ADMIN_PASSWORD, VWP_ADMIN_ACCOUNTS: '',
      VWP_SETTLE_SWEEP_MS: '86400000',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let boot = '';
  child.stdout.on('data', (d) => { boot += d; });
  child.stderr.on('data', (d) => { boot += d; });
  const until = Date.now() + 25000;
  let up = false;
  while (Date.now() < until && !up) {
    try { up = (await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(1500) })).ok; } catch { /* not yet */ }
    if (!up) await sleep(250);
  }
  if (!up) { console.log(`\n  the gateway did not come up on ${PORT}.\n${boot}`); process.exit(1); }
}

/* Every request here looks like it crossed a proxy, as production traffic
   does — which is also what makes it "not loopback". */
const post = (path, body, ip = '203.0.113.9', extra = {}) => fetch(`${BASE}${path}`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'x-forwarded-for': ip, ...extra },
  body: JSON.stringify(body),
  signal: AbortSignal.timeout(8000),
});

try {
  head('THE BRAKE — an account cannot be guessed at from rotating addresses');
  for (const [kind, path, body] of [
    ['mentor', '/api/auth/mentor/login', (i) => ({ email: 'brake-mentor@x.io', password: `nope-${i}` })],
    ['founder', '/api/auth/founder/login', (i) => ({ email: 'brake-founder@x.io', password: `nope-${i}` })],
    ['admin', '/api/auth/admin/login', (i) => ({ user: 'brake-admin', password: `nope-${i}` })],
  ]) {
    const codes = [];
    for (let i = 0; i < 11; i += 1) codes.push((await post(path, body(i), `198.51.100.${i + 1}`)).status);
    ok(`${kind}: the first attempts are answered 401`, codes.slice(0, 8).every((c) => c === 401), codes.join(' '));
    ok(`${kind}: then the account is braked, whatever address is claimed`,
      codes.slice(8).every((c) => c === 429), codes.join(' '));
  }
  /* The brake is per account, not global: another account is untouched. */
  const other = await post('/api/auth/mentor/login', { email: 'someone-else@x.io', password: 'x' }, '198.51.100.200');
  ok('another account is not affected', other.status === 401, String(other.status));

  head('THE INBOX — reset requests for one address are braked');
  const resets = [];
  for (let i = 0; i < 10; i += 1) {
    resets.push((await post('/api/auth/forgot', { role: 'founder', email: 'flood@x.io' }, `192.0.2.${i + 1}`)).status);
  }
  /* 200 with mail configured; 503 "not available" on a deploy without it.
     Either way every request gets the same answer until the brake. */
  ok('the first requests get the same answer', resets.slice(0, 8).every((c) => c === resets[0] && (c === 200 || c === 503)),
    resets.join(' '));
  ok('then the address is braked', resets.slice(8).every((c) => c === 429), resets.join(' '));

  head('THE GUARD — a throwing route answers instead of hanging');
  for (const p of ['/api/files/%E0', '/api/team/verify/%E0%A4']) {
    let status = 0;
    try { status = (await fetch(`${BASE}${p}`, { signal: AbortSignal.timeout(4000) })).status; } catch { status = -1; }
    ok(`${p} is a 400, not a hung socket`, status === 400, String(status));
  }
  const alive = await fetch(`${BASE}/healthz`, { signal: AbortSignal.timeout(3000) }).then((r) => r.status).catch(() => 0);
  ok('and the gateway is still serving', alive === 200, String(alive));

  head('THE OPERATOR — process status and logs are not public');
  const remote = { 'x-forwarded-for': '203.0.113.50' };
  const st = await fetch(`${BASE}/api/status`, { headers: remote });
  ok('/api/status refuses an anonymous remote caller', st.status === 403, String(st.status));
  const lg = await fetch(`${BASE}/api/logs/experts`, { headers: remote });
  ok('/api/logs/:id refuses one too', lg.status === 403, String(lg.status));

  const login = await post('/api/auth/admin/login', { user: ADMIN_USER, password: ADMIN_PASSWORD }, '203.0.113.77');
  const cookie = (login.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ');
  ok('an administrator can sign in', login.status === 200, String(login.status));
  const asAdmin = await fetch(`${BASE}/api/status`, { headers: { ...remote, cookie } });
  ok('and is shown the status', asAdmin.status === 200 && Array.isArray((await asAdmin.json()).services),
    String(asAdmin.status));

  head('THE ROOM — a meeting record needs a person and a mentor');
  const anonRoom = await post('/api/meetings', { topic: 'drive-by', status: 'live' }, '203.0.113.90');
  ok('an anonymous caller cannot mint a meeting', anonRoom.status === 401, String(anonRoom.status));
  const reg = await post('/api/auth/founder/register',
    { name: 'Room Tester', email: `room-${Date.now()}@x.io`, password: 'room-tester-pw-1' }, '203.0.113.91');
  const fcookie = (reg.headers.getSetCookie?.() ?? []).map((c) => c.split(';')[0]).join('; ');
  const noMentor = await fetch(`${BASE}/api/meetings`, {
    method: 'POST', headers: { 'content-type': 'application/json', cookie: fcookie, 'x-forwarded-for': '203.0.113.91' },
    body: JSON.stringify({ topic: 'no mentor', status: 'live' }),
  });
  ok('a signed-in founder cannot mint a mentor-less room', reg.status < 300 && noMentor.status === 400,
    `register ${reg.status}, room ${noMentor.status}`);
  const ghost = await fetch(`${BASE}/api/meetings`, {
    method: 'POST', headers: { 'content-type': 'application/json', cookie: fcookie, 'x-forwarded-for': '203.0.113.91' },
    body: JSON.stringify({ mentorId: 'no-such-mentor', topic: 'ghost', status: 'live' }),
  });
  ok('nor one naming a mentor who does not exist', ghost.status === 400, String(ghost.status));
} catch (err) {
  ok('the suite ran to the end', false, err.stack?.split('\n')[0] ?? String(err));
}

console.log(`\n  ─────────────────────────────────────────────\n  ${fail ? `\x1b[31m${fail} failed\x1b[0m, ` : ''}${pass} passed.\n`);
if (child) child.kill('SIGTERM');
process.exit(fail ? 1 : 0);

/* ─────────────────────────────────────────────────────────────────────────
   Team ID cards — the proof page answers truthfully, and only an admin can
   change what it says.

   The QR on a team member's card opens /proof/<id>, which asks
   /api/team/verify/<id>. That answer is the whole value of the card, so this
   checks: the founding team is seeded as VWP001–VWP008; the public answer
   carries no contact details; an unknown id is a 404; only an administrator
   can list, add or change members; a deactivated member answers "inactive"
   (not 404) and a reactivated one "active" again; ids are never reused; bad
   photos are refused; every change lands in the audit log; and the proof
   page itself is served.

     node scripts/test-team.js          (needs a gateway on BASE)
     node scripts/test-team.js --boot   (starts its own)
   ───────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const BOOT = process.argv.includes('--boot');
const PORT = Number(process.env.PORT || (BOOT ? 8171 : 8080));
const BASE = process.env.BASE || `http://127.0.0.1:${PORT}`;
const ADMIN_USER = BOOT ? '000001' : (process.env.VWP_ADMIN_USER || '000001');
const ADMIN_PASSWORD = BOOT ? 'team-cards-pw-1' : (process.env.VWP_ADMIN_PASS || '');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0; let fail = 0;
const ok = (label, cond, detail = '') => {
  if (cond) { pass += 1; console.log(`  \x1b[32m✓\x1b[0m ${label}`); return true; }
  fail += 1; console.log(`  \x1b[31m✗\x1b[0m ${label}${detail ? `  \x1b[2m${detail}\x1b[0m` : ''}`); return false;
};
const head = (t) => console.log(`\n\x1b[1m${t}\x1b[0m\n  ─────────────────────────────────────────────`);

let child = null;
if (BOOT) {
  child = spawn(process.execPath, [join(ROOT, 'gateway', 'server.js')], {
    cwd: ROOT,
    env: {
      ...process.env,
      VWP_SERVICES: 'none',
      VWP_DATA_DIR: mkdtempSync(join(tmpdir(), 'vwp-team-')),
      VWP_STATE_SYNC: 'off',
      GATEWAY_PORT: String(PORT), PORT: String(PORT), HOST: '127.0.0.1',
      VWP_ADMIN_USER: ADMIN_USER, VWP_ADMIN_PASSWORD: ADMIN_PASSWORD, VWP_ADMIN_ACCOUNTS: '',
      VWP_SETTLE_SWEEP_MS: '86400000',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let boot = '';
  child.stdout.on('data', (d) => { boot += d; });
  child.stderr.on('data', (d) => { boot += d; });
  const until = Date.now() + 30000; let up = false;
  while (Date.now() < until && !up) {
    try { up = (await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(1500) })).ok; } catch { /* not yet */ }
    if (!up) await sleep(250);
  }
  if (!up) { console.log(`\n  the gateway did not come up on ${PORT}.\n${boot}`); child.kill('SIGTERM'); process.exit(1); }
}

let jar = '';
async function call(method, path, body, { anon = false } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(!anon && jar ? { cookie: jar } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'manual',
  });
  if (!anon) {
    const set = res.headers.getSetCookie?.() ?? [];
    if (set.length) jar = set.map((c) => c.split(';')[0]).join('; ');
  }
  const text = await res.text();
  let data = null; try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data, headers: res.headers };
}

try {
  head('PUBLIC — what a stranger who scans a card sees');
  const v1 = await call('GET', '/api/team/verify/VWP001', undefined, { anon: true });
  ok('VWP001 verifies', v1.status === 200 && v1.data?.member?.status === 'active', `${v1.status} ${JSON.stringify(v1.data)}`);
  ok('  as Abhishek Jyothi, Founder & CEO', v1.data?.member?.name === 'Abhishek Jyothi' && v1.data?.member?.role === 'Founder & CEO');
  ok('  in Hyderabad, Telangana, India', v1.data?.member?.location === 'Hyderabad, Telangana, India');
  ok('  with a photo', /^\/assets\/team\/id\/.+\.jpg$/.test(v1.data?.member?.photo ?? ''));
  ok('  and nothing else — no email, phone or audit fields',
    Object.keys(v1.data?.member ?? {}).sort().join(',') === 'id,inactiveSince,location,name,photo,role,since,status,team',
    Object.keys(v1.data?.member ?? {}).join(','));
  ok('  never cached', /no-store/.test(v1.headers.get('cache-control') ?? ''));
  const lower = await call('GET', '/api/team/verify/vwp008', undefined, { anon: true });
  ok('ids are case-insensitive, and VWP008 is Jai Chandra Bobbili', lower.data?.member?.name === 'Jai Chandra Bobbili');
  ok('an unknown id is a 404', (await call('GET', '/api/team/verify/VWP999', undefined, { anon: true })).status === 404);
  ok('a malformed id is a 404', (await call('GET', '/api/team/verify/..%2Fcredentials', undefined, { anon: true })).status === 404);
  const page = await call('GET', '/proof/VWP003', undefined, { anon: true });
  ok('/proof/VWP003 serves the proof page', page.status === 200 && String(page.data).includes('/api/team/verify/'));

  head('GATE — only an administrator changes the team');
  ok('listing needs a session', (await call('GET', '/api/admin/team', undefined, { anon: true })).status === 401);
  ok('adding needs a session', (await call('POST', '/api/admin/team', { name: 'X', role: 'Y' }, { anon: true })).status === 401);
  ok('changing needs a session', (await call('PATCH', '/api/admin/team/VWP001', { active: false }, { anon: true })).status === 401);

  const adm = await call('POST', '/api/auth/admin/login', { user: ADMIN_USER, password: ADMIN_PASSWORD });
  if (!ok('an administrator signs in', adm.status === 200, `status ${adm.status}`)) throw new Error('no admin session');

  const list = await call('GET', '/api/admin/team');
  ok('the founding team is seeded as VWP001–VWP008',
    list.data?.members?.map((m) => m.id).join(',') === 'VWP001,VWP002,VWP003,VWP004,VWP005,VWP006,VWP007,VWP008',
    JSON.stringify(list.data?.members?.map((m) => m.id)));
  const roles = Object.fromEntries((list.data?.members ?? []).map((m) => [m.name, m.role]));
  ok('  with the roles given', roles['Harish Arabaka'] === 'CTO' && roles['Bhanu Prasad Mangalapally'] === 'COO'
    && roles['Lokesh Yadav Boddani'] === 'CMO' && roles['Sampath Jeshwanth Reddy'] === 'Research & Development');

  head('LIFECYCLE — deactivate, reactivate, add, refuse');
  const off = await call('PATCH', '/api/admin/team/VWP007', { active: false });
  ok('VWP007 is deactivated', off.status === 200 && off.data?.member?.active === false);
  const v7 = await call('GET', '/api/team/verify/VWP007', undefined, { anon: true });
  ok('  and the proof now says inactive, not "not found"', v7.status === 200 && v7.data?.member?.status === 'inactive' && v7.data?.member?.inactiveSince > 0);
  await call('PATCH', '/api/admin/team/VWP007', { active: true });
  ok('reactivated, it verifies again', (await call('GET', '/api/team/verify/VWP007', undefined, { anon: true })).data?.member?.status === 'active');

  const edit = await call('PATCH', '/api/admin/team/VWP002', { team: 'Research', id: 'VWP050', active: 'no' });
  ok('an edit changes the field it names', edit.data?.member?.team === 'Research');
  ok('  but never the id, and ignores a non-boolean active', edit.data?.member?.id === 'VWP002' && edit.data?.member?.active === true);

  const add = await call('POST', '/api/admin/team', { name: 'Test Person', role: 'Intern' });
  ok('a new member gets the next id, VWP009', add.status === 201 && add.data?.member?.id === 'VWP009', JSON.stringify(add.data));
  await call('PATCH', '/api/admin/team/VWP009', { active: false });
  const add2 = await call('POST', '/api/admin/team', { name: 'Second Person', role: 'Intern' });
  ok('ids are never reused', add2.data?.member?.id === 'VWP010');

  ok('a member needs a name', (await call('POST', '/api/admin/team', { role: 'Intern' })).status === 400);
  ok('an empty role is refused', (await call('PATCH', '/api/admin/team/VWP001', { role: '  ' })).status === 400);
  ok('a remote photo URL is refused', (await call('PATCH', '/api/admin/team/VWP001', { photo: 'https://evil.example/x.jpg' })).status === 400);
  ok('an SVG photo is refused', (await call('PATCH', '/api/admin/team/VWP001', { photo: 'data:image/svg+xml;base64,PHN2Zy8+' })).status === 400);
  const tiny = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  ok('a small PNG photo is accepted', (await call('PATCH', '/api/admin/team/VWP010', { photo: tiny })).status === 200);
  ok('an unknown member is a 404', (await call('PATCH', '/api/admin/team/VWP404', { role: 'x' })).status === 404);
  ok('there is no delete', (await call('DELETE', '/api/admin/team/VWP001')).status === 405);

  head('AUDIT — every change is on the record');
  const audit = await call('GET', '/api/admin/security/audit?limit=100');
  const acts = JSON.stringify(audit.data ?? '');
  ok('deactivation, reactivation, edit and additions are logged',
    ['team.deactivated', 'team.reactivated', 'team.updated', 'team.added'].every((a) => acts.includes(a)),
    `status ${audit.status}`);
} catch (err) {
  fail += 1; console.log(`\n  \x1b[31munexpected\x1b[0m ${err?.stack ?? err}`);
}

console.log('\n  ─────────────────────────────────────────────');
if (fail) console.log(`\x1b[31m  ${fail} failed\x1b[0m, ${pass} passed.`);
else console.log(`\x1b[32m  all ${pass} passed.\x1b[0m`);
if (child) child.kill('SIGTERM');
process.exit(fail ? 1 : 0);

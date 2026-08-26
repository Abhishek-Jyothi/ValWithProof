/* ─────────────────────────────────────────────────────────────────────────
   Locking, unlocking, adding, and the investor role.

   Two claims, and they are the ones worth being sure about because getting
   either wrong is a security bug rather than a bug:

     1. A locked account cannot act. Not "cannot sign in again" — cannot act,
        starting on the next request, with the tab it already had open.
     2. An investor cannot see a founder, or write to one, until an
        administrator has verified them AND that founder has said yes.

     node scripts/test-accounts.js --boot

   Exits non-zero on any failure.
   ───────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(import.meta.url);
const ROOT = join(HERE.slice(0, HERE.lastIndexOf('/')), '..');

const BOOT = process.argv.includes('--boot');
const PORT = Number(process.env.PORT || (BOOT ? 8126 : 8080));
const BASE = `http://127.0.0.1:${PORT}`;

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

function agent() {
  let cookie = '';
  const call = async (path, opts = {}) => {
    const res = await fetch(BASE + path, {
      ...opts,
      headers: {
        'content-type': 'application/json',
        ...(cookie ? { cookie } : {}),
        ...(opts.headers || {}),
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      redirect: 'manual',
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { /* not json */ }
    return { status: res.status, json, text };
  };
  /* Kept so a test can prove that the SAME cookie stops working, rather than
     proving only that a fresh sign-in is refused. Those are different
     claims and only one of them is the interesting one. */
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
  const admin = agent();
  const founder = agent();
  const mentor = agent();
  const investor = agent();
  const stamp = Date.now();

  const fEmail = `f.${stamp}@example.test`;
  const mEmail = `m.${stamp}@example.test`;
  const iEmail = `i.${stamp}@example.test`;

  /* ═══════════════════════════════════════════════════════════ setup ═══ */
  section('Setting up');

  await admin('/api/auth/admin/login', { method: 'POST', body: { user: '000001', password: '15081947' } });
  ok('administrator signs in', (await admin('/api/admin/accounts')).status === 200);

  const reg = await founder('/api/auth/founder/register', {
    method: 'POST', body: { name: 'Arjun Mehta', email: fEmail, password: 'founder-pass-1234' },
  });
  const founderId = reg.json?.founder?.founderId;
  ok('a founder registers', Boolean(founderId));

  /* A profile, so the founder is visible to investors at all. */
  await founder('/api/founder/profile', {
    method: 'PUT',
    body: {
      company: 'Northwind Labs', role: 'Co-founder',
      oneLiner: 'Inventory forecasting for small manufacturers.',
      stage: 'MVP live', market: 'India', domains: ['B2B SaaS'],
      about: 'We help small manufacturers forecast raw material demand without a data team, using their existing purchase records.',
      challenges: ['Go-to-market strategy'],
      askingFor: 'Help pricing a seat-based model against usage-based competitors.',
      website: 'northwind.example',
    },
  });

  const mReg = await mentor('/api/auth/mentor/register', {
    method: 'POST',
    body: { name: 'Priya Raman', email: mEmail, password: 'mentor-pass-1234', company: 'Northwind' },
  });
  const mentorId = mReg.json?.mentor?.id;
  ok('a mentor applies', Boolean(mentorId));

  /* ══════════════════════════════════════════════════════════ locking ═══ */
  section('Locking an account');

  const founderCookie = founder.cookie();
  ok('the founder can act before being locked',
    (await founder('/api/notifications')).status === 200);

  const lock = await admin(`/api/admin/accounts/founder/${encodeURIComponent(founderId)}/lock`, {
    method: 'POST', body: { reason: 'payment dispute under review' },
  });
  ok('an administrator can lock a founder', lock.status === 200,
    `HTTP ${lock.status} ${lock.text.slice(0, 200)}`);
  ok('  the lock is recorded as locked', lock.json?.locked === true);
  ok('  it records who did it', lock.json?.lockedBy === '000001', `lockedBy=${lock.json?.lockedBy}`);
  ok('  it records why', /payment dispute/.test(lock.json?.lockReason ?? ''));
  ok('  it ended the open session', (lock.json?.sessionsDropped ?? 0) >= 1,
    `sessionsDropped=${lock.json?.sessionsDropped}`);

  /* THE assertion. Not "cannot sign in again" — the cookie they already hold
     stops working, on the next request, with no restart and no re-login. */
  founder.setCookie(founderCookie);
  const stillOpen = await founder('/api/notifications');
  ok('THE ALREADY-OPEN TAB STOPS WORKING', stillOpen.status === 401,
    `HTTP ${stillOpen.status} — a locked account was still answering`);

  const reLogin = await founder('/api/auth/founder/login', {
    method: 'POST', body: { email: fEmail, password: 'founder-pass-1234' },
  });
  ok('and they cannot sign back in', reLogin.status === 423,
    `HTTP ${reLogin.status} (expected 423 Locked)`);
  ok('  the refusal says why', /payment dispute/.test(reLogin.json?.detail ?? ''),
    `detail: ${reLogin.json?.detail}`);
  ok('  and it is not a 401', reLogin.status !== 401);

  /* A wrong password on a locked account must still look like a wrong
     password — otherwise the login form becomes a way to find out which
     addresses are suspended. */
  const wrongOnLocked = await founder('/api/auth/founder/login', {
    method: 'POST', body: { email: fEmail, password: 'not-the-password' },
  });
  ok('a wrong password on a locked account is still just wrong',
    wrongOnLocked.status === 401, `HTTP ${wrongOnLocked.status}`);

  const unlock = await admin(`/api/admin/accounts/founder/${encodeURIComponent(founderId)}/unlock`, {
    method: 'POST', body: {},
  });
  ok('an administrator can unlock', unlock.status === 200 && unlock.json?.locked === false);

  const backIn = await founder('/api/auth/founder/login', {
    method: 'POST', body: { email: fEmail, password: 'founder-pass-1234' },
  });
  ok('and the founder is back', backIn.status === 200, `HTTP ${backIn.status}`);
  ok('  unlocking did not sign them in by itself',
    !/vwp_sess=;/.test(String(backIn.text)));

  /* Mentors lock the same way. */
  const mLock = await admin(`/api/admin/accounts/mentor/${encodeURIComponent(mentorId)}/lock`, {
    method: 'POST', body: { reason: 're-checking verification' },
  });
  ok('a mentor can be locked', mLock.status === 200);
  ok('  and cannot sign in',
    (await mentor('/api/auth/mentor/login', {
      method: 'POST', body: { email: mEmail, password: 'mentor-pass-1234' },
    })).status === 423);
  await admin(`/api/admin/accounts/mentor/${encodeURIComponent(mentorId)}/unlock`, { method: 'POST', body: {} });
  ok('  and back again after unlocking',
    (await mentor('/api/auth/mentor/login', {
      method: 'POST', body: { email: mEmail, password: 'mentor-pass-1234' },
    })).status === 200);

  /* Nobody else may lock anybody. */
  ok('a founder cannot lock a mentor',
    [401, 403].includes((await founder(`/api/admin/accounts/mentor/${encodeURIComponent(mentorId)}/lock`,
      { method: 'POST', body: {} })).status));
  ok('an anonymous caller cannot lock anybody',
    [401, 403].includes((await agent()(`/api/admin/accounts/founder/${encodeURIComponent(founderId)}/lock`,
      { method: 'POST', body: {} })).status));
  ok('locking something that has no account is a 404',
    (await admin('/api/admin/accounts/founder/f_does_not_exist/lock',
      { method: 'POST', body: {} })).status === 404);

  /* ══════════════════════════════════════════════════ adding a profile ═══ */
  section('Adding a profile');

  const added = await admin('/api/admin/accounts/founder', {
    method: 'POST', body: { name: 'Sana Qureshi', email: `added.${stamp}@example.test` },
  });
  ok('an administrator can add a founder', added.status === 201,
    `HTTP ${added.status} ${added.text.slice(0, 200)}`);
  ok('  and is given a password to hand over', typeof added.json?.password === 'string'
    && added.json.password.length >= 12);
  const newFounder = agent();
  ok('  which actually works',
    (await newFounder('/api/auth/founder/login', {
      method: 'POST',
      body: { email: `added.${stamp}@example.test`, password: added.json?.password },
    })).status === 200);
  ok('  and the same email cannot be added twice',
    (await admin('/api/admin/accounts/founder', {
      method: 'POST', body: { name: 'Someone Else', email: `added.${stamp}@example.test` },
    })).status === 409);

  const addedMentor = await admin('/api/admin/accounts/mentor', {
    method: 'POST',
    body: { name: 'Rohit Nair', email: `am.${stamp}@example.test`, company: 'Ledgerline', withAccount: true },
  });
  ok('an administrator can add a mentor', addedMentor.status === 201);
  /* The rule worth protecting: an administrator entering somebody they know
     does not get to skip the check a founder is relying on. */
  ok('  who lands PENDING, not verified', addedMentor.json?.mentor?.status === 'pending',
    `status=${addedMentor.json?.mentor?.status}`);
  ok('  with every verification flag off',
    addedMentor.json?.mentor?.idVerified === false
    && addedMentor.json?.mentor?.companyVerified === false);

  /* ════════════════════════════════════════════════════════ investors ═══ */
  section('The investor role');

  const iReg = await investor('/api/auth/investor/register', {
    method: 'POST',
    body: {
      name: 'Meera Iyer', email: iEmail, password: 'investor-pass-1234',
      firm: 'Coastline Capital', title: 'Partner', type: 'Micro VC',
      ticketMinInr: 2500000, ticketMaxInr: 25000000,
      stages: ['MVP live', 'Early revenue'], domains: ['B2B SaaS'], markets: ['India'],
      thesis: 'Software that replaces a spreadsheet somebody is paid to maintain.',
    },
  });
  ok('an investor can apply', iReg.status === 201, `HTTP ${iReg.status} ${iReg.text.slice(0, 200)}`);
  const investorId = iReg.json?.investor?.id;
  ok('  they land pending', iReg.json?.investor?.status === 'pending');
  ok('  with no verification flags set', iReg.json?.investor?.firmVerified === false);

  /* The gate. An unverified investor is not shown a single founder. */
  const blocked = await investor('/api/investors/founders');
  ok('AN UNVERIFIED INVESTOR SEES NO FOUNDERS', blocked.status === 403,
    `HTTP ${blocked.status}`);
  ok('  and cannot request an introduction',
    (await investor('/api/intros', {
      method: 'POST',
      body: { founderId, pitch: 'I would like to talk about your seed round and pricing model.' },
    })).status === 403);

  /* An investor cannot verify themselves. */
  const selfVerify = await investor('/api/investors/me', {
    method: 'PATCH', body: { status: 'active', firmVerified: true, name: 'Meera Iyer' },
  });
  ok('an investor cannot verify themselves', selfVerify.json?.investor?.status === 'pending'
    && selfVerify.json?.investor?.firmVerified === false,
    `status=${selfVerify.json?.investor?.status} firmVerified=${selfVerify.json?.investor?.firmVerified}`);

  const verifyIv = await admin(`/api/investors/${encodeURIComponent(investorId)}`, {
    method: 'PATCH', body: { status: 'active', identityVerified: true, firmVerified: true },
  });
  ok('an administrator can verify an investor', verifyIv.json?.investor?.status === 'active');

  const list = await investor('/api/investors/founders');
  ok('a verified investor sees founders', list.status === 200, `HTTP ${list.status}`);
  ok('  including the one with a profile',
    (list.json?.founders ?? []).some((f) => f.founderId === founderId),
    `saw ${(list.json?.founders ?? []).length} founder(s)`);

  /* ═════════════════════════════════════════════════ introductions ═══ */
  section('Introductions');

  ok('a one-word reason is refused',
    (await investor('/api/intros', { method: 'POST', body: { founderId, pitch: 'hi' } })).status === 400);

  const askText = 'We back inventory software in India and your pricing question is one we have worked through twice.';
  const ask = await investor('/api/intros', { method: 'POST', body: { founderId, pitch: askText } });
  ok('a verified investor can ask for an introduction', ask.status === 201,
    `HTTP ${ask.status} ${ask.text.slice(0, 200)}`);
  const introId = ask.json?.intro?.id;

  ok('asking twice is refused',
    (await investor('/api/intros', { method: 'POST', body: { founderId, pitch: askText } })).status === 409);

  const fIntros = await founder('/api/intros');
  ok('the founder sees it waiting', (fIntros.json?.intros ?? []).some((x) => x.id === introId));
  ok('  and it is counted', (fIntros.json?.waiting ?? 0) === 1);

  const fNotes = await founder('/api/notifications');
  ok('the founder was notified',
    (fNotes.json?.items ?? []).some((n) => n.kind === 'investor-intro' && n.meta?.introId === introId));

  /* Before the answer, no messages. This is the whole point of the accept. */
  ok('NOBODY CAN MESSAGE BEFORE THE FOUNDER AGREES',
    (await investor(`/api/intros/${introId}/messages`, {
      method: 'POST', body: { text: 'Following up on my note.' },
    })).status === 409);

  ok('the investor cannot answer on the founder’s behalf',
    (await investor(`/api/intros/${introId}/accept`, { method: 'POST', body: {} })).status === 403);

  const accept = await founder(`/api/intros/${introId}/accept`, { method: 'POST', body: {} });
  ok('the founder accepts', accept.status === 200 && accept.json?.intro?.status === 'accepted');

  ok('now the investor can write',
    (await investor(`/api/intros/${introId}/messages`, {
      method: 'POST', body: { text: 'Thanks — are you free Thursday afternoon?' },
    })).status === 201);
  ok('and the founder can reply',
    (await founder(`/api/intros/${introId}/messages`, {
      method: 'POST', body: { text: 'Thursday works. 3pm IST?' },
    })).status === 201);

  /* A third party holding the id gets nothing. */
  const other = agent();
  await other('/api/auth/founder/register', {
    method: 'POST', body: { name: 'Nobody', email: `x.${stamp}@example.test`, password: 'x-pass-12345' },
  });
  ok('somebody else holding the id gets a 404',
    (await other(`/api/intros/${introId}/messages`, {
      method: 'POST', body: { text: 'let me in' },
    })).status === 404);

  /* And a locked investor loses all of it. */
  const ivCookie = investor.cookie();
  await admin(`/api/admin/accounts/investor/${encodeURIComponent(investorId)}/lock`, {
    method: 'POST', body: { reason: 'firm requested a pause' },
  });
  investor.setCookie(ivCookie);
  ok('a locked investor stops working mid-session',
    (await investor('/api/investors/founders')).status === 401);
}

/* ───────────────────────────────────────────────────────────────────────── */

let child = null;
let dataDir = null;

async function main() {
  if (BOOT) {
    dataDir = mkdtempSync(join(tmpdir(), 'vwp-acct-'));
    child = spawn(process.execPath, [join(ROOT, 'gateway', 'server.js')], {
      cwd: ROOT,
      env: {
        ...process.env,
        VWP_SERVICES: 'none',
        VWP_DATA_DIR: dataDir,
        GATEWAY_PORT: String(PORT),
        PORT: String(PORT),
        HOST: '127.0.0.1',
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
  } else if (!await waitForBoot(3000)) {
    console.log(`\n  Nothing is answering on ${BASE}. Run with --boot.\n`);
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

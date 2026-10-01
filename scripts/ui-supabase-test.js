/* ─────────────────────────────────────────────────────────────────────────
   The Supabase buttons, in a browser, against a stand-in Supabase.

   `test-supabase.js` proves the gateway's half. This proves the other half:
   that the buttons appear only when they should, that an OAuth redirect
   completes and lands somebody signed in, that a phone code works, and — the
   one worth the whole harness — that an access token does not stay sitting in
   the address bar afterwards.

   The stub answers the four GoTrue endpoints this product actually uses:
   `/authorize`, `/otp`, `/verify` and `/user`. It is not a Supabase
   implementation; it is the shape of one, which is what a client test needs.

     node scripts/ui-supabase-test.js
     node scripts/ui-supabase-test.js --headed
   ───────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(import.meta.url);
const ROOT = join(HERE.slice(0, HERE.lastIndexOf('/')), '..');

const PORT = Number(process.env.PORT || 8137);
const STUB_PORT = Number(process.env.STUB_PORT || 8138);
const BASE = `http://127.0.0.1:${PORT}`;
const STUB = `http://127.0.0.1:${STUB_PORT}`;
const ANON = 'stub-anon-key';
const HEADED = process.argv.includes('--headed');

let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  console.log('\n  Playwright is not installed — skipping the browser test.\n');
  process.exit(0);
}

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

/* ── the stand-in ─────────────────────────────────────────────────────── */
const stamp = Date.now();
const TOKENS = new Map();          // access_token -> user
const CODES = new Map();           // phone -> code

const jwt = (n) => `${Buffer.from('{"alg":"HS256"}').toString('base64url')}`
  + `.${Buffer.from(JSON.stringify({ sub: n })).toString('base64url')}.sig`;

const GOOGLE_TOKEN = jwt(`google-${stamp}`);
TOKENS.set(GOOGLE_TOKEN, {
  id: `sb-google-${stamp}`,
  email: `google.${stamp}@example.test`,
  email_confirmed_at: new Date().toISOString(),
  user_metadata: { full_name: 'Meera Iyer' },
  app_metadata: { provider: 'google' },
});

const LINKEDIN_TOKEN = jwt(`linkedin-${stamp}`);
TOKENS.set(LINKEDIN_TOKEN, {
  id: `sb-linkedin-${stamp}`,
  email: `linkedin.${stamp}@example.test`,
  email_confirmed_at: new Date().toISOString(),
  /* The OpenID claim names, which is what LinkedIn actually sends — `name`
     and `picture`, not `full_name` and `avatar_url`. */
  user_metadata: { name: 'Devika Rao', picture: 'https://media.example.test/li.png' },
  app_metadata: { provider: 'linkedin_oidc' },
});

/* Keyed by the SLUG Supabase answers to, not by the flag name. This is the
   half of the LinkedIn work that is easy to get wrong and invisible until a
   real project rejects it: `linkedin` is the retired v2 provider and comes
   back "Unsupported provider". The stub is strict about it for that reason. */
const PROVIDER_TOKENS = new Map([
  ['google', GOOGLE_TOKEN],
  ['linkedin_oidc', LINKEDIN_TOKEN],
]);

function body(req) {
  return new Promise((resolve) => {
    let b = '';
    req.on('data', (d) => { b += d; });
    req.on('end', () => { try { resolve(JSON.parse(b || '{}')); } catch { resolve({}); } });
  });
}

/* The last `provider=` the browser asked for, so a test can assert on the
   slug itself rather than only on the sign-in having worked. */
let lastAuthorizeProvider = null;

const stub = createServer(async (req, res) => {
  const u = new URL(req.url, STUB);
  const send = (code, obj) => {
    res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
    res.end(JSON.stringify(obj));
  };

  /* The browser calls these cross-origin, so the preflight has to be answered
     or every one of them fails before it is sent. A real Supabase project
     allows any origin on the auth endpoints for exactly this reason. */
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': 'authorization,apikey,content-type',
      'access-control-allow-methods': 'POST,GET,OPTIONS',
    });
    return res.end();
  }

  if (u.pathname === '/auth/v1/authorize') {
    /* Implicit flow: bounce straight back with the token in the fragment,
       which is what Supabase does once the provider has said yes. */
    const back = u.searchParams.get('redirect_to') || '/';
    lastAuthorizeProvider = u.searchParams.get('provider') || '';
    const token = PROVIDER_TOKENS.get(lastAuthorizeProvider);
    if (!token) {
      /* What a real project answers for a slug it does not know — an error in
         the fragment, not an HTTP error. A page that reads only
         `access_token` would sit there doing nothing. */
      res.writeHead(302, {
        location: `${back}#error=invalid_request&error_description=Unsupported+provider`,
      });
      return res.end();
    }
    res.writeHead(302, { location: `${back}#access_token=${token}&token_type=bearer&expires_in=3600` });
    return res.end();
  }

  if (u.pathname === '/auth/v1/otp') {
    const b = await body(req);
    if (!b.phone) return send(400, { msg: 'phone is required' });
    CODES.set(b.phone, '424242');
    return send(200, {});
  }

  if (u.pathname === '/auth/v1/verify') {
    const b = await body(req);
    if (CODES.get(b.phone) !== b.token) return send(401, { msg: 'Token has expired or is invalid' });
    const token = jwt(`phone-${b.phone}`);
    TOKENS.set(token, {
      id: `sb-phone-${b.phone}`,
      phone: b.phone,
      phone_confirmed_at: new Date().toISOString(),
      user_metadata: {},
      app_metadata: { provider: 'phone' },
    });
    return send(200, { access_token: token, token_type: 'bearer', expires_in: 3600 });
  }

  if (u.pathname === '/auth/v1/user') {
    const auth = String(req.headers.authorization || '');
    const t = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    const user = TOKENS.get(t);
    if (!user) return send(401, { msg: 'invalid claim' });
    return send(200, user);
  }

  return send(404, {});
});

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


/* ── what counts as "something went wrong on the page" ───────────────────
   A real JS exception always counts. A console line that reads "Failed to
   load resource" does not, on its own: Chromium makes its own background
   requests — captive-portal detection, component updates — and behind a
   corporate or sandbox proxy those fail loudly in the console while having
   nothing whatever to do with the document under test.

   A resource failure that IS ours is caught below instead, by origin. That is
   both quieter and stricter: it cannot be fooled by ambient noise, and it
   cannot miss one of our own files 404ing. */
function watchPage(page, sink, origins, tag) {
  page.on('pageerror', (e) => sink.push(`${tag}${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/Failed to load resource/i.test(t)) return;
    sink.push(`${tag}${t}`);
  });
  page.on('requestfailed', (r) => {
    if (!origins.some((o) => r.url().startsWith(o))) return;
    const why = r.failure()?.errorText ?? 'failed';
    /* A cancelled request is not a failed one. Navigating away, reloading, or
       closing a page aborts everything in flight — and this product holds an
       SSE stream open on /api/live, so every reload in a test produces
       exactly one of these. Counting it would mean the assertion goes red for
       the test doing its job. */
    if (why === 'net::ERR_ABORTED') return;
    sink.push(`${tag}${r.url()} — ${why}`);
  });
}

let child = null;
let browser = null;
let dataDir = null;

async function run() {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 900 } });
  const page = await ctx.newPage();
  const pageErrors = [];
  const ORIGINS = [BASE, STUB, 'http://127.0.0.1:8139'];
  watchPage(page, pageErrors, ORIGINS, '');

  /* ══════════════════════════════════════════════════════════ Google ═══ */
  section('Google, from the founder door');

  await page.goto(`${BASE}/founder`, { waitUntil: 'networkidle' });
  await page.waitForSelector('#btnGoogle', { state: 'visible', timeout: 15000 });
  ok('the Google button appears when the gateway says it is on', true);
  ok('  and so does the LinkedIn one',
    await page.locator('#btnLinkedIn').isVisible());
  ok('  and so does the phone one',
    await page.locator('#btnPhone').isVisible());

  await page.locator('#btnGoogle').click();
  /* Through the stub's /authorize, back to /founder with a fragment, then
     into the gateway, then to /app. */
  await page.waitForURL(`${BASE}/app**`, { timeout: 20000 });
  ok('A GOOGLE SIGN-IN LANDS IN THE APP', true);
  ok('  the slug sent was google', lastAuthorizeProvider === 'google',
    `sent provider=${lastAuthorizeProvider}`);

  /* The one worth the harness. A token in the address bar survives a
     screenshot, a shared link and the back button, and stays valid for an
     hour. */
  ok('THE ACCESS TOKEN IS NOT LEFT IN THE URL',
    !page.url().includes('access_token'), page.url());

  const me = await page.evaluate(() => fetch('/api/auth/me').then((r) => r.json()));
  ok('  and the session is a real founder', me.role === 'founder');
  ok('  named from the Google profile', me.founder?.name === 'Meera Iyer', JSON.stringify(me.founder));

  /* Going back to /founder while signed in must not re-run the redirect. */
  await page.goto(`${BASE}/founder`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  ok('revisiting the door does not replay the sign-in',
    !page.url().includes('access_token'));

  await ctx.close();

  /* ════════════════════════════════════════════════════════ LinkedIn ═══ */
  section('LinkedIn, from the founder door');

  const ctxLi = await browser.newContext({ viewport: { width: 1100, height: 900 } });
  const pLi = await ctxLi.newPage();
  watchPage(pLi, pageErrors, ORIGINS, '[linkedin] ');

  /* The one assertion that is really about LinkedIn rather than about OAuth:
     that the browser sends `linkedin_oidc`. The stub refuses anything else,
     so a regression to `provider=linkedin` ends up on /founder with an error
     fragment and this never reaches /app. */
  await pLi.goto(`${BASE}/founder`, { waitUntil: 'networkidle' });
  await pLi.waitForSelector('#btnLinkedIn', { state: 'visible', timeout: 15000 });
  await pLi.locator('#btnLinkedIn').click();
  await pLi.waitForURL(`${BASE}/app**`, { timeout: 20000 });
  ok('A LINKEDIN SIGN-IN LANDS IN THE APP', true);
  ok('  AND THE SLUG SENT WAS linkedin_oidc', lastAuthorizeProvider === 'linkedin_oidc',
    `sent provider=${lastAuthorizeProvider}`);

  ok('  the access token is not left in the URL either',
    !pLi.url().includes('access_token'), pLi.url());

  const meLi = await pLi.evaluate(() => fetch('/api/auth/me').then((r) => r.json()));
  ok('  the session is a real founder', meLi.role === 'founder');
  ok('  named from the LinkedIn profile', meLi.founder?.name === 'Devika Rao',
    JSON.stringify(meLi.founder));
  ok('  and it is a DIFFERENT account from the Google one',
    Boolean(meLi.founder?.founderId) && meLi.founder?.founderId !== me.founder?.founderId,
    `${meLi.founder?.founderId} vs ${me.founder?.founderId}`);

  await ctxLi.close();

  /* ══════════════════════════════════════════════════════════ phone ═══ */
  section('A phone number, from the investor portal');

  const ctx2 = await browser.newContext({ viewport: { width: 1100, height: 900 } });
  const p2 = await ctx2.newPage();
  watchPage(p2, pageErrors, ORIGINS, '[investor] ');

  await p2.goto(`${BASE}/investor`, { waitUntil: 'networkidle' });
  await p2.waitForSelector('text=OR CONTINUE WITH', { timeout: 15000 });
  ok('the investor portal offers the same ways in', true);
  ok('  including LinkedIn',
    await p2.getByRole('button', { name: 'Continue with LinkedIn' }).isVisible());

  await p2.getByRole('button', { name: 'Continue with a phone number' }).click();
  await p2.waitForSelector('#sb-phone', { timeout: 5000 });
  const phone = `+91999${String(stamp).slice(-7)}`;
  await p2.locator('#sb-phone').fill(phone);
  await p2.getByRole('button', { name: 'Send code' }).click();
  await p2.waitForSelector('#sb-code', { timeout: 10000 });
  ok('asking for a code reveals the code field', true);

  /* Scoped to the row the code field is in. Three buttons on this page say
     "Sign in" — the gate's own tab, its submit, and this one — and a locator
     that matches all three is a test that breaks the next time somebody adds
     a fourth. */
  const codeSubmit = p2.locator('.otprow:has(#sb-code) button');
  await p2.locator('#sb-code').fill('000000');
  await codeSubmit.click();
  await p2.waitForTimeout(1500);
  ok('a WRONG code is refused, and says so',
    (await p2.locator('body').innerText()).match(/expired|invalid|did not work/i) !== null,
    (await p2.locator('.err').innerText().catch(() => '(no error box)')));

  await p2.locator('#sb-code').fill('424242');
  await codeSubmit.click();
  await p2.waitForSelector('text=Awaiting review', { timeout: 20000 });
  ok('THE RIGHT CODE SIGNS THEM IN', true);
  /* The rule that must survive every door: an investor is not verified by
     having a working phone. */
  ok('  AND THEY LAND PENDING, NOT VERIFIED', true);

  const ivMe = await p2.evaluate(() => fetch('/api/auth/me').then((r) => r.json()));
  ok('  the session is an investor', ivMe.role === 'investor');
  ok('  with the phone on the record', String(ivMe.investor?.phone || '').includes(String(stamp).slice(-7)),
    JSON.stringify(ivMe.investor?.phone));

  await ctx2.close();

  /* ════════════════════════════════════════════════ when it is off ═══ */
  section('An install with no Supabase project');

  /* The claim the whole design rests on: none of this is load-bearing. */
  const off = spawn(process.execPath, [join(ROOT, 'gateway', 'server.js')], {
    cwd: ROOT,
    env: {
      ...process.env,
      VWP_SERVICES: 'none',
      VWP_DATA_DIR: mkdtempSync(join(tmpdir(), 'vwp-nosupa-')),
      GATEWAY_PORT: '8139',
      PORT: '8139',
      HOST: '127.0.0.1',
      SUPABASE_URL: '',
      SUPABASE_ANON_KEY: '',
      SUPABASE_AUTH_GOOGLE: '',
      SUPABASE_AUTH_LINKEDIN: '',
      SUPABASE_AUTH_PHONE: '',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  try {
    const until = Date.now() + 15000;
    let up = false;
    while (Date.now() < until && !up) {
      try { up = (await fetch('http://127.0.0.1:8139/api/health', { signal: AbortSignal.timeout(1200) })).ok; }
      catch { await sleep(250); }
    }
    ok('a gateway with no Supabase keys still starts', up);

    const ctx3 = await browser.newContext({ viewport: { width: 1100, height: 900 } });
    const p3 = await ctx3.newPage();
    watchPage(p3, pageErrors, ORIGINS, '[no-supabase] ');
    await p3.goto('http://127.0.0.1:8139/founder', { waitUntil: 'networkidle' });
    await p3.waitForSelector('#form', { timeout: 15000 });
    ok('the password form is exactly where it was', true);
    ok('  and nothing Supabase is offered',
      !(await p3.locator('#btnGoogle').isVisible())
      && !(await p3.locator('#btnLinkedIn').isVisible())
      && !(await p3.locator('#btnPhone').isVisible()));

    /* And it still works. */
    /* By id, not by role. These carry role="tab", which overrides the
       implicit button role — getByRole('button') matches neither of them. */
    /* Sign up / Sign in is the line at the foot of the card now (Oct 2026). */
    if ((await p3.textContent('#switchBtn')).trim() === 'Sign up') await p3.locator('#switchBtn').click();
    await p3.locator('#name').fill('Arjun Mehta');
    await p3.locator('#email').fill(`nosupa.${stamp}@example.test`);
    await p3.locator('#password').fill('founder-pass-1234');
    await p3.locator('#go').click();
    await p3.waitForURL('**/app**', { timeout: 20000 });
    ok('PASSWORD SIGN-UP IS COMPLETELY UNAFFECTED', true);
    await ctx3.close();
  } finally {
    off.kill();
  }

  ok('nothing threw in any page', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
}

async function main() {
  await new Promise((r) => stub.listen(STUB_PORT, '127.0.0.1', r));

  dataDir = mkdtempSync(join(tmpdir(), 'vwp-uisupa-'));
  child = spawn(process.execPath, [join(ROOT, 'gateway', 'server.js')], {
    cwd: ROOT,
    env: {
      ...process.env,
      VWP_SERVICES: 'none',
      VWP_DATA_DIR: dataDir,
      GATEWAY_PORT: String(PORT),
      PORT: String(PORT),
      HOST: '127.0.0.1',
      SUPABASE_URL: STUB,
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

  browser = await chromium.launch({ ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}),
    headless: !HEADED,
    executablePath: process.env.PW_CHROMIUM || undefined,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  await run();
}

main()
  .catch((err) => {
    failures.push(`the test itself threw: ${err.message}`);
    console.log(`\n  !! ${err.stack}`);
  })
  .finally(async () => {
    if (browser) await browser.close().catch(() => {});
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

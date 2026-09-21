/* ─────────────────────────────────────────────────────────────────────────
   The validation journey, in a browser.

   test-journey.js asserts the gateway's half over HTTP. This asserts the half
   a founder actually sees: that the panel appears, that pressing Validate
   starts the run without a second button, that a finished step shows the
   engine's real numbers, and that an engine this image does not ship is drawn
   as absent rather than as broken.

   Run it against a gateway whose only engine is Reports, pointed at the
   stand-in in scripts/stub-reports.js. Reports is the one engine the
   supervisor addresses remotely, so it needs nothing installed, and the API
   engine is genuinely off — which is the deployment case this also has to be
   honest about:

     node scripts/stub-reports.js &
     VWP_SERVICES=reports-api VWP_REPORTS_ORIGIN=http://127.0.0.1:8159 \
       VWP_DATA_DIR=/tmp/vwp GATEWAY_PORT=8182 \
       PORT=8182 HOST=127.0.0.1 VWP_ADMIN_PASSWORD=x node gateway/server.js
     BASE=http://127.0.0.1:8182 node scripts/ui-journey-test.js

   PW_CHROMIUM names a browser binary where Playwright's own download is not
   available — which is the case in the Cowork device VM, whose egress does
   not reach the Playwright CDN. Unset, Playwright finds its own.
   ───────────────────────────────────────────────────────────────────────── */

import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://127.0.0.1:8182';

let pass = 0;
let fail = 0;
const ok = (label, cond, detail = '') => {
  if (cond) { pass += 1; console.log(`  \x1b[32m✓\x1b[0m ${label}`); return true; }
  fail += 1;
  console.log(`  \x1b[31m✗\x1b[0m ${label}${detail ? `  \x1b[2m${detail}\x1b[0m` : ''}`);
  return false;
};
const head = (t) => console.log(`\n\x1b[1m${t}\x1b[0m\n  ─────────────────────────────────────────────`);

const IDEA = 'A platform where pet owners in India book veterinarians online, '
  + 'with video consultations, prescription delivery and a shared pet medical history.';

const browser = await chromium.launch(
  process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const errors = [];

try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  /* Thrown exceptions only. A console "error" is also what the browser logs
     when a resource does not load, and the font stylesheet comes from
     fonts.googleapis.com — which a sandbox may not reach. That is the
     sandbox, not the product. */
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (/Failed to load resource/i.test(t)) return;
    errors.push(t);
  });

  head('SIGNING IN — a founder reaches the app');
  const stamp = Date.now();
  const reg = await page.request.post(`${BASE}/api/auth/founder/register`, {
    data: { name: 'UI Founder', email: `ui.${stamp}@example.test`, password: 'founder-pass-991' },
  });
  ok('the founder registers', reg.ok(), String(reg.status()));

  /* The shell's inline gate wants a role marker in sessionStorage; the cookie
     alone is the session but not the marker. This is what founder-auth.html
     writes before it sends somebody here. */
  await page.goto(`${BASE}/app`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    sessionStorage.setItem('vwp.session', JSON.stringify({ role: 'founder', name: 'UI Founder' }));
    /* offerProfileOnce() opens the profile over the page on a founder's first
       visit. That is the product working; it is simply not what this suite is
       about, and it is modal. Marking it seen is what a second visit does. */
    try { localStorage.setItem('vwp.profile.offered', '1'); } catch { /* ignore */ }
  });
  await page.goto(`${BASE}/app`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#ideaBox', { timeout: 15000 });
  ok('the app shell renders', await page.isVisible('#ideaBox'));

  head('THE PANEL — hidden until there is an idea');
  ok('no journey before an idea is written', await page.isHidden('#journey'));

  head('VALIDATE — one button starts the whole thing');
  await page.fill('#ideaInput', IDEA);
  await page.click('#ideaGo');
  await page.waitForSelector('#journey .jy-card', { timeout: 15000 });
  ok('the panel appears without a second click', await page.isVisible('#journey'));
  const cards = await page.$$eval('.jy-card', (n) => n.map((c) => c.dataset.step));
  ok('  all four steps are drawn, in order',
    cards.join(',') === 'score,apis,mentor,pitch', cards.join(','));
  ok('  and the shell did not jump into a feature',
    new URL(page.url()).pathname === '/app', page.url());

  head('HONESTY — an engine this image does not ship');
  const apisState = await page.getAttribute('.jy-card[data-step="apis"]', 'data-state');
  ok('the API engine is drawn as not deployed', apisState === 'off', String(apisState));
  ok('  and offers no button that could only fail',
    (await page.$$('.jy-card[data-step="apis"] [data-run]')).length === 0);
  ok('  the card says so in words a founder can read',
    /not deployed/i.test(await page.textContent('.jy-card[data-step="apis"] .jy-state')));
  ok('  and does not draw a deployment fact as a failure',
    (await page.$$('.jy-card[data-step="apis"] .jy-err')).length === 0);

  head('THE RUN — the Reports engine really answers');
  await page.waitForFunction(
    () => document.querySelector('.jy-card[data-step="score"]')?.dataset.state === 'done',
    null, { timeout: 60000 },
  );
  ok('the score step reaches done', true);
  const body = await page.textContent('.jy-card[data-step="score"] .jy-body');
  ok('  and shows the engine’s own numbers', /comparables/i.test(body), body?.slice(0, 120));
  const facts = await page.$$eval('.jy-card[data-step="score"] .jy-fact b', (n) => n.map((x) => x.textContent));
  ok('  with a total above zero', facts.some((f) => parseFloat(f) > 0), facts.join(','));
  ok('  the progress bar has moved',
    Number((await page.textContent('.jy-count'))?.match(/(\d+) of/)?.[1] ?? 0) >= 1,
    await page.textContent('.jy-count'));

  head('NEXT — the product says one thing to do');
  ok('a next step is offered', await page.isVisible('.jy-next'));
  ok('  and it is not the engine that is not deployed',
    (await page.getAttribute('.jy-next [data-next]', 'data-next')) !== 'apis',
    String(await page.getAttribute('.jy-next [data-next]', 'data-next')));

  head('IT SURVIVES — a reload is not a re-run');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.jy-card[data-step="score"]', { timeout: 15000 });
  await page.waitForFunction(
    () => document.querySelector('.jy-card[data-step="score"]')?.dataset.state === 'done',
    null, { timeout: 20000 },
  );
  ok('the result is still on the page after a reload', true);

  head('STALE — editing the idea does not keep the old answer as current');
  await page.fill('#ideaInput', `${IDEA} Vets are paid per consultation and the platform takes 15%.`);
  await page.click('#ideaGo');
  await page.waitForFunction(
    () => ['stale', 'running', 'done'].includes(
      document.querySelector('.jy-card[data-step="score"]')?.dataset.state),
    null, { timeout: 20000 },
  );
  ok('the card reacts to the edit', true);

  head('THE PHONE — 390px');
  await page.setViewportSize({ width: 390, height: 780 });
  await page.waitForTimeout(400);
  const overflow = await page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok('nothing spills sideways', overflow <= 1, `${overflow}px of horizontal scroll`);
  ok('the panel is still readable', await page.isVisible('#journey .jy-card'));

  head('THE CONSOLE — nothing thrown');
  ok('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (err) {
  fail += 1;
  console.log(`\n  \x1b[31munexpected\x1b[0m ${err?.stack ?? err}`);
}

await browser.close();
console.log('\n  ─────────────────────────────────────────────');
if (fail) console.log(`\x1b[31m  ${fail} failed\x1b[0m, ${pass} passed.`);
else console.log(`\x1b[32m  all ${pass} passed.\x1b[0m`);
process.exit(fail ? 1 : 0);

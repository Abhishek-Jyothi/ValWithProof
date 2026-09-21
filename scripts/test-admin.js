/* ─────────────────────────────────────────────────────────────────────────
   What the operator can see, and what they cannot.

   The administrator's console grew a front page, a system view and a record
   per person. Three of those are conveniences. The fourth is a disclosure,
   and this file exists for it:

     A FOUNDER'S PRIVATE IDEA IS NOT AN OPERATOR'S TO READ.

   The consent rule in ideas.js is per idea and its default is no. It would
   have been easy to decide an administrator is the exception — they already
   see the audit log, the support queue and every payment. gateway/admin.js
   decides otherwise, and the decision is worth nothing unless something
   checks it, because it is one `?:` away from being reversed by accident.

   So the founder-record assertions below are in two halves. An idea the
   founder OPENED to mentors comes back whole. An idea they have NOT opened
   comes back as a row: a date, a length, how many steps ran and the score —
   and no title, no text, no risk sentences, no recommendation.

   The rest is ordinary: the four routes are administrators-only, they answer
   404 rather than 403 for somebody who does not exist, and the numbers are
   the ones the records hold.

     node scripts/test-admin.js          (needs a gateway on BASE)
     node scripts/test-admin.js --boot   (starts its own)
   ───────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { createReportsStub } from './stub-reports.js';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(import.meta.url);
const ROOT = join(HERE.slice(0, HERE.lastIndexOf('/')), '..');
const BOOT = process.argv.includes('--boot');
const PORT = Number(process.env.PORT || (BOOT ? 8163 : 8080));
const BASE = process.env.BASE || `http://127.0.0.1:${PORT}`;

const ADMIN_USER = BOOT ? '000001' : (process.env.VWP_ADMIN_USER || '000001');
const ADMIN_PASSWORD = BOOT ? 'admin-console-pw-1' : (process.env.VWP_ADMIN_PASS || '15081947');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let pass = 0;
let fail = 0;
const ok = (label, cond, detail = '') => {
  if (cond) { pass += 1; console.log(`  \x1b[32m✓\x1b[0m ${label}`); return true; }
  fail += 1;
  console.log(`  \x1b[31m✗\x1b[0m ${label}${detail ? `  \x1b[2m${detail}\x1b[0m` : ''}`);
  return false;
};
const head = (t) => console.log(`\n\x1b[1m${t}\x1b[0m\n  ─────────────────────────────────────────────`);

/* ── the stand-in Reports engine ──────────────────────────────────────────
   Reports is the one engine the supervisor can address REMOTELY, so a
   stand-in on loopback gives this suite a real validation to redact without
   Python or a 190 MB index. Nothing in its payload quotes the idea it was
   sent, so a leak of the founder's words below could only come from the
   gateway. See scripts/stub-reports.js. */
const REPORTS_STUB_PORT = Number(process.env.REPORTS_STUB_PORT || 8164);
let stub = null;
if (BOOT) {
  stub = createReportsStub();
  await new Promise((r) => stub.listen(REPORTS_STUB_PORT, '127.0.0.1', r));
}

let child = null;
if (BOOT) {
  child = spawn(process.execPath, [join(ROOT, 'gateway', 'server.js')], {
    cwd: ROOT,
    env: {
      ...process.env,
      /* Reports only, pointed at the stand-in above, so a real validation
         exists to be redacted. The API engine is off, which the System view
         has to report as a deployment choice rather than a fault. */
      VWP_SERVICES: 'reports-api',
      VWP_REPORTS_ORIGIN: `http://127.0.0.1:${REPORTS_STUB_PORT}`,
      VWP_DATA_DIR: mkdtempSync(join(tmpdir(), 'vwp-admin-')),
      GATEWAY_PORT: String(PORT), PORT: String(PORT), HOST: '127.0.0.1',
      VWP_ADMIN_USER: ADMIN_USER,
      VWP_ADMIN_PASSWORD: ADMIN_PASSWORD,
      VWP_ADMIN_ACCOUNTS: '',
      VWP_SETTLE_SWEEP_MS: '86400000',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let boot = '';
  child.stdout.on('data', (d) => { boot += d; });
  child.stderr.on('data', (d) => { boot += d; });
  const until = Date.now() + 30000;
  let up = false;
  while (Date.now() < until && !up) {
    try {
      const r = await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(1500) });
      up = r.ok;
    } catch { /* not yet */ }
    if (!up) await sleep(250);
  }
  if (!up) {
    console.log(`\n  the gateway did not come up on ${PORT}.\n${boot}`);
    process.exit(1);
  }
}

const jars = new Map();
async function call(who, method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(jars.get(who) ? { cookie: jars.get(who) } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'manual',
  });
  const set = res.headers.getSetCookie?.() ?? [];
  if (set.length) {
    const jar = new Map((jars.get(who) ?? '').split('; ').filter(Boolean)
      .map((c) => [c.slice(0, c.indexOf('=')), c.slice(c.indexOf('=') + 1)]));
    for (const c of set) {
      const kv = c.split(';')[0];
      jar.set(kv.slice(0, kv.indexOf('=')), kv.slice(kv.indexOf('=') + 1));
    }
    jars.set(who, [...jar].map(([k, v]) => `${k}=${v}`).join('; '));
  }
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
}

const OPEN_IDEA = 'A platform where pet owners in India book veterinarians online, '
  + 'with video consultations, prescription delivery and a shared pet medical history.';
const SHUT_IDEA = 'A quiet marketplace for second-hand laboratory equipment, sold between '
  + 'university departments, with condition grading and escrow on the transfer.';

try {
  const stamp = Date.now();

  head('SETUP — an administrator, a founder with two ideas, and a mentor');
  const adm = await call('a', 'POST', '/api/auth/admin/login', {
    user: ADMIN_USER, password: ADMIN_PASSWORD,
  });
  if (!ok('an administrator signs in', adm.status === 200, `status ${adm.status}`)) {
    console.log('\n  Stopped: nothing below can pass without this.');
    if (child) child.kill('SIGTERM');
if (stub) stub.close();
    process.exit(1);
  }

  const reg = await call('f', 'POST', '/api/auth/founder/register', {
    name: 'Record Founder', email: `rec.${stamp}@example.test`, password: 'founder-pass-991',
  });
  ok('a founder registers', reg.status === 200 || reg.status === 201, `status ${reg.status}`);

  /* Two ideas, and the older one is the one they open — so the test is not
     accidentally passing because "the current idea" happens to be the open
     one. */
  const shut = await call('f', 'POST', '/api/idea', { idea: SHUT_IDEA });
  const shutId = shut.data?.current?.id;
  await call('f', 'POST', '/api/journey/run', { steps: ['score'] });
  let ranShut = 0;
  for (let i = 0; i < 80 && !ranShut; i += 1) {
    const v = await call('f', 'GET', '/api/journey');
    ranShut = (v.data?.steps ?? []).filter((x) => x.status === 'done').length;
    if (!ranShut) await sleep(300);
  }
  ok('their first idea is validated', Boolean(shutId) && ranShut >= 1, `${shutId} · ${ranShut}`);

  const opened = await call('f', 'POST', '/api/idea', { idea: OPEN_IDEA });
  const openId = opened.data?.current?.id;
  await call('f', 'POST', '/api/journey/run', { steps: ['score'] });
  let ranOpen = 0;
  for (let i = 0; i < 80 && !ranOpen; i += 1) {
    const v = await call('f', 'GET', '/api/journey');
    ranOpen = (v.data?.steps ?? []).filter((x) => x.status === 'done').length;
    if (!ranOpen) await sleep(300);
  }
  const flip = await call('f', 'PATCH', `/api/ideas/${encodeURIComponent(openId)}`, { open: true });
  ok('their second is validated and opened to mentors',
    Boolean(openId) && ranOpen >= 1 && flip.data?.idea?.open === true, `${openId} · ${ranOpen}`);

  const mreg = await call('m', 'POST', '/api/auth/mentor/register', {
    name: 'Record Mentor', email: `recm.${stamp}@example.test`, password: 'mentor-pass-991',
  });
  const mentorId = mreg.data?.mentor?.id;
  await call('m', 'POST', '/api/security/nda/sign', {});
  await call('a', 'PATCH', `/api/mentors/${mentorId}`, {
    status: 'active', meetLink: 'https://meet.google.com/abc-defg-hij',
    priceMode: 'free', sessionPriceInr: 0, sessionMins: 30,
  });
  ok('a mentor applies and is verified', Boolean(mentorId));

  /* A mentor reading the open idea, so there is something in the audit log
     and a scope signature on the record below. */
  const read = await call('m', 'POST', `/api/ideas/${encodeURIComponent(openId)}/view`);
  ok('  and reads the open idea under the agreement', read.status === 200, `status ${read.status}`);

  head('WHO MAY ASK — administrators only');
  const ROUTES = ['/api/admin/overview', '/api/admin/system',
    `/api/admin/founders/${encodeURIComponent(reg.data?.founder?.founderId ?? 'x')}/record`,
    `/api/admin/mentors/${encodeURIComponent(mentorId)}/record`];
  for (const r of ROUTES) {
    const anon = await call('x', 'GET', r);
    ok(`a stranger is refused ${r.replace(/\/[^/]+\/record$/, '/…/record')}`,
      anon.status === 401, `status ${anon.status}`);
  }
  const asFounder = await call('f', 'GET', '/api/admin/overview');
  ok('a signed-in founder is refused too', asFounder.status === 403, `status ${asFounder.status}`);
  const asMentor = await call('m', 'GET', '/api/admin/system');
  ok('and so is a verified mentor', asMentor.status === 403, `status ${asMentor.status}`);

  head('THE FRONT PAGE');
  const ov = await call('a', 'GET', '/api/admin/overview');
  ok('the overview answers', ov.status === 200, `status ${ov.status}`);
  ok('  it counts the founder that exists', Number(ov.data?.totals?.founders) >= 1,
    String(ov.data?.totals?.founders));
  ok('  and the mentor', Number(ov.data?.totals?.mentorsActive) >= 1,
    String(ov.data?.totals?.mentorsActive));
  ok('  it knows two ideas have been validated', Number(ov.data?.totals?.ideas) >= 2,
    String(ov.data?.totals?.ideas));
  ok('  three windows, each with money stated', ['day', 'week', 'month']
    .every((k) => ov.data?.[k] && typeof ov.data[k].revenue === 'string'),
    JSON.stringify(ov.data?.day));
  ok('  the new founder is inside the 24-hour window', Number(ov.data?.day?.founders) >= 1,
    String(ov.data?.day?.founders));
  ok('  and the audit log is quoted rather than retold',
    Array.isArray(ov.data?.recent) && ov.data.recent.some((e) => typeof e.action === 'string'),
    JSON.stringify((ov.data?.recent ?? [])[0] ?? null).slice(0, 120));

  head('THE SYSTEM VIEW');
  const sys = await call('a', 'GET', '/api/admin/system');
  ok('the system view answers', sys.status === 200, `status ${sys.status}`);
  const engines = sys.data?.engines ?? [];
  ok('  every engine is listed', engines.length >= 4, String(engines.length));
  ok('  the one this image ships is running',
    engines.find((e) => e.id === 'reports-api')?.ready === true,
    JSON.stringify(engines.find((e) => e.id === 'reports-api') ?? null).slice(0, 120));
  ok('  the ones it does not are `off`, not failed',
    engines.filter((e) => e.id.startsWith('apis')).every((e) => e.status === 'off'));
  ok('  it says which store is live', typeof sys.data?.storage?.driver === 'string',
    String(sys.data?.storage?.driver));
  ok('  and whether it survives a restart', typeof sys.data?.storage?.durable === 'boolean');
  ok('  validation counts are there, and are counts only',
    Number(sys.data?.validation?.ideas) >= 2
    && Number(sys.data?.validation?.steps?.score?.done) >= 2,
    JSON.stringify(sys.data?.validation?.steps?.score ?? null));
  ok('  no idea text reaches the system view',
    !JSON.stringify(sys.data ?? {}).includes('veterinarians'));
  ok('  and recent warnings are collected', Array.isArray(sys.data?.errors));

  head('ONE FOUNDER, JOINED UP');
  /* The credential's own field name — `founderId`, not `id`. Written out
     rather than guessed, because an undefined id here makes every assertion
     below fail for a reason that has nothing to do with what is being
     tested, which is exactly what happened the first time. */
  const founderId = reg.data?.founder?.founderId;
  ok('the founder id is in hand', Boolean(founderId), String(founderId));
  const miss = await call('a', 'GET', '/api/admin/founders/nobody-at-all/record');
  ok('an unknown founder is a 404', miss.status === 404, `status ${miss.status}`);
  const rec = await call('a', 'GET', `/api/admin/founders/${encodeURIComponent(founderId)}/record`);
  ok('the record answers', rec.status === 200, `status ${rec.status}`);
  ok('  with the account', rec.data?.account?.id === founderId);
  ok('  both ideas are listed', (rec.data?.ideas ?? []).length === 2,
    String((rec.data?.ideas ?? []).length));
  ok('  bookings, meetings, threads, support and activity are all present',
    ['bookings', 'meetings', 'threads', 'support', 'activity'].every((k) => Array.isArray(rec.data?.[k])));
  ok('  the money is stated', typeof rec.data?.money?.display?.spent === 'string',
    String(rec.data?.money?.display?.spent));

  head('THE DISCLOSURE — an open idea, and a private one');
  const openRow = (rec.data?.ideas ?? []).find((i) => i.id === openId);
  const shutRow = (rec.data?.ideas ?? []).find((i) => i.id === shutId);
  ok('both rows came back', Boolean(openRow) && Boolean(shutRow));

  ok('the OPEN idea is shown whole — the founder already disclosed it',
    openRow?.open === true && typeof openRow?.text === 'string'
    && openRow.text.includes('veterinarians'),
    JSON.stringify(openRow?.text ?? null).slice(0, 80));
  ok('  with its title', Boolean(openRow?.title), String(openRow?.title));
  ok('  and how many mentors have read it', Number(openRow?.views) >= 1, String(openRow?.views));

  ok('the PRIVATE idea has no text', shutRow?.text === null, JSON.stringify(shutRow?.text));
  ok('  and no title — the title is the first line of the text',
    shutRow?.title === null, JSON.stringify(shutRow?.title));
  ok('  nothing of it reaches the answer at all',
    !JSON.stringify(shutRow ?? {}).includes('laboratory'),
    JSON.stringify(shutRow ?? {}).slice(0, 200));

  ok('  but the operator can still see it exists and was validated',
    Number(shutRow?.ran) >= 1 && Number(shutRow?.chars) > 0,
    JSON.stringify({ ran: shutRow?.ran, chars: shutRow?.chars }));
  ok('  with the numbers the engine produced',
    Number(shutRow?.validation?.score?.total) > 0,
    JSON.stringify(shutRow?.validation?.score ?? null));
  /* The recommendation and the risk sentences are prose ABOUT this idea, so
     they go with the text. The number and the band describe how the market
     reads it and say nothing the founder wrote. */
  ok('  and the prose about it withheld',
    shutRow?.validation?.score?.recommendation === null
    && (shutRow?.validation?.score?.risks ?? []).length === 0,
    JSON.stringify(shutRow?.validation?.score?.recommendation));
  ok('  where the open idea keeps it',
    typeof openRow?.validation?.score?.recommendation === 'string',
    JSON.stringify(openRow?.validation?.score?.recommendation));

  head('ONE MENTOR, JOINED UP');
  const mMiss = await call('a', 'GET', '/api/admin/mentors/nobody/record');
  ok('an unknown mentor is a 404', mMiss.status === 404, `status ${mMiss.status}`);
  const mrec = await call('a', 'GET', `/api/admin/mentors/${encodeURIComponent(mentorId)}/record`);
  ok('the record answers', mrec.status === 200, `status ${mrec.status}`);
  ok('  with the registry row', mrec.data?.mentor?.id === mentorId);
  ok('  earnings, sessions and meetings are present',
    Boolean(mrec.data?.earnings) && Array.isArray(mrec.data?.sessions)
    && Array.isArray(mrec.data?.meetings));
  ok('  the platform agreement is on file',
    Boolean(mrec.data?.nda?.platform?.at), JSON.stringify(mrec.data?.nda?.platform ?? null));
  ok('  and so is the idea they confirmed for',
    (mrec.data?.nda?.scopes ?? []).some((x) => x.scope === `idea:${openId}`),
    JSON.stringify((mrec.data?.nda?.scopes ?? []).map((x) => x.scope)));
  ok('  reports and activity are present',
    Array.isArray(mrec.data?.reports) && Array.isArray(mrec.data?.activity));
} catch (err) {
  fail += 1;
  console.log(`\n  \x1b[31munexpected\x1b[0m ${err?.stack ?? err}`);
}

console.log('\n  ─────────────────────────────────────────────');
if (fail) console.log(`\x1b[31m  ${fail} failed\x1b[0m, ${pass} passed.`);
else console.log(`\x1b[32m  all ${pass} passed.\x1b[0m`);
if (child) child.kill('SIGTERM');
process.exit(fail ? 1 : 0);

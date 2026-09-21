/* ─────────────────────────────────────────────────────────────────────────
   One idea, four steps, and a record of what has actually been run.

   The product had four engines joined by a query string. The shell handed
   each one `?idea=` and nothing anywhere knew whether any of them had
   answered — so a score did not survive a reload, and no part of the product
   could say "this idea scored 41" to the mentor about to spend an hour on it.

   What is asserted here, over real HTTP against a real gateway:

     ownership     a journey is read by the founder whose idea it is, and by
                   nobody else. An idea id is short and guessable, and a
                   journey carries the idea's results.
     honesty       an engine this image does not ship reports `off`, before
                   anything is run, rather than offering a button that can
                   only fail.
     the run       an engine is called server-side and its answer is kept as
                   a summary that survives a second request. Reports is the
                   one engine that can be addressed REMOTELY — the supervisor
                   health-checks VWP_REPORTS_ORIGIN rather than spawning a
                   process — so a stand-in on loopback exercises the real
                   path here without Python or a 190 MB index.
     staleness     editing the idea does not silently keep yesterday's result
                   as current. It goes `stale`, and nothing is recomputed
                   until the founder says so.
     deletion      deleting the idea takes its results with it.

   The two derived steps (a mentor booked, a pitch registered) are read from
   records that live elsewhere and are asserted here only to be present and
   `todo` for a founder who has neither.

     node scripts/test-journey.js          (needs a gateway on BASE)
     node scripts/test-journey.js --boot   (starts its own)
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
const PORT = Number(process.env.PORT || (BOOT ? 8158 : 8080));
const BASE = process.env.BASE || `http://127.0.0.1:${PORT}`;

/* Booting its own gateway means owning its own administrator, so the mentor
   section below does not depend on whatever .env happens to say. Against a
   gateway somebody else started, fall back to the defaults the other suites
   here use. */
const ADMIN_USER = BOOT ? '000001' : (process.env.VWP_ADMIN_USER || '000001');
const ADMIN_PASSWORD = BOOT ? 'journey-admin-pw-1' : (process.env.VWP_ADMIN_PASS || '15081947');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ── the stand-in Reports engine ──────────────────────────────────────────
   Reports is the one engine the supervisor can address REMOTELY — it health-
   checks VWP_REPORTS_ORIGIN instead of spawning a process — so a stand-in on
   loopback exercises the real path here without Python or a 190 MB index.
   Shared with test-admin.js and the UI harnesses; see scripts/stub-reports.js
   for the payload and why its shape matters. */
const REPORTS_STUB_PORT = Number(process.env.REPORTS_STUB_PORT || 8159);
let stub = null;
if (BOOT) {
  stub = createReportsStub();
  await new Promise((r) => stub.listen(REPORTS_STUB_PORT, '127.0.0.1', r));
}

let pass = 0;
let fail = 0;
const ok = (label, cond, detail = '') => {
  if (cond) { pass += 1; console.log(`  \x1b[32m✓\x1b[0m ${label}`); return true; }
  fail += 1;
  console.log(`  \x1b[31m✗\x1b[0m ${label}${detail ? `  \x1b[2m${detail}\x1b[0m` : ''}`);
  return false;
};
const head = (t) => console.log(`\n\x1b[1m${t}\x1b[0m\n  ─────────────────────────────────────────────`);

let child = null;
if (BOOT) {
  child = spawn(process.execPath, [join(ROOT, 'gateway', 'server.js')], {
    cwd: ROOT,
    env: {
      ...process.env,
      /* Reports only, and pointed at the stand-in above. A remote service
         needs nothing installed here, so the run assertions below go through
         the real supervisor → callEngine → summarise → store path. The API
         engine wants a build and stays `off`, which is the deployment case
         this also has to be honest about. */
      VWP_SERVICES: 'reports-api',
      VWP_REPORTS_ORIGIN: `http://127.0.0.1:${REPORTS_STUB_PORT}`,
      VWP_DATA_DIR: mkdtempSync(join(tmpdir(), 'vwp-journey-')),
      GATEWAY_PORT: String(PORT), PORT: String(PORT), HOST: '127.0.0.1',
      VWP_ADMIN_USER: '000001',
      VWP_ADMIN_PASSWORD: 'journey-admin-pw-1',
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

const stepOf = (view, id) => (view?.steps ?? []).find((s) => s.id === id) ?? {};

/** Poll the journey until `id` leaves `running`, or give up. */
async function settle(who, id, ms = 40000) {
  const until = Date.now() + ms;
  let view = null;
  while (Date.now() < until) {
    view = (await call(who, 'GET', '/api/journey')).data;
    const st = stepOf(view, id).status;
    if (st && st !== 'running' && st !== 'todo') return view;
    await sleep(300);
  }
  return view;
}

const IDEA = 'A platform where pet owners in India book veterinarians online, '
  + 'with video consultations, prescription delivery and a shared pet medical history.';

try {
  const stamp = Date.now();

  head('SETUP — a founder with an idea');
  const reg = await call('f', 'POST', '/api/auth/founder/register', {
    name: 'Journey Founder', email: `journey.${stamp}@example.test`, password: 'founder-pass-991',
  });
  ok('the founder registers', reg.status === 200 || reg.status === 201, `status ${reg.status}`);

  const saved = await call('f', 'POST', '/api/idea', { idea: IDEA });
  const ideaId = saved.data?.current?.id;
  ok('the idea is saved and has an id', saved.status === 200 && Boolean(ideaId), `status ${saved.status}`);

  head('THE JOURNEY — before anything has been run');
  const first = await call('f', 'GET', '/api/journey');
  ok('the journey answers', first.status === 200, `status ${first.status}`);
  ok('  it is about the idea that was just saved', first.data?.idea?.id === ideaId,
    String(first.data?.idea?.id));
  ok('  four steps, in order', (first.data?.steps ?? []).map((s) => s.id).join(',')
    === 'score,apis,mentor,pitch',
    (first.data?.steps ?? []).map((s) => s.id).join(','));
  ok('  nothing claims to be done', (first.data?.steps ?? []).every((s) => s.status !== 'done'));
  ok('  the first thing worth doing is the score',
    first.data?.next?.id === 'score', JSON.stringify(first.data?.next));

  head('HONESTY — an engine this image does not ship');
  ok('the API engine says off rather than offering a button',
    stepOf(first.data, 'apis').status === 'off', stepOf(first.data, 'apis').status);
  ok('  and is marked unrunnable', stepOf(first.data, 'apis').runnable === false);
  ok('  with a reason a founder can read',
    /deployment/i.test(String(stepOf(first.data, 'apis').error ?? '')),
    String(stepOf(first.data, 'apis').error));
  ok('Reports, which IS reachable, is ready to run',
    stepOf(first.data, 'score').status === 'todo'
    && stepOf(first.data, 'score').runnable === true,
    JSON.stringify({ status: stepOf(first.data, 'score').status,
      runnable: stepOf(first.data, 'score').runnable }));

  head('THE RUN — the gateway calls the engine itself');
  const started = await call('f', 'POST', '/api/journey/run', { steps: ['score'] });
  ok('the run is accepted immediately', started.status === 200, `status ${started.status}`);
  ok('  and does not block on the engine',
    ['running', 'todo'].includes(stepOf(started.data, 'score').status),
    stepOf(started.data, 'score').status);

  const after = await settle('f', 'score');
  const scored = stepOf(after, 'score');
  ok('the step finishes done', scored.status === 'done', `${scored.status} — ${scored.error ?? ''}`);
  ok('  with a total off the engine', Number(scored.summary?.total) > 0,
    JSON.stringify(scored.summary?.total));
  ok('  a band to put on the card', Boolean(scored.summary?.band), String(scored.summary?.band));
  ok('  the comparables counted', Number(scored.summary?.comparables) > 0,
    JSON.stringify(scored.summary?.comparables));
  ok('  three names a founder can go and look up',
    (scored.summary?.examples ?? []).length === 3, JSON.stringify(scored.summary?.examples));
  ok('  and it took a measurable amount of time', Number(scored.ms) >= 0, String(scored.ms));

  head('IT IS KEPT — a second request is not a second run');
  const again = await call('f', 'GET', '/api/journey');
  ok('the result is still there', stepOf(again.data, 'score').status === 'done');
  ok('  byte for byte the same summary',
    JSON.stringify(stepOf(again.data, 'score').summary) === JSON.stringify(scored.summary));
  /* The API engine is next in STEPS order and is not in this image. Naming it
     anyway would be the product pointing at a button it has just disabled, so
     the suggestion has to step over it. */
  ok('  and the next step steps over the engine this image does not ship',
    again.data?.next?.id === 'mentor', JSON.stringify(again.data?.next));

  head('OWNERSHIP — somebody else’s idea is not readable');
  const reg2 = await call('g', 'POST', '/api/auth/founder/register', {
    name: 'Other Founder', email: `other.${stamp}@example.test`, password: 'founder-pass-992',
  });
  ok('a second founder registers', reg2.status === 200 || reg2.status === 201, `status ${reg2.status}`);
  const peek = await call('g', 'GET', `/api/journey?idea=${encodeURIComponent(ideaId)}`);
  ok('they cannot read the first founder’s journey', peek.status === 404, `status ${peek.status}`);
  const peekRun = await call('g', 'POST', `/api/journey/run?idea=${encodeURIComponent(ideaId)}`, {});
  ok('  and cannot run anything against it', peekRun.status === 404, `status ${peekRun.status}`);
  const anon = await call('x', 'GET', '/api/journey');
  ok('a stranger gets nothing at all', anon.status === 401, `status ${anon.status}`);

  head('STALENESS — the score belongs to the words that produced it');
  const edited = await call('f', 'POST', '/api/idea', {
    idea: IDEA + ' Vets are paid per consultation and the platform takes a 15% fee.',
  });
  ok('the founder edits the idea', edited.status === 200 && edited.data?.current?.id === ideaId,
    `status ${edited.status}, id ${edited.data?.current?.id}`);
  const stale = await call('f', 'GET', '/api/journey');
  ok('the score goes stale rather than staying current',
    stepOf(stale.data, 'score').status === 'stale', stepOf(stale.data, 'score').status);
  ok('  the old answer is still there to read', Boolean(stepOf(stale.data, 'score').summary));
  ok('  and the product asks rather than recomputing',
    stale.data?.next?.id === 'score', JSON.stringify(stale.data?.next));

  const rerun = await call('f', 'POST', '/api/journey/run', { steps: ['score'] });
  ok('re-running is accepted', rerun.status === 200, `status ${rerun.status}`);
  const fresh = await settle('f', 'score');
  ok('  and the result is current again', stepOf(fresh, 'score').status === 'done',
    stepOf(fresh, 'score').status);

  head('THE DERIVED STEPS — read from records that own them');
  ok('a founder with no booking has not done the mentor step',
    stepOf(fresh, 'mentor').status === 'todo', stepOf(fresh, 'mentor').status);
  ok('  and it is not offered as something to run here',
    stepOf(fresh, 'mentor').runnable === false);
  ok('a founder with no pitch has not done the investor step',
    stepOf(fresh, 'pitch').status === 'todo', stepOf(fresh, 'pitch').status);

  /* ══════════════════════════════════════════════════════════════════════
     What a mentor may see of it.

     This is the consequential half. A mentor reading a founder's idea is the
     most sensitive disclosure in the product and it already has a rule — the
     title is visible, the text waits for the Mentor Confidentiality Agreement
     for that ONE idea. The validation is part of the idea, so it has to ride
     on exactly the same signature, and the only way to know it does is to
     look before signing and after.
     ══════════════════════════════════════════════════════════════════════ */

  head('A MENTOR — the evidence rides on the same signature as the text');
  const mreg = await call('m', 'POST', '/api/auth/mentor/register', {
    name: 'Journey Mentor', email: `jmentor.${stamp}@example.test`, password: 'mentor-pass-991',
  });
  const mentorId = mreg.data?.mentor?.id;
  ok('a mentor applies', mreg.status === 201 && Boolean(mentorId), `status ${mreg.status}`);
  const mnda = await call('m', 'POST', '/api/security/nda/sign', {});
  ok('  and signs the platform confidentiality agreement', mnda.status === 201, `status ${mnda.status}`);

  const adm = await call('a', 'POST', '/api/auth/admin/login', {
    user: ADMIN_USER, password: ADMIN_PASSWORD,
  });
  ok('an administrator signs in', adm.status === 200, `status ${adm.status}`);
  const active = await call('a', 'PATCH', `/api/mentors/${mentorId}`, {
    status: 'active', meetLink: 'https://meet.google.com/abc-defg-hij',
    priceMode: 'free', sessionPriceInr: 0, sessionMins: 30,
  });
  ok('  and verifies them — browse is closed to anybody they have not',
    active.status === 200, `status ${active.status}`);

  const opened = await call('f', 'PATCH', `/api/ideas/${encodeURIComponent(ideaId)}`, { open: true });
  ok('the founder opens this one idea to mentors', opened.status === 200 && opened.data?.idea?.open === true,
    `status ${opened.status}`);

  const browse1 = await call('m', 'GET', '/api/ideas/browse');
  const seen1 = (browse1.data?.ideas ?? []).find((x) => x.id === ideaId);
  ok('the idea reaches the mentor’s browse', browse1.status === 200 && Boolean(seen1),
    `status ${browse1.status}`);
  ok('  locked, because they have not signed for THIS idea', seen1?.locked === true);
  ok('  the text is withheld', !seen1?.text);
  ok('  the EVIDENCE is withheld too', seen1?.proof == null, JSON.stringify(seen1?.proof ?? null));
  ok('  but they are told how many steps have been run, which says nothing about the idea',
    Number(seen1?.ran) >= 1, String(seen1?.ran));

  const read = await call('m', 'POST', `/api/ideas/${encodeURIComponent(ideaId)}/view`);
  ok('the mentor confirms the agreement for this idea and reads it', read.status === 200,
    `status ${read.status}`);
  ok('  the text arrives', String(read.data?.text ?? '').length > 20);
  ok('  and so does the validation, in the same answer', Boolean(read.data?.proof),
    JSON.stringify(read.data?.proof ?? null).slice(0, 120));
  ok('  with the score the founder actually ran',
    Number(read.data?.proof?.score?.total) > 0,
    JSON.stringify(read.data?.proof?.score ?? null));

  /* The PDF path is a handle on the Reports engine's cache and is not scoped
     to a mentor. A mentor needs the number, the band and the risks; they do
     not need a URL that hands out the whole report. */
  const asText = JSON.stringify(read.data?.proof ?? {});
  ok('  and no report handle crosses with it',
    !/pdfUrl|reportId/.test(asText), asText.slice(0, 160));

  const browse2 = await call('m', 'GET', '/api/ideas/browse');
  const seen2 = (browse2.data?.ideas ?? []).find((x) => x.id === ideaId);
  ok('browse now shows the idea unlocked', seen2?.locked === false);
  ok('  with the evidence on the card', Boolean(seen2?.proof));

  /* A different mentor has signed nothing for this idea. */
  const m2 = await call('n', 'POST', '/api/auth/mentor/register', {
    name: 'Other Mentor', email: `omentor.${stamp}@example.test`, password: 'mentor-pass-992',
  });
  await call('n', 'POST', '/api/security/nda/sign', {});
  await call('a', 'PATCH', `/api/mentors/${m2.data?.mentor?.id}`, {
    status: 'active', meetLink: 'https://meet.google.com/zzz-zzzz-zzz',
    priceMode: 'free', sessionPriceInr: 0, sessionMins: 30,
  });
  const browse3 = await call('n', 'GET', '/api/ideas/browse');
  const seen3 = (browse3.data?.ideas ?? []).find((x) => x.id === ideaId);
  ok('a second mentor, who has signed for nothing, sees it locked', seen3?.locked === true);
  ok('  and gets no evidence either — the signature is per mentor, per idea',
    seen3?.proof == null, JSON.stringify(seen3?.proof ?? null));

  head('DELETION — an idea takes its results with it');
  const gone = await call('f', 'DELETE', `/api/ideas/${encodeURIComponent(ideaId)}`);
  ok('the idea is deleted', gone.status === 200, `status ${gone.status}`);
  const empty = await call('f', 'GET', '/api/journey');
  ok('  the journey is empty rather than orphaned',
    empty.data?.idea === null || empty.data?.idea?.id !== ideaId,
    JSON.stringify(empty.data?.idea?.id ?? null));
  ok('  and the founder is asked for an idea',
    empty.data?.next?.id === 'idea', JSON.stringify(empty.data?.next));
} catch (err) {
  fail += 1;
  console.log(`\n  \x1b[31munexpected\x1b[0m ${err?.stack ?? err}`);
}

console.log('\n  ─────────────────────────────────────────────');
if (fail) console.log(`\x1b[31m  ${fail} failed\x1b[0m, ${pass} passed.`);
else console.log(`\x1b[32m  all ${pass} passed.\x1b[0m`);
if (child) child.kill('SIGTERM');
if (stub) stub.close();
process.exit(fail ? 1 : 0);

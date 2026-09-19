/* ─────────────────────────────────────────────────────────────────────────
   One idea, five steps, and a record of what has actually been run.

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
     the run       the prototype engine — the one with no dependencies, so it
                   really runs here — is called server-side and its answer is
                   kept as a summary that survives a second request.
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
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(import.meta.url);
const ROOT = join(HERE.slice(0, HERE.lastIndexOf('/')), '..');
const BOOT = process.argv.includes('--boot');
const PORT = Number(process.env.PORT || (BOOT ? 8158 : 8080));
const BASE = process.env.BASE || `http://127.0.0.1:${PORT}`;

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

let child = null;
if (BOOT) {
  child = spawn(process.execPath, [join(ROOT, 'gateway', 'server.js')], {
    cwd: ROOT,
    env: {
      ...process.env,
      /* The one engine in this repository with no dependencies to install, so
         the run assertions below exercise the real path rather than a stub.
         Reports wants Python and a ~190 MB index; the API engine wants a
         build. Both are `off` here, which is the deployment case this also
         has to be honest about. */
      VWP_SERVICES: 'prototypes',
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
  ok('  five steps, in order', (first.data?.steps ?? []).map((s) => s.id).join(',')
    === 'score,prototype,apis,mentor,pitch',
    (first.data?.steps ?? []).map((s) => s.id).join(','));
  ok('  nothing claims to be done', (first.data?.steps ?? []).every((s) => s.status !== 'done'));
  /* Reports is not in this image, so the first thing worth doing is the
     first thing that CAN be done. Suggesting a step the deployment cannot
     run would be the product pointing at a button it has just disabled. */
  ok('  the next step skips the engine this image does not ship',
    first.data?.next?.id === 'prototype', JSON.stringify(first.data?.next));

  head('HONESTY — an engine this image does not ship');
  ok('Reports says off rather than offering a button', stepOf(first.data, 'score').status === 'off',
    stepOf(first.data, 'score').status);
  ok('  and is marked unrunnable', stepOf(first.data, 'score').runnable === false);
  ok('  with a reason a founder can read',
    /deployment/i.test(String(stepOf(first.data, 'score').error ?? '')),
    String(stepOf(first.data, 'score').error));
  ok('the API engine says the same', stepOf(first.data, 'apis').status === 'off',
    stepOf(first.data, 'apis').status);
  ok('the prototype engine, which IS shipped, is ready to run',
    stepOf(first.data, 'prototype').status === 'todo'
    && stepOf(first.data, 'prototype').runnable === true,
    JSON.stringify({ status: stepOf(first.data, 'prototype').status,
      runnable: stepOf(first.data, 'prototype').runnable }));

  head('THE RUN — the gateway calls the engine itself');
  const started = await call('f', 'POST', '/api/journey/run', { steps: ['prototype'] });
  ok('the run is accepted immediately', started.status === 200, `status ${started.status}`);
  ok('  and does not block on the engine',
    ['running', 'todo'].includes(stepOf(started.data, 'prototype').status),
    stepOf(started.data, 'prototype').status);

  const after = await settle('f', 'prototype');
  const proto = stepOf(after, 'prototype');
  ok('the step finishes done', proto.status === 'done', `${proto.status} — ${proto.error ?? ''}`);
  ok('  with screens counted', Number(proto.summary?.screens) > 0, JSON.stringify(proto.summary?.screens));
  ok('  a product name off the idea', Boolean(proto.summary?.productName), String(proto.summary?.productName));
  ok('  screen titles to show on the card', (proto.summary?.screenTitles ?? []).length > 0,
    JSON.stringify(proto.summary?.screenTitles));
  ok('  and it took a measurable amount of time', Number(proto.ms) >= 0, String(proto.ms));

  head('IT IS KEPT — a second request is not a second run');
  const again = await call('f', 'GET', '/api/journey');
  ok('the result is still there', stepOf(again.data, 'prototype').status === 'done');
  ok('  byte for byte the same summary',
    JSON.stringify(stepOf(again.data, 'prototype').summary) === JSON.stringify(proto.summary));
  ok('  and the next step has moved on', again.data?.next?.id !== 'prototype',
    JSON.stringify(again.data?.next));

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
  ok('the prototype result goes stale rather than staying current',
    stepOf(stale.data, 'prototype').status === 'stale', stepOf(stale.data, 'prototype').status);
  ok('  the old answer is still there to read', Boolean(stepOf(stale.data, 'prototype').summary));
  ok('  and the product asks rather than recomputing',
    stale.data?.next?.id === 'prototype', JSON.stringify(stale.data?.next));

  const rerun = await call('f', 'POST', '/api/journey/run', { steps: ['prototype'] });
  ok('re-running is accepted', rerun.status === 200, `status ${rerun.status}`);
  const fresh = await settle('f', 'prototype');
  ok('  and the result is current again', stepOf(fresh, 'prototype').status === 'done',
    stepOf(fresh, 'prototype').status);

  head('THE DERIVED STEPS — read from records that own them');
  ok('a founder with no booking has not done the mentor step',
    stepOf(fresh, 'mentor').status === 'todo', stepOf(fresh, 'mentor').status);
  ok('  and it is not offered as something to run here',
    stepOf(fresh, 'mentor').runnable === false);
  ok('a founder with no pitch has not done the investor step',
    stepOf(fresh, 'pitch').status === 'todo', stepOf(fresh, 'pitch').status);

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
process.exit(fail ? 1 : 0);

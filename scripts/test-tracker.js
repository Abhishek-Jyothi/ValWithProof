/* ─────────────────────────────────────────────────────────────────────────
   Founder Success Tracker — six stages, a meeting and a proof each.

   Boots a gateway, registers a founder and two mentors, stops it, writes
   meeting rooms for that founder into its data directory (attended, not yet
   happened, and somebody else's), boots it again and walks the tracker:

     • a stage needs an attended meeting before it takes a proof
     • a proof completes the stage and opens the next one
     • a meeting counts for one stage only; the next stage can use another mentor
     • a meeting that has not happened, or is not the founder's, is refused
     • the stage's mentor sees the update and can open that stage's proof;
       the other mentor cannot, and neither can a stranger
     • files are checked by type and bytes

     node scripts/test-tracker.js
   ───────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(import.meta.url);
const ROOT = join(HERE.slice(0, HERE.lastIndexOf('/')), '..');
const PORT = Number(process.env.PORT || 8173);
const BASE = `http://127.0.0.1:${PORT}`;
const DATA = mkdtempSync(join(tmpdir(), 'vwp-tracker-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let pass = 0; let fail = 0;
const ok = (label, cond, detail = '') => {
  if (cond) { pass += 1; console.log(`  \x1b[32m✓\x1b[0m ${label}`); return true; }
  fail += 1; console.log(`  \x1b[31m✗\x1b[0m ${label}${detail ? `  \x1b[2m${detail}\x1b[0m` : ''}`); return false;
};
const head = (t) => console.log(`\n\x1b[1m${t}\x1b[0m\n  ─────────────────────────────────────────────`);

let child = null; let boot = '';
async function up() {
  boot = '';
  child = spawn(process.execPath, [join(ROOT, 'gateway', 'server.js')], {
    cwd: ROOT,
    env: {
      ...process.env, VWP_SERVICES: 'none', VWP_DATA_DIR: DATA, VWP_STATE_SYNC: 'off', VWP_STORE: 'json',
      GATEWAY_PORT: String(PORT), PORT: String(PORT), HOST: '127.0.0.1',
      VWP_ADMIN_USER: '000001', VWP_ADMIN_PASSWORD: 'tracker-admin-pw-1', VWP_ADMIN_ACCOUNTS: '',
      VWP_SETTLE_SWEEP_MS: '86400000',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', (d) => { boot += d; });
  child.stderr.on('data', (d) => { boot += d; });
  for (const until = Date.now() + 30000; Date.now() < until;) {
    try { if ((await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(1500) })).ok) return true; } catch { /* not yet */ }
    await sleep(250);
  }
  console.log(boot); return false;
}
async function down() {
  if (!child) return;
  const gone = new Promise((r) => child.once('exit', r));
  child.kill('SIGTERM'); await Promise.race([gone, sleep(4000)]); child = null;
}

const jars = new Map();
async function call(who, method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method, redirect: 'manual',
    headers: { 'content-type': 'application/json', ...(jars.get(who) ? { cookie: jars.get(who) } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const set = res.headers.getSetCookie?.() ?? [];
  if (set.length) {
    const jar = new Map((jars.get(who) ?? '').split('; ').filter(Boolean).map((c) => [c.slice(0, c.indexOf('=')), c.slice(c.indexOf('=') + 1)]));
    for (const c of set) { const kv = c.split(';')[0]; jar.set(kv.slice(0, kv.indexOf('=')), kv.slice(kv.indexOf('=') + 1)); }
    jars.set(who, [...jar].map(([k, v]) => `${k}=${v}`).join('; '));
  }
  const text = await res.text();
  let data = text; try { data = JSON.parse(text); } catch { /* bytes */ }
  return { status: res.status, data, headers: res.headers };
}
const brief = (r) => `HTTP ${r.status} ${JSON.stringify(r.data).slice(0, 220)}`;

/* A real 1×1 PNG and a real (tiny) PDF, and a text file wearing a PDF's type. */
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const PDF = 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n').toString('base64');
const FAKE = 'data:application/pdf;base64,' + Buffer.from('<script>alert(1)</script>').toString('base64');

try {
  if (!await up()) process.exit(1);
  const stamp = Date.now();
  const rf = await call('f', 'POST', '/api/auth/founder/register', { name: 'Tara Tracker', email: `tara.${stamp}@example.test`, password: 'founder-pass-1234' });
  const fid = (await call('f', 'GET', '/api/auth/me')).data?.founder?.founderId;
  await call('x', 'POST', '/api/auth/founder/register', { name: 'Xavier Other', email: `x.${stamp}@example.test`, password: 'founder-pass-1234' });
  const xid = (await call('x', 'GET', '/api/auth/me')).data?.founder?.founderId;
  const m1 = await call('m1', 'POST', '/api/auth/mentor/register', { name: 'Mira Mentor', email: `mira.${stamp}@example.test`, password: 'mentor-pass-1234' });
  const m2 = await call('m2', 'POST', '/api/auth/mentor/register', { name: 'Neel Mentor', email: `neel.${stamp}@example.test`, password: 'mentor-pass-1234' });
  const m1id = m1.data?.mentor?.id; const m2id = m2.data?.mentor?.id;
  ok('setup: two founders and two mentors', rf.status < 300 && fid && xid && m1id && m2id, `${fid} ${xid} ${m1id} ${m2id}`);
  await down();

  const H = 3600000; const now = Date.now();
  const room = (id, founderId, mentorId, mentorName, extra) => ({
    id, founderId, mentorId, mentorName, founderName: 'F', topic: 'Stage chat', date: '', utcHour: 0,
    durationMin: 45, createdAt: now - 50 * H, status: 'done', startedAt: now - 48 * H, endedAt: now - 47 * H, ...extra,
  });
  writeFileSync(join(DATA, 'meetings.json'), JSON.stringify([
    room('mt_a', fid, m1id, 'Mira Mentor'),
    room('mt_b', fid, m2id, 'Neel Mentor', { startedAt: now - 30 * H, endedAt: now - 29 * H }),
    room('mt_future', fid, m1id, 'Mira Mentor', { status: 'scheduled', startedAt: 0, endedAt: 0 }),
    room('mt_other', xid, m1id, 'Mira Mentor'),
  ]));
  if (!await up()) process.exit(1);

  head('THE FOUNDER — starting');
  let r = await call('f', 'GET', '/api/tracker');
  ok('no tracker yet, six stages described', r.status === 200 && r.data.tracker === null && r.data.stages?.length === 6, brief(r));
  ok('only attended meetings are offered', r.data.eligibleMeetings?.map((m) => m.id).sort().join() === 'mt_a,mt_b', brief(r));
  ok('a mentor cannot read a founder tracker route', (await call('m1', 'GET', '/api/tracker')).status === 403);
  ok('the page opens on the founder details, with what is missing', Array.isArray(r.data.missingDetails)
    && r.data.missingDetails.includes('your startup name') && r.data.details?.name === 'Tara Tracker', brief(r));
  r = await call('f', 'POST', '/api/tracker/start');
  ok('the stages do not open before the details are filled in', r.status === 428 && r.data.error === 'details_required', brief(r));
  await call('f', 'PATCH', '/api/founder/profile', {
    company: 'TrackCo', oneLiner: 'Stock and credit for kirana stores', stage: 'Idea / validating',
    domains: ['Fintech & payments'], location: 'Hyderabad',
  });
  r = await call('f', 'GET', '/api/tracker');
  ok('once saved, nothing is missing', r.data.missingDetails?.length === 0 && r.data.details?.sector === 'Fintech & payments', brief(r));
  r = await call('f', 'POST', '/api/tracker/start');
  ok('the 90 days start on stage 1', r.status === 200 && r.data.tracker?.current === 'idea' && r.data.tracker?.daysLeft === 90, brief(r));
  ok('each stage has a target date inside the 90 days', r.data.stages?.every((s) => s.targetAt > now && s.targetAt <= now + 91 * 24 * H));

  head('STAGE 1 — meeting, then proof');
  r = await call('f', 'POST', '/api/tracker/stage/idea/proof', { link: 'https://example.com/onepager' });
  ok('a proof before a meeting is refused', r.status === 409 && r.data.error === 'no_meeting', brief(r));
  r = await call('f', 'POST', '/api/tracker/stage/market/meeting', { meetingId: 'mt_a' });
  ok('a later stage cannot be worked on yet', r.status === 409 && r.data.error === 'not_current', brief(r));
  r = await call('f', 'POST', '/api/tracker/stage/idea/meeting', { meetingId: 'mt_future' });
  ok('a meeting that has not happened is refused', r.status === 409 && r.data.error === 'not_attended', brief(r));
  r = await call('f', 'POST', '/api/tracker/stage/idea/meeting', { meetingId: 'mt_other' });
  ok("another founder's meeting is refused", r.status === 404, brief(r));
  r = await call('f', 'POST', '/api/tracker/stage/idea/meeting', { meetingId: 'mt_a' });
  ok('an attended meeting is attached', r.status === 200 && r.data.stages?.[0]?.meeting?.mentorId === m1id, brief(r));
  r = await call('f', 'POST', '/api/tracker/stage/idea/proof', { files: [{ name: 'evil.pdf', dataUrl: FAKE }] });
  ok('a file whose bytes do not match its type is refused', r.status === 400 && r.data.error === 'bad_file', brief(r));
  r = await call('f', 'POST', '/api/tracker/stage/idea/proof', { note: 'Problem statement v2', files: [{ name: 'onepager.pdf', dataUrl: PDF }, { name: 'persona.png', dataUrl: PNG }] });
  ok('the proof completes stage 1', r.status === 200 && r.data.stages?.[0]?.status === 'completed' && r.data.completed === 'idea', brief(r));
  ok('and stage 2 is open', r.data.tracker?.current === 'market' && r.data.stages?.[1]?.status === 'current');
  const proofIds = r.data.stages?.[0]?.proof?.files?.map((f) => f.id) ?? [];
  ok('the proof files are recorded', proofIds.length === 2);
  ok('meeting mt_a is no longer offered', !r.data.eligibleMeetings?.some((m) => m.id === 'mt_a'));

  head('STAGE 2 — a different mentor');
  r = await call('f', 'POST', '/api/tracker/stage/market/meeting', { meetingId: 'mt_a' });
  ok('the stage-1 meeting cannot be reused', r.status === 409, brief(r));
  r = await call('f', 'POST', '/api/tracker/stage/market/meeting', { meetingId: 'mt_b' });
  ok('a meeting with another mentor is attached', r.status === 200 && r.data.stages?.[1]?.meeting?.mentorId === m2id, brief(r));
  r = await call('f', 'POST', '/api/tracker/stage/market/proof', { link: 'javascript:alert(1)' });
  ok('a non-web link is refused', r.status === 400, brief(r));
  r = await call('f', 'POST', '/api/tracker/stage/market/proof', { note: '42 interviews', link: 'docs.google.com/survey' });
  ok('a link alone is a proof', r.status === 200 && r.data.tracker?.current === 'mvp' && r.data.stages?.[1]?.proof?.link === 'https://docs.google.com/survey', brief(r));

  head('THE MENTORS — updates, and only their own stage\'s proof');
  const v1 = await call('m1', 'GET', '/api/tracker/mentor');
  const f1 = v1.data?.founders?.find((x) => x.founderId === fid);
  ok('Mira sees the founder she mentored', v1.status === 200 && f1?.name === 'Tara Tracker' && f1.done === 2, brief(v1));
  ok("with the founder's details", f1?.company === 'TrackCo' && f1?.oneLiner === 'Stock and credit for kirana stores');
  ok('with stage 1 marked as hers, proof included', f1?.stages?.[0]?.isMine && f1.stages[0].proof?.files?.length === 2);
  ok("but not stage 2's proof", f1?.stages?.[1]?.isMine === false && f1.stages[1].proof === null && f1.stages[1].hasProof === true);
  ok('recent updates are listed, newest first', v1.data?.updates?.length >= 3 && v1.data.updates[0].at >= v1.data.updates.at(-1).at);
  const v2 = await call('m2', 'GET', '/api/tracker/mentor');
  ok("Neel sees stage 2's proof and not stage 1's", v2.data?.founders?.[0]?.stages?.[1]?.proof?.link && v2.data.founders[0].stages[0].proof === null);

  let d = await call('m1', 'GET', `/api/tracker/proof/${proofIds[0]}`);
  ok("the stage's mentor can open its proof", d.status === 200 && /application\/pdf/.test(d.headers.get('content-type')) && /attachment/.test(d.headers.get('content-disposition')), `HTTP ${d.status}`);
  d = await call('m2', 'GET', `/api/tracker/proof/${proofIds[0]}`);
  ok("another stage's mentor cannot", d.status === 404, `HTTP ${d.status}`);
  d = await call('x', 'GET', `/api/tracker/proof/${proofIds[0]}`);
  ok('another founder cannot', d.status === 404, `HTTP ${d.status}`);
  d = await call('f', 'GET', `/api/tracker/proof/${proofIds[1]}?inline=1`);
  ok('the founder can open their own, an image inline', d.status === 200 && /inline/.test(d.headers.get('content-disposition')), `HTTP ${d.status}`);
  d = await call('m1', 'GET', '/api/tracker/proof/tpf_doesnotexist');
  ok('an unknown id is the same 404', d.status === 404);
  head('THE TEAM — every tracker at a glance');
  ok('a mentor cannot list every tracker', (await call('m1', 'GET', '/api/tracker/admin')).status === 403);
  const al = await call('a', 'POST', '/api/auth/admin/login', { user: '000001', password: 'tracker-admin-pw-1' });
  const at = await call('a', 'GET', '/api/tracker/admin');
  const row = at.data?.trackers?.find((x) => x.founderId === fid);
  ok('an administrator sees the founder, stage and proofs', al.status === 200 && row?.done === 2 && row?.stageN === 3
    && row?.company === 'TrackCo' && row.stages[0].proof?.files?.length === 2 && at.data?.totals?.proofs === 2, brief(at));
  d = await call('a', 'GET', `/api/tracker/proof/${proofIds[0]}`);
  ok('and can open any proof', d.status === 200);

  const n = await call('m1', 'GET', '/api/notifications');
  ok('the stage mentor was notified', JSON.stringify(n.data).includes('completed stage 1'), brief(n));
} catch (err) {
  fail += 1; console.log(`  \x1b[31m✗\x1b[0m threw: ${err.stack}`);
}
console.log(`\n  ${pass} passed, ${fail} failed\n`);
if (fail) console.log(boot.split('\n').slice(-25).join('\n'));
await down();
process.exit(fail ? 1 : 0);

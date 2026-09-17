/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — THE MENTOR OWNS THE ROOM.

     node scripts/test-meet.js

   One claim, proved rather than argued: a founder and a mentor in one session
   are handed one identical Google Meet URL, it is THE MENTOR'S OWN, and this
   product created no room of its own to produce it — not even when a fully
   working Google account is configured and reachable.

   ── why that is the claim ────────────────────────────────────────────────

   It used to be the opposite. The gateway called the Meet REST API under the
   platform's Google account and used the mentor's pasted link only as a
   fallback. A Meet room belongs to whoever created it, so that made the
   PLATFORM the host: the mentor arrived as a guest in their own session, and
   a founder who got there first sat in a lobby waiting to be admitted by an
   unattended service account. Nobody could let them in.

   ── why there is a fake Google in here ───────────────────────────────────

   Because "we never call Google" cannot be checked by looking at the answer.
   Both sides getting the mentor's link is consistent with a run that also
   created three spaces and threw them away. So this stands a fake Google on
   127.0.0.1 — the token endpoint and both space-creation endpoints — and
   COUNTS every call. `spacesCreated` must be ZERO at the end of the run, and
   it must be zero with the credentials present, valid and answering: a
   product that only behaves because Google is misconfigured has not been
   fixed.

   `npm run google:doctor` is the other half of the story — it runs the OAuth
   code against the REAL Google with your credentials, which is still worth
   having for calendar invitations.

   Everything runs on a scratch data directory that is created and removed
   here, so it never touches data/ or anybody's real money.
   ───────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8231;
const GOOGLE_PORT = 8232;
const BASE = `http://127.0.0.1:${PORT}`;
const DATA = mkdtempSync(join(tmpdir(), 'vwp-meet-'));

/* One free mentor, so the whole run stays clear of the payment path — which
   has its own suite (scripts/test-money.js) and is not what is on trial here.
   Registered over HTTP below; the file starts empty. */
writeFileSync(join(DATA, 'mentors.json'), JSON.stringify([]));

/* The mentor's own room. Every URL this suite expects to see is this one. */
const MENTOR_ROOM = 'https://meet.google.com/mmm-nnnn-ooo';

/* ── the fake Google ─────────────────────────────────────────────────────── */

let spacesCreated = 0;
let calendarEventsCreated = 0;
let tokenCalls = 0;
/* Flipped by a test to make Google fail, so the refund path is exercised
   rather than assumed. */
let googleMode = 'ok';          // ok | meet-forbidden | down

const google = createServer((req, res) => {
  const send = (status, body) => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
  };
  if (req.url.startsWith('/token')) {
    tokenCalls += 1;
    return send(200, { access_token: `fake-access-${tokenCalls}`, expires_in: 3600, refresh_token: 'fake-refresh' });
  }
  if (googleMode === 'down') return send(500, { error: { message: 'backend error' } });

  if (req.url.startsWith('/v2/spaces')) {
    if (googleMode === 'meet-forbidden') {
      return send(403, { error: { message: 'Meet API is not available for this account.' } });
    }
    spacesCreated += 1;
    const code = `abc-defg-h${String(spacesCreated).padStart(2, '0')}`.slice(0, 12);
    return send(200, {
      name: `spaces/space-${spacesCreated}`,
      meetingUri: `https://meet.google.com/${code}`,
      meetingCode: code,
    });
  }
  if (req.url.startsWith('/calendar/')) {
    calendarEventsCreated += 1;
    const code = `cal-endr-k${String(calendarEventsCreated).padStart(2, '0')}`.slice(0, 12);
    return send(200, {
      id: `evt-${calendarEventsCreated}`,
      hangoutLink: `https://meet.google.com/${code}`,
    });
  }
  return send(404, { error: { message: 'not a route the fake Google knows' } });
});
await new Promise((r) => google.listen(GOOGLE_PORT, '127.0.0.1', r));

/* A refresh token already on disk, so the run starts from "an administrator
   connected Google last week" rather than driving a consent screen. */
writeFileSync(join(DATA, 'google_oauth.json'), JSON.stringify({
  refreshToken: 'fake-refresh', scope: 'test', account: 'ops@valwithproof.test',
  connectedAt: Date.now(), connectedBy: 'admin', provider: '',
}, null, 2));

/* ── the gateway under test ──────────────────────────────────────────────── */

const server = spawn(process.execPath, [join(ROOT, 'gateway/server.js')], {
  cwd: ROOT,
  stdio: ['ignore', 'pipe', 'pipe'],
  env: {
    ...process.env,
    HOST: '127.0.0.1',
    GATEWAY_PORT: String(PORT),
    VWP_DATA_DIR: DATA,
    VWP_SERVICES: 'none',
    VWP_ADMIN_PASSWORD: 'meet-suite-admin-pw',
    GOOGLE_CLIENT_ID: 'fake-client-id.apps.googleusercontent.com',
    GOOGLE_CLIENT_SECRET: 'fake-client-secret',
    GOOGLE_REDIRECT_URI: `${BASE}/api/google/callback`,
    VWP_GOOGLE_TOKEN_URL: `http://127.0.0.1:${GOOGLE_PORT}/token`,
    VWP_GOOGLE_MEET_URL: `http://127.0.0.1:${GOOGLE_PORT}/v2/spaces`,
    VWP_GOOGLE_CALENDAR_URL: `http://127.0.0.1:${GOOGLE_PORT}/calendar/v3/calendars/primary/events?conferenceDataVersion=1`,
  },
});
const serverLog = [];
server.stdout.on('data', (d) => serverLog.push(String(d)));
server.stderr.on('data', (d) => serverLog.push(String(d)));

/* ── harness ─────────────────────────────────────────────────────────────── */

const results = [];
const check = (name, pass, extra = '') => { results.push([pass, name, extra]); return pass; };
let section = (t) => console.log(`\n\x1b[1m${t}\x1b[0m`);

class Client {
  constructor(label) { this.jar = ''; this.label = label; }
  async go(path, { method = 'GET', body } = {}) {
    const res = await fetch(BASE + path, {
      method,
      headers: {
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(this.jar ? { cookie: this.jar } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      redirect: 'manual',
    });
    const set = res.headers.getSetCookie?.() ?? [];
    for (const c of set) this.jar = c.split(';')[0];
    const text = await res.text();
    let parsed; try { parsed = text ? JSON.parse(text) : {}; } catch { parsed = text; }
    return { status: res.status, body: parsed, headers: res.headers };
  }
}

const cleanup = () => {
  server.kill('SIGTERM');
  google.close();
  rmSync(DATA, { recursive: true, force: true });
};

async function waitForServer() {
  for (let i = 0; i < 100; i += 1) {
    try {
      const r = await fetch(`${BASE}/healthz`);
      if (r.ok) return;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`gateway never came up\n${serverLog.join('')}`);
}

/* ── the run ─────────────────────────────────────────────────────────────── */

try {
  await waitForServer();

  const founder = new Client('founder');
  const mentorC = new Client('mentor');
  const stranger = new Client('stranger');

  await founder.go('/api/auth/founder/register', {
    method: 'POST',
    body: { name: 'Test Founder', email: 'founder@meet.test', password: 'founder-password-1', company: 'Loomly' },
  });
  await mentorC.go('/api/auth/mentor/register', {
    method: 'POST',
    body: { name: 'Test Mentor', email: 'mentor@meet.test', password: 'mentor-password-1' },
  });
  await stranger.go('/api/auth/founder/register', {
    method: 'POST',
    body: { name: 'Nosy Founder', email: 'nosy@meet.test', password: 'founder-password-2', company: 'Elsewhere' },
  });

  const mentor = (await mentorC.go('/api/auth/me')).body.mentor;
  /* Free, and available now — the two conditions for an instant session. */
  await mentorC.go(`/api/mentors/${mentor.id}`, {
    method: 'PATCH',
    body: { availableUntil: Date.now() + 3600000, priceMode: 'free', sessionPriceInr: 0, sessionMins: 30,
            meetLink: MENTOR_ROOM },
  });
  /* And the two the security layer adds (gateway/security.js): an
     administrator has approved them, and they have signed the Mentor
     Confidentiality Agreement. A ring to anybody else is refused. */
  const approver = new Client('approver');
  await approver.go('/api/auth/admin/login', { method: 'POST', body: { user: 'admin', password: 'meet-suite-admin-pw' } });
  await approver.go(`/api/mentors/${mentor.id}`, { method: 'PATCH', body: { status: 'active' } });
  await mentorC.go('/api/security/nda/sign', { method: 'POST', body: {} });

  /* ══════════════════════════════ NO ROOM, NO SESSION ══ */
  section('NO LINK — the product will not invent a room to fill the gap');
  {
    const noLinkC = new Client('nolink');
    await noLinkC.go('/api/auth/mentor/register', {
      method: 'POST', body: { name: 'Linkless Mentor', email: 'nolink@meet.test', password: 'mentor-password-3' },
    });
    const noLink = (await noLinkC.go('/api/auth/me')).body.mentor;
    await noLinkC.go(`/api/mentors/${noLink.id}`, {
      method: 'PATCH', body: { availableUntil: Date.now() + 3600000, priceMode: 'free', sessionPriceInr: 0 },
    });

    const before = spacesCreated + calendarEventsCreated;
    const refused = await founder.go('/api/meetings/instant', {
      method: 'POST', body: { mentorId: noLink.id, goal: 'anything' },
    });
    check('a mentor with no room cannot hold an instant session',
      refused.status === 409, `status ${refused.status}`);
    check('and the refusal names the room, not our OAuth state',
      refused.body?.error === 'no_video', String(refused.body?.error));
    check('▶ Google was NOT reached for, even though it is configured and up',
      spacesCreated + calendarEventsCreated === before,
      `created ${spacesCreated + calendarEventsCreated - before}`);
    check('the founder is pointed at booking instead',
      /book a time/i.test(refused.body?.detail ?? ''), refused.body?.detail);
  }

  /* ═════════════════════════════════ THE CLAIM ══ */
  section('SAME ROOM — the founder and the mentor are handed one identical URL');
  {
    const before = spacesCreated;
    const started = await founder.go('/api/meetings/instant', {
      method: 'POST', body: { mentorId: mentor.id, goal: 'Pricing, today' },
    });
    check('the founder can start an instant meeting', started.status === 201, `status ${started.status}`);
    check('▶ NO Google space was created', spacesCreated - before === 0,
      `created ${spacesCreated - before}`);

    /* The founder is not handed the room until the mentor STARTS the
       meeting — confirm, then start, then join. */
    check('the response says the room is reserved', started.body?.meeting?.videoState === 'ready',
      String(started.body?.meeting?.videoState));
    check('▶ but hands the founder NO url before the mentor starts',
      !started.body?.meeting?.googleMeetUrl && !started.body?.request?.meet?.url,
      String(started.body?.meeting?.googleMeetUrl));

    /* The mentor is told, and answers. */
    const inbox = await mentorC.go('/api/instant/inbox');
    const req0 = inbox.body?.requests?.[0];
    const founderUrl = req0?.meet?.url;
    check('the mentor sees the request', Boolean(req0), JSON.stringify(inbox.body).slice(0, 120));
    check('and the request already carries the room',
      req0?.meet?.state === 'ready' && /^https:\/\/meet\.google\.com\/[a-z0-9-]+$/i.test(founderUrl ?? ''),
      JSON.stringify(req0?.meet));
    check('▶ and it is THE MENTOR\'S room, not one this product made',
      founderUrl === MENTOR_ROOM, String(founderUrl));

    const beforeAccept = spacesCreated;
    const acc = await mentorC.go(`/api/instant/${req0.id}/confirm`, { method: 'POST' });
    check('the mentor confirms', acc.status === 200 && acc.body?.meetingId === null, `status ${acc.status}`);
    check('CONFIRMING CREATES NO ROOM', spacesCreated === beforeAccept,
      `created ${spacesCreated - beforeAccept} on confirm`);

    const beforeStart = spacesCreated;
    const go = await mentorC.go(`/api/instant/${req0.id}/start`, { method: 'POST' });
    check('the mentor starts the meeting', go.status === 200 && Boolean(go.body?.meetingId), `status ${go.status}`);
    check('STARTING CREATES NO GOOGLE SPACE', spacesCreated === beforeStart,
      `created ${spacesCreated - beforeStart} on start`);

    const meetingId = go.body?.meetingId;

    /* Both sides join, independently, as two browsers would. */
    const beforeJoins = spacesCreated;
    const fJoin = await founder.go(`/api/meetings/${meetingId}/join`, { method: 'POST' });
    const mJoin = await mentorC.go(`/api/meetings/${meetingId}/join`, { method: 'POST' });

    check('the founder can join', fJoin.status === 200, `status ${fJoin.status}`);
    check('the mentor can join', mJoin.status === 200, `status ${mJoin.status}`);
    check('JOINING CREATES NO ROOM, for either of them', spacesCreated === beforeJoins,
      `created ${spacesCreated - beforeJoins} on join`);

    const a = fJoin.body?.meeting?.googleMeetUrl;
    const b = mJoin.body?.meeting?.googleMeetUrl;
    check('▶ FOUNDER AND MENTOR GET THE SAME GOOGLE MEET URL', Boolean(a) && a === b, `${a} vs ${b}`);
    check('▶ and it is the one created when the founder asked', a === founderUrl, `${a} vs ${founderUrl}`);

    /* The provenance field. Empty means "not a room this product created",
       which is now the only correct value it can ever hold. */
    const rec = await founder.go(`/api/meetings/${meetingId}`);
    check('▶ no space id on the record — we did not create it',
      !rec.body?.meeting?.googleMeetSpaceId,
      String(rec.body?.meeting?.googleMeetSpaceId));

    globalThis.__meetingId = meetingId;
    globalThis.__url = a;
  }

  /* ═════════════════════════════════ DUPLICATES ══ */
  section('DUPLICATES — every route by which a second room could appear');
  {
    const url = globalThis.__url;

    /* Case 1: the founder double-clicks — but AFTER the mentor accepted, which
       is the case that actually bit. A pending request dedupes on the request
       store; once it is accepted there is no pending request left to match, so
       the only thing standing between this click and a second Google space is
       the check for a meeting these two are already in. */
    const before1 = spacesCreated;
    const twice = await Promise.all([
      founder.go('/api/meetings/instant', { method: 'POST', body: { mentorId: mentor.id, goal: 'again' } }),
      founder.go('/api/meetings/instant', { method: 'POST', body: { mentorId: mentor.id, goal: 'again' } }),
    ]);
    check('▶ asking again mid-session creates NO second room', spacesCreated === before1,
      `created ${spacesCreated - before1}`);
    check('and both answers are the room they are already in',
      twice[0].body?.meeting?.googleMeetUrl === url && twice[1].body?.meeting?.googleMeetUrl === url,
      `${twice[0].body?.meeting?.googleMeetUrl} vs ${twice[1].body?.meeting?.googleMeetUrl}`);
    check('and neither was charged for a second session',
      twice.every((t) => t.status === 200 && t.body?.replayed === true),
      twice.map((t) => t.status).join(','));

    /* Case 5: ten at once. */
    const before5 = spacesCreated;
    const storm = await Promise.all(Array.from({ length: 10 }, () =>
      founder.go('/api/meetings/instant', { method: 'POST', body: { mentorId: mentor.id, goal: 'storm' } })));
    check('▶ ten simultaneous requests create no room', spacesCreated === before5,
      `created ${spacesCreated - before5}`);
    const urls = new Set(storm.map((x) => x.body?.meeting?.googleMeetUrl));
    check('and all ten return exactly one distinct url', urls.size === 1,
      `${urls.size} distinct: ${[...urls].join(', ')}`);

    /* Case 2 and 3: refreshing, and joining repeatedly. */
    const before23 = spacesCreated;
    const active = await founder.go('/api/meetings/my-active');
    check('a refresh finds the existing meeting rather than starting one',
      active.body?.meetings?.some((m) => m.joinUrl === url),
      JSON.stringify(active.body?.meetings?.map((m) => m.joinUrl)));
    for (let i = 0; i < 3; i += 1) await mentorC.go(`/api/meetings/${globalThis.__meetingId}/join`, { method: 'POST' });
    check('the mentor joining four times creates no room', spacesCreated === before23,
      `created ${spacesCreated - before23}`);

    /* The other side of the same coin: the dedupe must not be so broad that a
       DIFFERENT founder is refused a room because this mentor is busy with
       somebody else. One room per pair, not one room per mentor. */
    const other = new Client('otherFounder');
    await other.go('/api/auth/founder/register', {
      method: 'POST',
      body: { name: 'Other Founder', email: 'other.founder@meet.test', password: 'founder-password-9', company: 'Other' },
    });
    const beforeOther = spacesCreated;
    const otherStart = await other.go('/api/meetings/instant', {
      method: 'POST', body: { mentorId: mentor.id, goal: 'a different founder entirely' },
    });
    check('a DIFFERENT founder with the same mentor gets their own request',
      otherStart.status === 201, `status ${otherStart.status}`);
    check('and still no Google space is created', spacesCreated === beforeOther,
      `created ${spacesCreated - beforeOther}`);
    /* One room per MENTOR now, not one per pair — because the room is the
       mentor's own and they only have the one. That is the honest
       consequence of the mentor being the host: they are a person with a
       Meet link, not a pool of rooms. Two founders cannot be in it at the
       same time, and the availability window is what stops that. */
    check('and it is the same room, because the mentor only has one',
      await mentorRoomOf(otherStart.body?.request?.id) === MENTOR_ROOM,
      `${await mentorRoomOf(otherStart.body?.request?.id)}`);
    globalThis.__otherUrl = await mentorRoomOf(otherStart.body?.request?.id);
  }

  /* ═════════════════════════════════ AUTHORIZATION ══ */
  section('AUTHORIZATION — a guessed meeting id is not a way in');
  {
    const id = globalThis.__meetingId;
    const nosy = await stranger.go(`/api/meetings/${id}/join`, { method: 'POST' });
    check('another founder cannot join', nosy.status === 403, `status ${nosy.status}`);
    check('and is not shown the url', !JSON.stringify(nosy.body).includes('meet.google.com'),
      JSON.stringify(nosy.body).slice(0, 120));

    const otherMentor = new Client('other');
    await otherMentor.go('/api/auth/mentor/register', {
      method: 'POST', body: { name: 'Other Mentor', email: 'other@meet.test', password: 'mentor-password-2' },
    });
    check('another mentor cannot join', (await otherMentor.go(`/api/meetings/${id}/join`, { method: 'POST' })).status === 403);
    check('a signed-out stranger cannot join',
      (await new Client('anon').go(`/api/meetings/${id}/join`, { method: 'POST' })).status === 403);
    check('an unknown meeting id is a 404, not a new room',
      (await founder.go('/api/meetings/mt-does-not-exist/join', { method: 'POST' })).status === 404);
    check('no room was created by any of that', spacesCreated === 0, `spaces=${spacesCreated}`);
  }

  /* ═════════════════════════════════ LIFECYCLE ══ */
  section('LIFECYCLE — ending, and what joining an ended meeting does');
  {
    const id = globalThis.__meetingId;
    const nosyEnd = await stranger.go(`/api/meetings/${id}/end`, { method: 'POST' });
    check('a stranger cannot end somebody else\'s meeting', nosyEnd.status === 403, `status ${nosyEnd.status}`);

    const ended = await mentorC.go(`/api/meetings/${id}/end`, { method: 'POST' });
    check('the mentor can end it', ended.status === 200, `status ${ended.status}`);
    check('status is ended', ended.body?.meeting?.status === 'done', String(ended.body?.meeting?.status));
    check('and the end time is recorded', Number(ended.body?.meeting?.endedAt) > 0);

    const beforeRejoin = spacesCreated;
    const rejoin = await founder.go(`/api/meetings/${id}/join`, { method: 'POST' });
    check('joining an ended meeting is refused', rejoin.status === 409, `status ${rejoin.status}`);
    check('with a reason a person can read', /ended/i.test(rejoin.body?.detail ?? ''), rejoin.body?.detail);
    check('▶ and does NOT quietly start a new meeting', spacesCreated === beforeRejoin,
      `created ${spacesCreated - beforeRejoin}`);

    check('ending twice is not an error', (await mentorC.go(`/api/meetings/${id}/end`, { method: 'POST' })).status === 200);

    /* ▶ THE LINK DIES WITH THE MEETING.
       Not just the button — the string. A founder who kept the JSON from an
       hour ago must not be able to walk back into a room that by now may be
       the mentor's next session. */
    const rec = await founder.go(`/api/meetings/${id}`);
    check('▶ the join url is withheld after the meeting ends', !rec.body?.meeting?.joinUrl,
      String(rec.body?.meeting?.joinUrl));
    check('▶ the mentor link is withheld too', !rec.body?.meeting?.meetLink,
      String(rec.body?.meeting?.meetLink));
    check('▶ and the google url', !rec.body?.meeting?.googleMeetUrl,
      String(rec.body?.meeting?.googleMeetUrl));
    check('no meet.google.com appears anywhere in the response',
      !JSON.stringify(rec.body).includes('meet.google.com'),
      JSON.stringify(rec.body).slice(0, 140));

    /* But the workspace is the point of keeping the record at all. */
    check('the chat survives', Array.isArray(rec.body?.meeting?.chat));
    check('the files survive', Array.isArray(rec.body?.meeting?.files));
    check('the notes survive', typeof rec.body?.meeting?.notes === 'string');

    const activeList = await founder.go('/api/meetings/my-active');
    check('an ended meeting is no longer live',
      !(activeList.body?.meetings ?? []).some((m) => m.id === id));
  }

  /* ═════════════════════════════════ GOOGLE IS IRRELEVANT ══ */
  section('GOOGLE DOWN — a session that never needed it does not notice');
  {
    /* This used to be the refund case: Google fails mid-request, the founder
       has already paid, everything unwinds. There is nothing to unwind now,
       because nothing was waiting on Google in the first place. Turning the
       fake Google off should change nothing at all — which is the strongest
       form of "we do not depend on it" available. */
    const f2 = new Client('founder2');
    await f2.go('/api/auth/founder/register', {
      method: 'POST', body: { name: 'Second Founder', email: 'f2@meet.test', password: 'founder-password-3', company: 'Two' },
    });
    googleMode = 'down';
    const before = spacesCreated + calendarEventsCreated;
    const made = await f2.go('/api/meetings/instant', { method: 'POST', body: { mentorId: mentor.id, goal: 'while google is down' } });
    check('▶ a session still starts with Google completely unavailable',
      made.status === 201, `status ${made.status}`);
    check('and it is the mentor\'s room, as always',
      await mentorRoomOf(made.body?.request?.id) === MENTOR_ROOM,
      String(await mentorRoomOf(made.body?.request?.id)));
    check('nothing was created while it was down',
      spacesCreated + calendarEventsCreated === before,
      `created ${spacesCreated + calendarEventsCreated - before}`);
    check('no secret leaks into the response',
      !JSON.stringify(made.body).match(/fake-client-secret|fake-refresh|Bearer/),
      JSON.stringify(made.body).slice(0, 120));
    googleMode = 'ok';
  }

  /* ═════════════════════════════════ CONSUMER ACCOUNTS ══ */
  section('CONSUMER ACCOUNTS — the case the Calendar fallback existed for');
  {
    /* A personal Gmail cannot use the Meet REST API, and the product used to
       fall back to creating a calendar event to get a room. That whole
       branch is gone: the mentor's own link works on any account, personal
       or Workspace, so there is no account shape left that needs special
       handling. */
    googleMode = 'meet-forbidden';
    const f3 = new Client('founder3');
    await f3.go('/api/auth/founder/register', {
      method: 'POST', body: { name: 'Third Founder', email: 'f3@meet.test', password: 'founder-password-4', company: 'Three' },
    });
    const beforeCal = calendarEventsCreated;
    const made = await f3.go('/api/meetings/instant', { method: 'POST', body: { mentorId: mentor.id, goal: 'gmail' } });
    check('a session starts on an account the Meet API would refuse',
      made.status === 201, `status ${made.status}`);
    check('▶ and no calendar event is created to work around it',
      calendarEventsCreated === beforeCal, `created ${calendarEventsCreated - beforeCal}`);
    check('because it is still just the mentor\'s room',
      await mentorRoomOf(made.body?.request?.id) === MENTOR_ROOM,
      String(await mentorRoomOf(made.body?.request?.id)));
    googleMode = 'ok';
  }

  /* ═════════════════════════════════ SECRETS ══ */
  section('SECRETS — what a browser can and cannot read');
  {
    const admin = new Client('admin');
    await admin.go('/api/auth/admin/login', { method: 'POST', body: { user: 'admin', password: 'meet-suite-admin-pw' } });
    const st = await admin.go('/api/google/status');
    check('an administrator can read the connection status', st.status === 200, `status ${st.status}`);
    check('it says which account is connected', st.body?.account === 'ops@valwithproof.test', String(st.body?.account));
    check('▶ the refresh token is NOT in it', !JSON.stringify(st.body).includes('fake-refresh'),
      JSON.stringify(st.body).slice(0, 160));
    check('▶ the client secret is NOT in it', !JSON.stringify(st.body).includes('fake-client-secret'));

    const asFounder = await founder.go('/api/google/status');
    check('a founder learns only whether it is ready',
      asFounder.status === 200 && Object.keys(asFounder.body).join() === 'ready',
      JSON.stringify(asFounder.body));

    check('a founder cannot start the connect flow',
      (await founder.go('/api/google/connect')).status === 403);
    check('a founder cannot disconnect Google',
      (await founder.go('/api/google/disconnect', { method: 'POST' })).status === 403);
    check('a signed-out visitor cannot read the status',
      (await new Client('anon').go('/api/google/status')).status === 401);

    check('no secret was ever written to the log',
      !serverLog.join('').includes('fake-client-secret') && !serverLog.join('').includes('fake-refresh'));
  }

  /* ═════════════════════════════════ NO LOCAL IDS ══ */
  section('NO INVENTED ROOMS — the count that settles it');
  {
    const all = await admin_all();
    const notMentors = all.filter((m) => m.googleMeetUrl && m.googleMeetUrl !== MENTOR_ROOM);
    check('▶ every room on file is the mentor\'s own link', notMentors.length === 0,
      JSON.stringify(notMentors.map((m) => [m.id, m.googleMeetUrl])));
    check('▶ no meeting claims a space this product created',
      all.every((m) => !m.googleMeetSpaceId),
      JSON.stringify(all.filter((m) => m.googleMeetSpaceId).map((m) => m.id)));

    /* THE number. Across a whole run — instant sessions, double clicks, a
       ten-way race, repeated joins, a second founder, Google down, Google
       refusing the account — this product created exactly nothing. */
    check('▶ ZERO rooms created, across the entire run',
      spacesCreated === 0 && calendarEventsCreated === 0,
      `meet=${spacesCreated} calendar=${calendarEventsCreated}, expected 0 and 0`);
    check('and Google was never even asked for a token', tokenCalls === 0, `${tokenCalls} calls`);
  }

  /* The room a request reserved, as the MENTOR sees it — the founder is not
     shown it until the meeting starts. */
  async function mentorRoomOf(requestId) {
    const inbox = await mentorC.go('/api/instant/inbox');
    return (inbox.body?.requests ?? []).find((r) => r.id === requestId)?.meet?.url;
  }

  async function admin_all() {
    const admin = new Client('admin2');
    await admin.go('/api/auth/admin/login', { method: 'POST', body: { user: 'admin', password: 'meet-suite-admin-pw' } });
    return (await admin.go('/api/meetings')).body?.meetings ?? [];
  }
} catch (err) {
  check('test run completed', false, err.stack ?? String(err));
} finally {
  const pass = results.filter(([p]) => p).length;
  console.log(`\n${'─'.repeat(62)}`);
  for (const [p, name, extra] of results) {
    console.log(`  ${p ? '\x1b[32m✓\x1b[0m' : '\x1b[31m✗\x1b[0m'} ${name}${extra && !p ? `\n      \x1b[2m${extra}\x1b[0m` : extra ? `  \x1b[2m${extra}\x1b[0m` : ''}`);
  }
  console.log('─'.repeat(62));
  const all = results.length;
  if (pass === all) {
    console.log(`\x1b[32m  ${pass} checks passed.\x1b[0m  `
      + `The room is the mentor's, every time — and this product`);
    console.log('  created none of its own, with Google configured and up.\n');
  } else {
    console.log(`\x1b[31m  ${all - pass} of ${all} checks FAILED.\x1b[0m\n`);
    console.log(serverLog.join('').split('\n').slice(-25).join('\n'));
  }
  cleanup();
  process.exit(pass === all ? 0 : 1);
}

/* ─────────────────────────────────────────────────────────────────────────
   The instant-meeting handshake, over the wire, in both directions.

   scripts/test-instant.js checks the store's rules in isolation, and passed
   33/33 while the feature was, in practice, dead: no mentor could be rung
   because nobody had flipped an availability switch, and a mentor could not
   ring back a founder they had just met because an instant meeting left no
   record either of the two contact sources knew about. Neither of those is a
   rule about a row, so neither was reachable from a unit test.

   This is the other half. It boots nothing and mocks nothing: it registers a
   real mentor and a real founder against a running gateway, opens both live
   streams, and drives the whole handshake through the same HTTP the two
   consoles use — including the three things that decide whether the feature
   exists at all.

     PRESENCE   a beat puts a mentor on the instant board and closing the
                console takes them off it, so "available" means somebody is
                actually at the other end of the request.
     THE ROOM   no meet link, no board — checked before a founder commits
                rather than after they have paid.

   Then the handshake end to end, in its three steps: the founder REQUESTS,
   on a fixed two-minute ring; the mentor CONFIRMS inside it and their confirm
   carries WHEN — 2, 5 or 10 minutes; the mentor STARTS the meeting inside the
   window they named — and only then can the founder get into the room. Plus
   the ways out: decline, the founder cancelling after a confirm, the mentor
   withdrawing after one.

   Mentors no longer ring founders: /api/instant/invite answers 410.

   Run:  node scripts/test-instant-e2e.js     (with the gateway up on :8080)
   ───────────────────────────────────────────────────────────────────────── */

const BASE = process.env.BASE || 'http://127.0.0.1:8080';
let pass = 0, fail = 0;
const ok = (t, c, d = '') => { c ? (pass++, console.log(`  OK   ${t}`)) : (fail++, console.log(`  FAIL ${t}   ${d}`)); };
const head = (t) => console.log(`\n== ${t} ==`);

const jars = new Map();
async function call(who, method, path, body) {
  const jar = jars.get(who) ?? '';
  const res = await fetch(BASE + path, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(jar ? { cookie: jar } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'manual',
  });
  for (const c of res.headers.getSetCookie?.() ?? []) {
    const bit = c.split(';')[0];
    if (bit.startsWith('vwp_sess=')) jars.set(who, bit);
  }
  const text = await res.text();
  let data = null; if (text) { try { data = JSON.parse(text); } catch { data = text; } }
  return { status: res.status, data };
}

/* Instant meetings are for PAID founders only (Sept 2026). Before an instant
   request the founder buys the session the way the payment sheet does in
   simulated mode: agree to the terms, open the order, confirm it. A request
   that goes through spends that ticket, so the next one buys another. */
const _ticket = new Map();
async function ring(who, body) {
  if (!_ticket.get(who)) {
    const doc = await call(who, 'GET', '/api/terms?role=founder');
    if (doc.data?.terms?.version) await call(who, 'POST', '/api/terms/accept', { version: doc.data.terms.version });
    const b = await call(who, 'POST', '/api/expert/book', {
      mentorId: body.mentorId, source: 'experts', topic: 'Instant', idempotencyKey: `t-${Math.random().toString(36).slice(2)}`,
    });
    const orderId = b.data?.payment?.orderId;
    if (orderId) await call(who, 'POST', '/api/payments/confirm', { orderId });
    _ticket.set(who, true);
  }
  const r = await call(who, 'POST', '/api/instant/request', body);
  if (r.status === 201 && !r.data?.replayed) _ticket.set(who, false);
  return r;
}

function tap(who) {
  const seen = [];
  const ctrl = new AbortController();
  const ready = (async () => {
    const res = await fetch(`${BASE}/api/live`, {
      headers: { cookie: jars.get(who) ?? '', accept: 'text/event-stream' },
      signal: ctrl.signal,
    });
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    (async () => {
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf('\n\n')) >= 0) {
            const frame = buf.slice(0, i); buf = buf.slice(i + 2);
            const ev = /^event:\s*(.+)$/m.exec(frame)?.[1]?.trim();
            const raw = /^data:\s*(.+)$/m.exec(frame)?.[1];
            if (!ev) continue;
            let d = null; try { d = JSON.parse(raw ?? 'null'); } catch { d = raw; }
            seen.push({ ev, d, at: Date.now() });
          }
        }
      } catch {}
    })();
  })();
  return {
    ready, seen,
    close: () => ctrl.abort(),
    async wait(evName, match, ms = 6000) {
      const deadline = Date.now() + ms;
      for (;;) {
        const hit = seen.find((x) => x.ev === evName && (!match || match(x.d)));
        if (hit) return hit.d;
        if (Date.now() > deadline) return null;
        await new Promise((r) => setTimeout(r, 60));
      }
    },
  };
}

const stamp = Math.random().toString(36).slice(2, 9);
const dayAt = (n) => { const d = new Date(); d.setUTCHours(0,0,0,0); d.setUTCDate(d.getUTCDate()+n); return d.toISOString().slice(0,10); };

head('SETUP');
const reg = await call('m', 'POST', '/api/auth/mentor/register', {
  name: 'Probe Mentor', email: `pm.${stamp}@example.com`, password: 'mentor-pass-1',
  occupation: 'ex-VP', company: 'Co', band: '10-14 yrs',
  expertise: ['Ops'], domains: ['SaaS'], priceMode: 'paid', sessionPriceInr: 500, sessionMins: 30,
});
const mentorId = reg.data?.mentor?.id;
ok('mentor applied', reg.status === 201, `status ${reg.status} ${JSON.stringify(reg.data).slice(0,200)}`);

const adminLogin = await call('a', 'POST', '/api/auth/admin/login', {
  user: process.env.VWP_ADMIN_USER || '000001',
  password: process.env.VWP_ADMIN_PASS || '15081947',
});
ok('admin signed in', adminLogin.status === 200, `status ${adminLogin.status}`);

const act = await call('a', 'PATCH', `/api/mentors/${mentorId}`, {
  status: 'active', idVerified: true, linkedinVerified: true, companyVerified: true,
  priceMode: 'paid', sessionPriceInr: 500, avail: { [dayAt(1)]: [7, 9] },
});
ok('mentor activated', act.status === 200, `status ${act.status}`);

const fr = await call('f', 'POST', '/api/auth/founder/register', {
  name: 'Probe Founder', email: `pf.${stamp}@example.com`, password: 'founder-pass-1',
});
ok('founder registered', fr.status === 201 || fr.status === 200, `status ${fr.status} ${JSON.stringify(fr.data).slice(0,200)}`);
const doc = await call('f', 'GET', '/api/terms?role=founder');
await call('f', 'POST', '/api/terms/accept', { version: doc.data?.terms?.version });

const mLogin = await call('m', 'POST', '/api/auth/mentor/login', { email: `pm.${stamp}@example.com`, password: 'mentor-pass-1' });

await call('m', 'POST', '/api/security/nda/sign', {});   // the Mentor Confidentiality Agreement
ok('mentor signed in', mLogin.status === 200, `status ${mLogin.status}`);
const mDoc = await call('m', 'GET', '/api/terms?role=mentor');
if (mDoc.data?.terms?.version) await call('m', 'POST', '/api/terms/accept', { version: mDoc.data.terms.version });

head('PRECONDITIONS');
const before = await ring('f', { mentorId, goal: 'pricing', sessionMins: 30 });
ok('not-available refuses with 409 not_available', before.status === 409 && before.data?.error === 'not_available',
  `status ${before.status} ${JSON.stringify(before.data).slice(0,200)}`);

head('PRESENCE');
const beat1 = await call('m', 'POST', '/api/mentor/presence', {});
ok('a beat from a mentor with no room does not put them on the board',
  beat1.status === 200 && beat1.data?.live === false && beat1.data?.blocker === 'no_link',
  `status ${beat1.status} ${JSON.stringify(beat1.data)}`);

const stillNo = await ring('f', { mentorId, goal: 'pricing', sessionMins: 30 });
ok('so a founder still cannot ring them', stillNo.status === 409,
  `status ${stillNo.status} ${JSON.stringify(stillNo.data).slice(0,200)}`);

const withLink = await call('m', 'PATCH', `/api/mentors/${mentorId}`, { meetLink: 'https://meet.google.com/abc-defg-hij' });
ok('mentor can set their meet link', withLink.status === 200, `status ${withLink.status}`);

const beat2 = await call('m', 'POST', '/api/mentor/presence', {});
ok('with a room, one beat puts them on the board',
  beat2.status === 200 && beat2.data?.live === true && beat2.data?.blocker === null
  && beat2.data?.availableUntil > Date.now(),
  JSON.stringify(beat2.data));
ok('and the console is told how often to beat',
  Number.isFinite(beat2.data?.beatMs) && beat2.data.beatMs > 0, String(beat2.data?.beatMs));

/* The on/off switch left the console with the "Founders can ring you now"
   card. A flag nobody can see must not keep a mentor off the board. */
await call('m', 'PATCH', `/api/mentors/${mentorId}`, { instantOff: true });
const beatOff = await call('m', 'POST', '/api/mentor/presence', {});
ok('the old instantOff flag no longer takes a mentor off the board',
  beatOff.data?.live === true && beatOff.data?.blocker === null, JSON.stringify(beatOff.data));
await call('m', 'PATCH', `/api/mentors/${mentorId}`, { instantOff: false });

/* A leaving beat inside the grace window after a live one is ignored as a
   reordering (PRESENCE_LEAVE_GRACE_MS) — so wait it out, as a real close
   would. */
await new Promise((r) => setTimeout(r, 4300));
const bye = await call('m', 'POST', '/api/mentor/presence', { leaving: true });
ok('closing the console takes them off the board immediately',
  bye.data?.live === false && bye.data?.availableUntil === 0, JSON.stringify(bye.data));
const afterBye = await ring('f', { mentorId, goal: 'x', sessionMins: 30 });
ok('and a founder can no longer ring a console that is not open', afterBye.status === 409,
  `status ${afterBye.status} ${JSON.stringify(afterBye.data).slice(0,160)}`);

/* Back on for the rest of the run. */
await call('m', 'POST', '/api/mentor/presence', {});

head('FOUNDER -> MENTOR: request');
const mTap = tap('m'); await mTap.ready; await new Promise(r => setTimeout(r, 400));
const fTap = tap('f'); await fTap.ready; await new Promise(r => setTimeout(r, 400));

/* A window sent by an older founder app is ignored rather than refused — it
   was a choice that is no longer theirs to make, and a tab left open since
   last week should still be able to ring somebody. */
const asked = await ring('f', { mentorId, goal: 'Pricing, quickly', sessionMins: 30, confirmMins: 7 });
ok('the request is accepted by the gateway', asked.status === 201, `status ${asked.status} ${JSON.stringify(asked.data).slice(0,300)}`);
const reqId = asked.data?.request?.id;
const reserved = asked.data?.request?.meetingId;
ok('every request rings for the same two minutes, whatever the founder sends',
  asked.data.request.expiresAt - asked.data.request.createdAt === 2 * 60000,
  String(asked.data?.request?.expiresAt - asked.data?.request?.createdAt));
ok('and carries no start window — that is the mentor\'s to name',
  asked.data?.request?.startMins == null, String(asked.data?.request?.startMins));
ok('a room is reserved for the request', asked.data?.request?.meet?.state === 'ready',
  JSON.stringify(asked.data?.request?.meet ?? null));
ok('but the founder is NOT handed the room link before the mentor starts',
  !asked.data?.request?.meet?.url && !asked.data?.meeting?.googleMeetUrl
  && asked.data?.meeting?.phase === 'waiting',
  JSON.stringify({ url: asked.data?.request?.meet?.url, m: asked.data?.meeting }));

const rang = await mTap.wait('instant-request', (d) => d?.id === reqId, 6000);
ok('the mentor console is rung over the live stream', Boolean(rang), `events: ${mTap.seen.map(x=>x.ev).join(',') || 'none'}`);
ok('and what they are rung with has no window on it yet',
  rang?.startMins == null && rang?.expiresAt - rang?.createdAt === 2 * 60000,
  JSON.stringify({ s: rang?.startMins }));

const inbox = await call('m', 'GET', '/api/instant/inbox');
ok('and it is in the mentor inbox', inbox.data?.requests?.some((r) => r.id === reqId), JSON.stringify(inbox.data).slice(0,200));

const mine = await call('f', 'GET', '/api/instant/mine');
ok('and in the founder outgoing, without the link',
  mine.data?.requests?.some((r) => r.id === reqId && !r.meet?.url), JSON.stringify(mine.data).slice(0,200));

const bell = await call('m', 'GET', '/api/notifications');
ok('the mentor bell has a notification about it, naming the two minutes to answer',
  (bell.data?.items ?? bell.data?.notifications ?? []).some((n) => n?.meta?.requestId === reqId && /2 min/.test(n.title)),
  JSON.stringify(bell.data).slice(0,300));

const earlyStart = await call('m', 'POST', `/api/instant/${reqId}/start`);
ok('the mentor cannot start before confirming', earlyStart.status === 409 && earlyStart.data?.error === 'not_confirmed',
  `status ${earlyStart.status} ${JSON.stringify(earlyStart.data).slice(0,160)}`);

head('FOUNDER -> MENTOR: confirm, and when');
const badWindow = await call('m', 'POST', `/api/instant/${reqId}/confirm`, { startMins: 7 });
ok('a start window other than 2, 5 or 10 minutes is refused',
  badWindow.status === 400 && badWindow.data?.error === 'bad_start_window'
  && JSON.stringify(badWindow.data?.allowed) === '[2,5,10]',
  `status ${badWindow.status} ${JSON.stringify(badWindow.data).slice(0,200)}`);
const stillPending = await call('m', 'GET', '/api/instant/inbox');
ok('and refusing it leaves the request unanswered, not half-confirmed',
  stillPending.data?.requests?.some((r) => r.id === reqId && r.status === 'pending'),
  JSON.stringify(stillPending.data).slice(0,200));

const confirmed = await call('m', 'POST', `/api/instant/${reqId}/confirm`, { startMins: 10 });
ok('the mentor can confirm', confirmed.status === 200 && confirmed.data?.request?.status === 'accepted'
  && confirmed.data?.phase === 'confirmed',
  `status ${confirmed.status} ${JSON.stringify(confirmed.data).slice(0,240)}`);
ok('confirming hands back no meeting yet — Start comes next', confirmed.data?.meetingId === null,
  String(confirmed.data?.meetingId));
ok('the window they named is on the row',
  confirmed.data?.request?.startMins === 10, String(confirmed.data?.request?.startMins));
ok('and the start deadline is that long, counted from the confirm',
  confirmed.data?.startBy - confirmed.data?.request?.confirmedAt === 10 * 60000, String(confirmed.data?.startBy));

const toldConfirmed = await fTap.wait('instant-update', (d) => d?.id === reqId && d?.status === 'accepted', 6000);
ok('the founder is told it is confirmed', Boolean(toldConfirmed) && !toldConfirmed.startedAt,
  `events: ${fTap.seen.map(x=>x.ev).join(',') || 'none'}`);
ok('and that event carries the time the mentor named — it is what their card counts down',
  toldConfirmed?.startMins === 10 && Number(toldConfirmed?.startBy) > Date.now(),
  JSON.stringify({ m: toldConfirmed?.startMins, by: toldConfirmed?.startBy }));
ok('still without the room link', toldConfirmed && !toldConfirmed.meet?.url, JSON.stringify(toldConfirmed?.meet ?? null));

const fBell = await call('f', 'GET', '/api/notifications');
ok('the founder bell says confirmed, and says when',
  (fBell.data?.items ?? []).some((n) => n?.meta?.requestId === reqId
    && /confirmed/i.test(n.title) && /10 min/.test(n.title) && !n.href),
  JSON.stringify((fBell.data?.items ?? []).map((n) => n.title)).slice(0,300));

const stillInbox = await call('m', 'GET', '/api/instant/inbox');
ok('the confirmed request stays in the mentor inbox until started',
  stillInbox.data?.requests?.some((r) => r.id === reqId && r.status === 'accepted'), JSON.stringify(stillInbox.data).slice(0,200));

const peek = await call('f', 'GET', `/api/meetings/${reserved}`);
ok('the founder cannot open the room before it starts', peek.status === 404 || peek.status === 403,
  `status ${peek.status}`);
const sneak = await call('f', 'POST', '/api/meetings', { id: reserved, mentorId, topic: 'Instant meeting', status: 'live' });
ok('nor create it themselves with the reserved id', sneak.status === 409 && sneak.data?.error === 'not_started',
  `status ${sneak.status} ${JSON.stringify(sneak.data).slice(0,160)}`);

const pressAgain = await ring('f', { mentorId, goal: 'again', sessionMins: 30 });
ok('asking again while confirmed replays the same request',
  pressAgain.status === 200 && pressAgain.data?.replayed === true && pressAgain.data?.request?.id === reqId,
  `status ${pressAgain.status} ${JSON.stringify(pressAgain.data).slice(0,160)}`);

const fStart = await call('f', 'POST', `/api/instant/${reqId}/start`);
ok('the founder cannot start the meeting', fStart.status === 403, `status ${fStart.status}`);

head('FOUNDER -> MENTOR: start and join');
const startedRes = await call('m', 'POST', `/api/instant/${reqId}/start`);
ok('the mentor can start it', startedRes.status === 200 && Boolean(startedRes.data?.request?.startedAt),
  `status ${startedRes.status} ${JSON.stringify(startedRes.data).slice(0,240)}`);
const meetingId = startedRes.data?.meetingId;
ok('starting hands back the meeting id', meetingId === reserved, String(meetingId));

const toldStarted = await fTap.wait('instant-update', (d) => d?.id === reqId && d?.startedAt, 6000);
ok('the founder is told it has started', Boolean(toldStarted), `events: ${fTap.seen.map(x=>x.ev).join(',') || 'none'}`);
ok('and that event carries the meeting id and the room', toldStarted?.meetingId === reserved && Boolean(toldStarted?.meet?.url),
  JSON.stringify(toldStarted ?? null).slice(0,300));

const fBell2 = await call('f', 'GET', '/api/notifications');
const startedNote = (fBell2.data?.items ?? []).find((n) => n?.meta?.requestId === reqId);
ok('the founder bell rings with a Join link',
  startedNote?.kind === 'instant-started' && startedNote?.ring === true && String(startedNote?.href).includes(reserved),
  JSON.stringify(startedNote ?? null).slice(0,300));

const room = await call('f', 'GET', `/api/meetings/${meetingId}`);
ok('the founder can now open the room', room.status === 200, `status ${room.status} ${JSON.stringify(room.data).slice(0,300)}`);
ok('and the room carries the mentor own link',
  String(room.data?.meeting?.googleMeetUrl ?? room.data?.googleMeetUrl ?? '').includes('meet.google.com'),
  JSON.stringify(room.data).slice(0,300));

const startTwice = await call('m', 'POST', `/api/instant/${reqId}/start`);
ok('starting twice lands in the same room', startTwice.status === 200 && startTwice.data?.meetingId === reserved
  && startTwice.data?.replayed === true, `status ${startTwice.status}`);

const afterStart = await call('m', 'GET', '/api/instant/inbox');
ok('a started request leaves the mentor inbox', !afterStart.data?.requests?.some((r) => r.id === reqId));

const closed = await call('m', 'PATCH', `/api/meetings/${meetingId}`, { status: 'done' });
ok('the meeting can be closed', closed.status === 200, `status ${closed.status} ${JSON.stringify(closed.data).slice(0,200)}`);

head('THE WAYS OUT');
const d1 = await ring('f', { mentorId, goal: 'decline me', sessionMins: 30 });
const dec = await call('m', 'POST', `/api/instant/${d1.data?.request?.id}/decline`);
ok('the mentor can decline', dec.status === 200 && dec.data?.request?.status === 'declined', `status ${dec.status}`);
const decTold = await fTap.wait('instant-update', (d) => d?.id === d1.data?.request?.id && d?.status === 'declined', 6000);
ok('and the founder is told', Boolean(decTold));

const c1 = await ring('f', { mentorId, goal: 'cancel me', sessionMins: 30 });
const c1Id = c1.data?.request?.id;
await call('m', 'POST', `/api/instant/${c1Id}/confirm`, { startMins: 5 });
const fCancel = await call('f', 'POST', `/api/instant/${c1Id}/cancel`);
ok('the founder can cancel after a confirm, before the start',
  fCancel.status === 200 && fCancel.data?.request?.status === 'cancelled', `status ${fCancel.status} ${JSON.stringify(fCancel.data).slice(0,160)}`);
const mCancelled = await mTap.wait('instant-cancelled', (d) => d?.id === c1Id, 6000);
ok('and the mentor console is told', Boolean(mCancelled));
const startCancelled = await call('m', 'POST', `/api/instant/${c1Id}/start`);
ok('a cancelled meeting cannot be started', startCancelled.status === 409, `status ${startCancelled.status}`);

const w1 = await ring('f', { mentorId, goal: 'withdraw', sessionMins: 30 });
const w1Id = w1.data?.request?.id;
const noWithdraw = await call('m', 'POST', `/api/instant/${w1Id}/withdraw`);
ok('there is nothing to withdraw before a confirm', noWithdraw.status === 409, `status ${noWithdraw.status}`);
await call('m', 'POST', `/api/instant/${w1Id}/confirm`, { startMins: 2 });
const fWithdraw = await call('f', 'POST', `/api/instant/${w1Id}/withdraw`);
ok('a founder cannot use the mentor\'s withdraw', fWithdraw.status === 403, `status ${fWithdraw.status}`);
const mWithdraw = await call('m', 'POST', `/api/instant/${w1Id}/withdraw`);
ok('the mentor can back out of a confirmed meeting', mWithdraw.status === 200 && mWithdraw.data?.request?.endReason === 'withdrawn',
  `status ${mWithdraw.status} ${JSON.stringify(mWithdraw.data).slice(0,160)}`);
const wTold = await fTap.wait('instant-update', (d) => d?.id === w1Id && d?.status === 'cancelled', 6000);
ok('and the founder is told', wTold?.endReason === 'withdrawn', JSON.stringify(wTold ?? null).slice(0,160));

head('MENTORS NO LONGER RING FOUNDERS');
const fid = fr.data?.founder?.id ?? fr.data?.account?.id ?? fr.data?.id;
const invited = await call('m', 'POST', '/api/instant/invite', { founderId: fid, goal: 'follow up', sessionMins: 20 });
ok('the mentor invite route is gone', invited.status === 410 && invited.data?.error === 'gone',
  `status ${invited.status} ${JSON.stringify(invited.data).slice(0,200)}`);

/* The founder's own room setting is unaffected. */
const setup = await call('f', 'PATCH', '/api/founder/profile', { meetLink: 'meet.google.com/zxc-vbnm-asd' });
ok('the founder can still set up their own meeting room',
  setup.status === 200 && setup.data?.profile?.meetLink === 'https://meet.google.com/zxc-vbnm-asd',
  `status ${setup.status} ${JSON.stringify(setup.data?.profile?.meetLink)}`);

mTap.close(); fTap.close();
console.log(`\n${pass}/${pass + fail} checks passed\n`);
process.exit(fail ? 1 : 0);

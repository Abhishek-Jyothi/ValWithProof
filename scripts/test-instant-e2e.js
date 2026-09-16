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
                actually at the other end of the ring.
     THE ROOM   no meet link, no board — checked before a founder commits
                rather than after they have paid.
     THE SWITCH the mentor's own yes or no, which survives both.

   Then both directions end to end: founder → mentor (paid up front, room
   attached, ring delivered over SSE, accept hands back a room both can open)
   and mentor → founder (free, addressed only to somebody they have actually
   met — which now includes an instant meeting, the case that used to 404).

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
  expertise: ['Ops'], domains: ['SaaS'], priceMode: 'free', sessionPriceInr: 0, sessionMins: 30,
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
  priceMode: 'free', sessionPriceInr: 0, avail: { [dayAt(1)]: [7, 9] },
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
const before = await call('f', 'POST', '/api/instant/request', { mentorId, goal: 'pricing', sessionMins: 30 });
ok('not-available refuses with 409 not_available', before.status === 409 && before.data?.error === 'not_available',
  `status ${before.status} ${JSON.stringify(before.data).slice(0,200)}`);

head('PRESENCE');
const beat1 = await call('m', 'POST', '/api/mentor/presence', {});
ok('a beat from a mentor with no room does not put them on the board',
  beat1.status === 200 && beat1.data?.live === false && beat1.data?.blocker === 'no_link',
  `status ${beat1.status} ${JSON.stringify(beat1.data)}`);

const stillNo = await call('f', 'POST', '/api/instant/request', { mentorId, goal: 'pricing', sessionMins: 30 });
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

const off = await call('m', 'PATCH', `/api/mentors/${mentorId}`, { instantOff: true });
ok('a mentor can switch instant meetings off', off.status === 200 && off.data?.mentor?.instantOff === true,
  JSON.stringify(off.data?.mentor?.instantOff));
const beatOff = await call('m', 'POST', '/api/mentor/presence', {});
ok('and a beat then takes them off the board',
  beatOff.data?.live === false && beatOff.data?.blocker === 'off' && beatOff.data?.availableUntil === 0,
  JSON.stringify(beatOff.data));
const refusedOff = await call('f', 'POST', '/api/instant/request', { mentorId, goal: 'x', sessionMins: 30 });
ok('a founder cannot ring a mentor who switched it off', refusedOff.status === 409,
  `status ${refusedOff.status}`);

await call('m', 'PATCH', `/api/mentors/${mentorId}`, { instantOff: false });
const beatOn = await call('m', 'POST', '/api/mentor/presence', {});
ok('switching it back on and beating restores them', beatOn.data?.live === true, JSON.stringify(beatOn.data));

const bye = await call('m', 'POST', '/api/mentor/presence', { leaving: true });
ok('closing the console takes them off the board immediately',
  bye.data?.live === false && bye.data?.availableUntil === 0, JSON.stringify(bye.data));
const afterBye = await call('f', 'POST', '/api/instant/request', { mentorId, goal: 'x', sessionMins: 30 });
ok('and a founder can no longer ring a console that is not open', afterBye.status === 409,
  `status ${afterBye.status} ${JSON.stringify(afterBye.data).slice(0,160)}`);

/* Back on for the rest of the run. */
await call('m', 'POST', '/api/mentor/presence', {});

head('FOUNDER -> MENTOR');
const mTap = tap('m'); await mTap.ready; await new Promise(r => setTimeout(r, 400));
const fTap = tap('f'); await fTap.ready; await new Promise(r => setTimeout(r, 400));

const asked = await call('f', 'POST', '/api/instant/request', { mentorId, goal: 'Pricing, quickly', sessionMins: 30 });
ok('the request is accepted by the gateway', asked.status === 201, `status ${asked.status} ${JSON.stringify(asked.data).slice(0,300)}`);
const reqId = asked.data?.request?.id;
ok('a room is attached to the request', asked.data?.request?.meet?.state === 'ready' && Boolean(asked.data?.request?.meet?.url),
  JSON.stringify(asked.data?.request?.meet ?? null));

const rang = await mTap.wait('instant-request', (d) => d?.id === reqId, 6000);
ok('the mentor console is rung over the live stream', Boolean(rang), `events: ${mTap.seen.map(x=>x.ev).join(',') || 'none'}`);

const inbox = await call('m', 'GET', '/api/instant/inbox');
ok('and it is in the mentor inbox', inbox.data?.requests?.some((r) => r.id === reqId), JSON.stringify(inbox.data).slice(0,200));

const mine = await call('f', 'GET', '/api/instant/mine');
ok('and in the founder outgoing', mine.data?.requests?.some((r) => r.id === reqId), JSON.stringify(mine.data).slice(0,200));

const bell = await call('m', 'GET', '/api/notifications');
ok('the mentor bell has a notification about it',
  (bell.data?.items ?? bell.data?.notifications ?? []).some((n) => n?.meta?.requestId === reqId),
  JSON.stringify(bell.data).slice(0,300));

const accepted = await call('m', 'POST', `/api/instant/${reqId}/accept`);
ok('the mentor can accept', accepted.status === 200 && accepted.data?.request?.status === 'accepted',
  `status ${accepted.status} ${JSON.stringify(accepted.data).slice(0,240)}`);
const meetingId = accepted.data?.meetingId;
ok('accepting hands back a meeting id', Boolean(meetingId), String(meetingId));

const told = await fTap.wait('instant-update', (d) => d?.id === reqId, 6000);
ok('the founder is told over the live stream', Boolean(told), `events: ${fTap.seen.map(x=>x.ev).join(',') || 'none'}`);
ok('and the event carries the meeting id the founder must open', Boolean(told?.meetingId), JSON.stringify(told ?? null).slice(0,300));

const room = await call('f', 'GET', `/api/meetings/${meetingId}`);
ok('the founder can open the room', room.status === 200, `status ${room.status} ${JSON.stringify(room.data).slice(0,300)}`);
ok('and the room carries the mentor own link',
  String(room.data?.meeting?.googleMeetUrl ?? room.data?.googleMeetUrl ?? '').includes('meet.google.com'),
  JSON.stringify(room.data).slice(0,300));

head('MENTOR -> FOUNDER');
/* End the meeting first — while these two are in a live room, both the invite
   and the request buttons correctly answer "you are already in one". */
const closed = await call('m', 'PATCH', `/api/meetings/${meetingId}`, { status: 'done' });
ok('the meeting can be closed', closed.status === 200, `status ${closed.status} ${JSON.stringify(closed.data).slice(0,200)}`);

const contacts = await call('m', 'GET', '/api/mentor/contacts');
console.log('    contacts:', JSON.stringify(contacts.data).slice(0,400));
const founderId = (contacts.data?.contacts ?? [])[0]?.founderId ?? fr.data?.founder?.id ?? fr.data?.account?.id ?? fr.data?.id;
ok('the mentor has the founder as a contact', (contacts.data?.contacts ?? []).length > 0, `status ${contacts.status}`);

/* ── whose room, in this direction ──────────────────────────────────────
   The person who was CALLED is the host, so a mentor's invitation opens the
   FOUNDER's Google Meet room. A founder who has not done their own session
   setup therefore has no door, and the ring is refused before anybody's
   screen lights up — checked here first, because "it worked" is not evidence
   of anything if it would also have worked with nothing set. */
const noRoom = await call('m', 'POST', '/api/instant/invite', { founderId, goal: 'follow up', sessionMins: 20 });
ok('a founder with no room of their own cannot be rung',
  noRoom.status === 409 && noRoom.data?.error === 'founder_no_video',
  `status ${noRoom.status} ${JSON.stringify(noRoom.data).slice(0,200)}`);

const setup = await call('f', 'PATCH', '/api/founder/profile', { meetLink: 'meet.google.com/zxc-vbnm-asd' });
ok('the founder can set up their own meeting room',
  setup.status === 200 && setup.data?.profile?.meetLink === 'https://meet.google.com/zxc-vbnm-asd',
  `status ${setup.status} ${JSON.stringify(setup.data?.profile?.meetLink)}`);

const junk = await call('f', 'PATCH', '/api/founder/profile', { meetLink: 'https://zoom.us/j/123456' });
ok('a link that is not Google Meet is refused rather than stored',
  junk.data?.profile?.meetLink === '', JSON.stringify(junk.data?.profile?.meetLink));
await call('f', 'PATCH', '/api/founder/profile', { meetLink: 'meet.google.com/zxc-vbnm-asd' });

const listed = await call('m', 'GET', '/api/mentor/contacts');
ok('the picker now says the founder can be rung',
  (listed.data?.contacts ?? []).some((c) => c.founderId === founderId && c.canRing === true),
  JSON.stringify(listed.data?.contacts?.[0]?.canRing));

const invited = await call('m', 'POST', '/api/instant/invite', { founderId, goal: 'follow up', sessionMins: 20 });
ok('the mentor can invite that founder', invited.status === 201 || invited.status === 200,
  `status ${invited.status} ${JSON.stringify(invited.data).slice(0,300)}`);
ok('and the room is the FOUNDER\'s own, not the mentor\'s',
  (invited.data?.request?.meet?.url ?? invited.data?.meeting?.googleMeetUrl ?? '')
    === 'https://meet.google.com/zxc-vbnm-asd',
  JSON.stringify(invited.data?.request?.meet?.url ?? invited.data?.meeting?.googleMeetUrl));
const invId = invited.data?.request?.id;
const gotInvite = await fTap.wait('instant-invite', (d) => d?.id === invId, 6000);
ok('the founder is rung over the live stream', Boolean(gotInvite), `events: ${fTap.seen.map(x=>x.ev).join(',') || 'none'}`);
ok('the invitation is free', invited.data?.request?.priceInr === 0, String(invited.data?.request?.priceInr));

const fInbox = await call('f', 'GET', '/api/instant/inbox');
ok('it is in the founder inbox', (fInbox.data?.requests ?? []).some((r) => r.id === invId), JSON.stringify(fInbox.data).slice(0,200));

const fAcc = await call('f', 'POST', `/api/instant/${invId}/accept`);
ok('the founder can accept it', fAcc.status === 200 && fAcc.data?.request?.status === 'accepted',
  `status ${fAcc.status} ${JSON.stringify(fAcc.data).slice(0,300)}`);
const mTold = await mTap.wait('instant-update', (d) => d?.id === invId, 6000);
ok('the mentor is told over the live stream', Boolean(mTold), `events: ${mTap.seen.map(x=>x.ev).join(',')}`);

mTap.close(); fTap.close();
console.log(`\n${pass}/${pass + fail} checks passed\n`);
process.exit(0);

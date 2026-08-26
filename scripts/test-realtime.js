/* Does the founder's screen actually learn, in real time, that the mentor
   accepted?

   Everything else about this flow can be checked by asking the server what a
   booking now is. This is the one part that cannot: the promise is that the
   founder finds out WITHOUT asking. So this opens the founder's live stream,
   has the mentor press Accept, and waits for the push — with a deadline, so
   "it arrived on the next sixty-second poll" cannot pass as success.

   Run:  node scripts/test-realtime.js   (with the gateway up on :8080)
*/

const BASE = process.env.BASE || 'http://127.0.0.1:8080';
let pass = 0, fail = 0;
const ok = (t, c, d = '') => { c ? (pass++, console.log(`  \x1b[32m✓\x1b[0m ${t}`)) : (fail++, console.log(`  \x1b[31m✗\x1b[0m ${t}  \x1b[2m${d}\x1b[0m`)); };
const head = (t) => console.log(`\n\x1b[1m${t}\x1b[0m`);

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

/**
 * A minimal SSE reader over fetch — node has no EventSource.
 *
 * Resolves with the first event of `want` whose payload passes `match`, or
 * null when the deadline passes. The deadline is the assertion: a push that
 * takes eight seconds is not a push.
 */
function listen(who, want, match, ms = 6000) {
  return new Promise(async (resolve) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => { ctrl.abort(); resolve(null); }, ms);
    try {
      const res = await fetch(`${BASE}/api/live`, {
        headers: { cookie: jars.get(who) ?? '', accept: 'text/event-stream' },
        signal: ctrl.signal,
      });
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf('\n\n')) >= 0) {
          const frame = buf.slice(0, i);
          buf = buf.slice(i + 2);
          const ev = /^event:\s*(.+)$/m.exec(frame)?.[1]?.trim();
          const raw = /^data:\s*(.+)$/m.exec(frame)?.[1];
          if (ev !== want || !raw) continue;
          let d = null; try { d = JSON.parse(raw); } catch { continue; }
          if (match && !match(d)) continue;
          clearTimeout(timer); ctrl.abort(); resolve(d); return;
        }
      }
    } catch { /* aborted, or the stream ended */ }
    clearTimeout(timer);
    resolve(null);
  });
}

const stamp = Math.random().toString(36).slice(2, 9);
const dayAt = (n) => {
  const d = new Date(); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/* ── setup ──────────────────────────────────────────────────────────────── */

head('SETUP');
const reg = await call('m', 'POST', '/api/auth/mentor/register', {
  name: 'Live Mentor', email: `live.${stamp}@example.com`, password: 'mentor-pass-1',
  occupation: 'ex-VP', company: 'Co', band: '10-14 yrs',
  expertise: ['Ops'], domains: ['SaaS'], priceMode: 'paid', sessionPriceInr: 2000, sessionMins: 45,
});
const mentorId = reg.data?.mentor?.id;
ok('mentor applied', reg.status === 201, `status ${reg.status}`);

await call('a', 'POST', '/api/auth/admin/login', {
  user: process.env.VWP_ADMIN_USER || '000001',
  password: process.env.VWP_ADMIN_PASS || '15081947',
});
await call('a', 'PATCH', `/api/mentors/${mentorId}`, {
  status: 'active', idVerified: true, linkedinVerified: true, companyVerified: true,
  priceMode: 'paid', sessionPriceInr: 2000,
  avail: { [dayAt(1)]: [7, 9], [dayAt(3)]: [10] },
});

await call('f', 'POST', '/api/auth/founder/register', {
  name: 'Live Founder', email: `lf.${stamp}@example.com`, password: 'founder-pass-1',
});
const doc = await call('f', 'GET', '/api/terms?role=founder');
await call('f', 'POST', '/api/terms/accept', { version: doc.data.terms.version });

const booked = await call('f', 'POST', '/api/expert/book', {
  mentorId, source: 'experts', topic: 'Live', idempotencyKey: `k-${stamp}`,
});
await call('f', 'POST', '/api/payments/confirm', { orderId: booked.data.payment.orderId });

const req = await call('f', 'POST', '/f/experts/api/bookings', {
  mentorId, topic: 'Channels', goal: 'x'.repeat(40),
  options: [{ date: dayAt(1), utcHour: 7 }],
});
const id = req.data?.id;
ok('a paid slot request exists and is pending', req.status === 201 && req.data.status === 'pending',
  `status ${req.status}`);

/* ── the mentor accepts, and the founder is told ────────────────────────── */

head('REAL TIME — the founder finds out without asking');

/* Listener first, then the action, so there is no window where the event
   could fire before anybody is listening. */
const heard = listen('f', 'booking-update', (d) => d.bookingId === id);
await new Promise((r) => setTimeout(r, 400));

const t0 = Date.now();
const accepted = await call('m', 'POST', `/api/mentor/bookings/${id}/confirm`, {
  slot: { date: dayAt(1), utcHour: 7 },
});
ok('the mentor accepts a slot', accepted.status === 200 || accepted.status === 201, `status ${accepted.status}`);

const ev = await heard;
const took = Date.now() - t0;
ok('the founder is PUSHED the decision', Boolean(ev), 'no booking-update arrived within 6s');
ok('within a second, not on the next poll', ev && took < 1500, `${took}ms`);
ok('and the event says what happened', ev?.action === 'confirm' && ev?.status === 'confirmed',
  JSON.stringify({ action: ev?.action, status: ev?.status }));
ok('carrying the booking itself, so the card can repaint', Boolean(ev?.booking?.id === id),
  ev?.booking?.id);
ok('and naming the mentor, for the toast', Boolean(ev?.mentorName), ev?.mentorName);

/* ── the durable half ───────────────────────────────────────────────────── */

head('AND THE BELL — for a founder who closed the tab');

const feed = await call('f', 'GET', '/api/notifications');
const rows = feed.data?.notifications ?? feed.data?.items ?? [];
const note = rows.find((n) => n.kind === 'booking-confirmed');
ok('a notification was stored too', Boolean(note), `${rows.length} rows · ${feed.status}`);
ok('it says the session is confirmed', /confirmed/i.test(note?.title ?? ''), note?.title);
ok('and it goes somewhere when clicked', Boolean(note?.href), note?.href);

/* ── the other direction ────────────────────────────────────────────────── */

head('THE MENTOR IS TOLD TOO — when the founder takes a proposed time');

/* One payment buys one meeting — that is the product's rule, and the paywall
   enforces it, so a second request needs a second ticket. Buying one is part
   of the setup for this half of the test, not a thing being tested. */
const booked2 = await call('f', 'POST', '/api/expert/book', {
  mentorId, source: 'experts', topic: 'Second', idempotencyKey: `k2-${stamp}`,
});
await call('f', 'POST', '/api/payments/confirm', { orderId: booked2.data?.payment?.orderId });

const req2 = await call('f', 'POST', '/f/experts/api/bookings', {
  mentorId, topic: 'Second', goal: 'y'.repeat(40), options: [{ date: dayAt(1), utcHour: 9 }],
});
ok('a second session is paid for and requested', req2.status === 201, `status ${req2.status}`);
if (req2.status !== 201) {
  ok('the mentor is pushed the acceptance', false, 'no second request to accept');
} else {
  const id2 = req2.data.id;
  await call('m', 'POST', `/api/mentor/bookings/${id2}/reschedule`, {
    slot: { date: dayAt(3), utcHour: 10 }, note: 'Try Thursday?',
  });

  const mHeard = listen('m', 'booking-update', (d) => d.bookingId === id2);
  await new Promise((r) => setTimeout(r, 400));
  const t1 = Date.now();
  await call('f', 'POST', `/api/founder/bookings/${id2}/accept-proposal`, {});
  const mEv = await mHeard;
  ok('the mentor is pushed the acceptance', Boolean(mEv), 'no booking-update arrived within 6s');
  ok('promptly', mEv && Date.now() - t1 < 1500, `${Date.now() - t1}ms`);
  ok('and it names the action', mEv?.action === 'accepted-proposal', mEv?.action);
}

console.log('\n──────────────────────────────────────────────');
console.log(fail ? `\x1b[31m  ${fail} failed\x1b[0m, ${pass} passed.` : `\x1b[32m  ${pass} passed, 0 failed.\x1b[0m`);
process.exit(fail ? 1 : 0);

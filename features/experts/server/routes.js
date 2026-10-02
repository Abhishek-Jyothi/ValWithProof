/* ─────────────────────────────────────────────────────────────
   REST API. All business rules live here — the browser is never trusted
   with tier resolution or booking state.

   Meetings are free. The credit wallet, the escrow hold on booking, the
   credit packs and the 100-credit gate on Investor Pitch have all been
   removed; data/wallet.json is left on disk but is no longer read or
   written by anything here.
   ───────────────────────────────────────────────────────────── */

import { createRouter, badRequest, notFound, conflict } from './http.js';
import * as store from './store.js';
import * as pipeline from './pipeline.js';
import { newMeetCode, roomUrl, meetLinkOf, calendarUrl } from './meet.js';
import { RULES, BANDS, TAXONOMY, tierOf, isBumped } from './config.js';

const { uid } = store;
const now = () => new Date().toISOString();

/* Attach everything the client needs to render a mentor, computed server-side. */
const decorate = m => ({ ...m, tier: tierOf(m), bumped: isBumped(m) });

/* A booking, plus the two places it happens: Google Meet for the video, this
   product's workspace for everything around it. `meetUrl` is null when the
   mentor has not put their Meet link on their profile — the client renders
   that as "waiting for the link" rather than as a dead Join button, which is
   the whole reason it is null instead of a guess. */
const withMeet = b => ({
  ...b,
  meetUrl: b.meet ? meetLinkOf(b._mentor) : null,
  roomUrl: b.meet ? roomUrl(b.meet) : null,
  calendarUrl: b.meet && b.status === 'confirmed' ? calendarUrl(b, b._mentor) : null
});

export function buildRouter() {
  const r = createRouter();

  /* ── meta ─────────────────────────────────────────────── */

  r.get('/api/health', async () => {
    let py = { ok: false };
    try { py = await pipeline.health(); } catch (e) { py = { ok: false, error: e.message }; }
    return { ok: true, service: 'valwithproof', pipeline: py, uptime: Math.round(process.uptime()) };
  });

  r.get('/api/config', async () => ({
    rules: RULES, bands: BANDS, taxonomy: TAXONOMY
  }));

  /* ── bootstrap: one call, everything the app needs to paint ── */

  r.get('/api/state', async () => {
    /* mentors() rather than read('mentors') — the founder's list is this
       app's own records plus every mentor an administrator has verified. */
    const [account, mentors, bookings, threads, pitches] = await Promise.all([
      store.read('account'), store.mentors(), store.read('bookings'),
      store.read('threads'), store.read('pitches')]);
    const byId = Object.fromEntries(mentors.map(m => [m.id, m]));
    return {
      account,
      mentors: mentors.map(decorate),
      bookings: bookings.map(b => withMeet({ ...b, _mentor: byId[b.mentorId] })),
      threads,
      pitches,
      config: { rules: RULES, bands: BANDS, taxonomy: TAXONOMY }
    };
  });

  r.get('/api/account', async () => store.read('account'));

  r.patch('/api/account', async ({ body }) => store.update('account', a => ({
    ...a,
    ...pick(body, ['name', 'company', 'email', 'phone', 'tz', 'tzOff', 'workingHours'])
  })));

  /* ── mentors ──────────────────────────────────────────── */

  r.get('/api/mentors', async () => (await store.mentors()).map(decorate));

  /* Hours already spoken for. A booking that is pending is just as spoken for
     as one that is confirmed — the founder who asked first is waiting on an
     answer, and offering the same hour to somebody else while they wait is how
     a mentor ends up double-booked by their own calendar. */
  const LIVE_BOOKING = ['pending', 'confirmed', 'rescheduled'];

  async function takenSlots(mentorId) {
    const bookings = await store.read('bookings');
    const taken = new Set();
    for (const b of bookings) {
      if (b.mentorId !== mentorId || !LIVE_BOOKING.includes(b.status)) continue;
      /* Both the agreed time and every time still on offer: an option the
         mentor has not answered yet is not free either. */
      if (b.date && typeof b.utcHour === 'number') taken.add(`${b.date}|${b.utcHour}`);
      for (const o of b.options ?? []) taken.add(`${o.date}|${o.utcHour}`);
    }
    return taken;
  }

  r.get('/api/mentors/:id', async ({ params }) => {
    const m = (await store.mentors()).find(x => x.id === params.id);
    if (!m) throw notFound('Mentor not found');
    /* The slot picker needs to know which published hours are already gone, or
       it offers the founder a time that will be refused at the last step. */
    m.taken = [...(await takenSlots(params.id))];
    return decorate(m);
  });

  r.post('/api/mentors', async ({ body }) => {
    const errs = validateMentor(body);
    if (errs.length) throw badRequest('Invalid mentor', errs);
    const mentor = { id: body.id || uid(), createdAt: now(), ...body };
    await store.update('mentors', list => {
      if (list.some(x => x.id === mentor.id)) throw conflict(`Mentor ${mentor.id} already exists`);
      return [...list, mentor];
    });
    return decorate(mentor);
  });

  r.delete('/api/mentors/:id', async ({ params }) => {
    let removed = false;
    await store.update('mentors', list => {
      removed = list.some(m => m.id === params.id);
      return list.filter(m => m.id !== params.id);
    });
    if (!removed) throw notFound('Mentor not found');
    return { ok: true, id: params.id };
  });

  /* ── intelligence ─────────────────────────────────────── */

  r.post('/api/analyze', async ({ body }) => {
    if (!body?.idea?.trim()) throw badRequest('idea is required');
    return pipeline.analyze(body);
  });

  r.post('/api/match', async ({ body }) => {
    const brief = body?.brief ?? body ?? {};
    if (!brief.idea?.trim()) throw badRequest('brief.idea is required');

    const account = await store.read('account');
    const mentors = await store.mentors();
    const window = body.window ?? brief.win ?? account.workingHours ?? [9, 22];

    const result = await pipeline.match(brief, mentors, window, body.limit ?? 4);

    /* Fold the mentor record into each result so the UI renders in one pass. */
    const byId = Object.fromEntries(mentors.map(m => [m.id, m]));
    result.ranked = (result.ranked ?? []).map(row => ({
      ...row, mentor: byId[row.mentorId] ? decorate(byId[row.mentorId]) : null
    })).filter(row => row.mentor);

    await store.update('briefs', list =>
      [{ id: uid(), at: now(), brief: result.brief, quality: result.analysis?.briefQuality,
         results: result.ranked.length }, ...list].slice(0, 50));

    return result;
  });

  /* ── bookings ─────────────────────────────────────────── */

  r.get('/api/bookings', async () => {
    const [bookings, mentors] = await Promise.all([store.read('bookings'), store.mentors()]);
    const byId = Object.fromEntries(mentors.map(m => [m.id, m]));
    return bookings.map(b => withMeet({ ...b, _mentor: byId[b.mentorId] }));
  });

  r.post('/api/bookings', async ({ body }) => {
    const { mentorId, topic, goal, options } = body ?? {};
    if (!mentorId) throw badRequest('mentorId is required');
    if (!goal?.trim()) throw badRequest('goal is required');
    if (!Array.isArray(options) || !options.length) throw badRequest('at least one time option is required');
    if (options.length > RULES.maxTimeOptions)
      throw badRequest(`at most ${RULES.maxTimeOptions} time options`);
    for (const o of options) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(o?.date ?? '')) throw badRequest('option.date must be YYYY-MM-DD');
      if (typeof o.utcHour !== 'number') throw badRequest('option.utcHour must be a number');
    }

    const mentor = (await store.mentors()).find(m => m.id === mentorId);
    if (!mentor) throw notFound('Mentor not found');

    /* No balance check and no escrow hold. Booking is free — the only things
       that gate a meeting now are a real mentor and a real time slot.

       "A real time slot" is checked here rather than only in the UI. The slot
       picker greys out hours that are closed or taken, but it is working from
       a snapshot: between painting it and pressing the button, the mentor can
       close the hour and somebody else can take it. The client cannot be the
       thing that decides — it can only be the thing that usually agrees. */
    const taken = await takenSlots(mentorId);
    const bad = [];
    for (const o of options) {
      const published = (mentor.avail?.[o.date] ?? []).includes(o.utcHour);
      if (!published) bad.push({ ...o, why: 'no longer open' });
      else if (taken.has(`${o.date}|${o.utcHour}`)) bad.push({ ...o, why: 'already taken' });
    }
    if (bad.length === options.length) {
      throw conflict(
        options.length === 1
          ? `That time is ${bad[0].why}. Pick another — the mentor's calendar has moved since this page loaded.`
          : 'Every time you offered is no longer available. Reload the mentor and pick again.',
      );
    }
    /* Some still stand: drop the dead ones rather than failing the booking and
       making the founder start over. */
    if (bad.length) {
      const dead = new Set(bad.map(o => `${o.date}|${o.utcHour}`));
      options = options.filter(o => !dead.has(`${o.date}|${o.utcHour}`));
    }
    const booking = {
      id: uid(), mentorId, topic: topic || (mentor.expertise?.[0] ?? 'Advisory'),
      goal: goal.trim(), status: 'pending', options,
      date: options[0].date, utcHour: options[0].utcHour,
      meet: newMeetCode(), rated: false, createdAt: now()
    };

    await store.update('bookings', list => [...list, booking]);

    /* Every booking opens a conversation, seeded with the brief. */
    await store.update('threads', list => list.some(t => t.mentorId === mentorId) ? list : [{
      id: uid(), mentorId, unread: 0, msgs: [
        { id: uid(), who: 'sys', t: `Meeting requested · ${booking.topic}`, at: now() },
        { id: uid(), who: 'me', t: booking.goal.slice(0, 800), at: now() }
      ]
    }, ...list]);

    return withMeet({ ...booking, _mentor: mentor });
  });

  /* Mentor accepts a slot — the Meet room goes live. */
  r.post('/api/bookings/:id/confirm', async ({ params, body }) => {
    const mentors = await store.mentors();
    let booking;
    await store.update('bookings', list => list.map(b => {
      if (b.id !== params.id) return b;
      /* `rescheduled` confirms too, and leaving it out made the whole
         reschedule flow a dead end: the mentor proposes a time, the founder
         accepts it, and this line answered "Booking is rescheduled, not
         pending". Both states are a booking waiting on one more yes — the
         only difference is which side is giving it. */
      if (!['pending', 'rescheduled'].includes(b.status)) {
        throw conflict(`Booking is ${b.status}, not awaiting confirmation`);
      }
      /* On a rescheduled booking the slot in hand is the one the MENTOR
         proposed, which `options[0]` is not — that is still the founder's
         first offer, the one they could not make. */
      const slot = body?.slot ?? b.proposed ?? b.options[0];
      booking = { ...b, status: 'confirmed', date: slot.date, utcHour: slot.utcHour,
                  confirmedAt: now() };
      return booking;
    }));
    if (!booking) throw notFound('Booking not found');

    const mentor = mentors.find(m => m.id === booking.mentorId);
    const meet = meetLinkOf(mentor);
    /* What the founder is told at the moment of confirmation. Two lines when
       there is a Meet link and a different second line when there is not —
       "the room is ready" next to a Join button that goes nowhere is the kind
       of half-truth that gets discovered at the start of the session. */
    await store.update('threads', list => list.map(t => t.mentorId !== booking.mentorId ? t : {
      ...t, unread: t.unread + 1, msgs: [...t.msgs,
        { id: uid(), who: 'them', at: now(),
          t: "Confirmed — see you then. I've read your brief; bring your latest numbers." },
        { id: uid(), who: 'sys', at: now(),
          t: meet
            ? `Video · ${meet} — workspace · ${roomUrl(booking.meet)}`
            : `Workspace is ready · ${roomUrl(booking.meet)} — your mentor has not added their Google Meet link yet; it appears here and on the booking as soon as they do.` }]
    }));

    return withMeet({ ...booking, _mentor: mentor });
  });

  /* ── the mentor offers a different time ───────────────────────────────
     The console has had a "Propose another time" button since it was
     written, and it had no route to call: it changed a word in local React
     state and nothing else. The mentor believed they had answered; the
     founder went on waiting on a request that, as far as every store in the
     product was concerned, nobody had touched.

     This is that button's other half. The booking stays alive and moves to
     `rescheduled`, carrying the mentor's proposed slot — so the founder's
     card can say what was offered instead of a vague "your mentor replied".

     Deliberately NOT a confirmation. A time the founder has not agreed to is
     not a meeting, so the Meet room does not go live here; the founder
     accepts it and the booking confirms through the normal door. The money
     is untouched either way — they have paid for a session, and which hour
     it happens in is not a second transaction. */
  r.post('/api/bookings/:id/reschedule', async ({ params, body }) => {
    const slot = body?.slot;
    if (!slot?.date || !Number.isFinite(Number(slot.utcHour))) {
      throw badRequest('a proposed slot needs a date and an hour');
    }
    const proposed = { date: String(slot.date), utcHour: Number(slot.utcHour) };

    let booking;
    await store.update('bookings', list => list.map(b => {
      if (b.id !== params.id) return b;
      if (!['pending', 'rescheduled'].includes(b.status)) {
        throw conflict(`Cannot propose a new time for a ${b.status} booking`);
      }
      booking = {
        ...b,
        status: 'rescheduled',
        proposed,
        date: proposed.date,
        utcHour: proposed.utcHour,
        rescheduledAt: now(),
        rescheduleNote: String(body?.note ?? '').slice(0, 240),
      };
      return booking;
    }));
    if (!booking) throw notFound('Booking not found');

    const mentor = (await store.mentors()).find(m => m.id === booking.mentorId);
    /* Said in the thread as well as on the card, because a proposed time is
       a question and a question belongs in the conversation. */
    await store.update('threads', list => list.map(t => t.mentorId !== booking.mentorId ? t : {
      ...t, unread: t.unread + 1, msgs: [...t.msgs,
        { id: uid(), who: 'them', at: now(),
          t: `I'm not free at the times you offered — could we do ${proposed.date} instead?`
            + (booking.rescheduleNote ? ` ${booking.rescheduleNote}` : '') }]
    }));

    return withMeet({ ...booking, _mentor: mentor });
  });

  /* Meetings run on Google Meet, so completion is confirmed here. It used to
     be the moment escrowed credits were released; now it only closes the
     meeting and counts a session towards the mentor's record. */
  r.post('/api/bookings/:id/complete', async ({ params }) => {
    let booking;
    await store.update('bookings', list => list.map(b => {
      if (b.id !== params.id) return b;
      if (b.status !== 'confirmed') throw conflict(`Cannot complete a ${b.status} booking`);
      booking = { ...b, status: 'done', completedAt: now() };
      return booking;
    }));
    if (!booking) throw notFound('Booking not found');

    const mentor = (await store.mentors()).find(m => m.id === booking.mentorId);
    /* The session count belongs to whichever store the mentor came from. A
       local record is updated here; a verified one lives in the product
       registry, and this app does not write to that — the mentor's own console
       does, when the meeting ends. Without the fallback the count silently
       went nowhere for every registry mentor. */
    if (mentor && mentor.source === 'registry') {
      await store.bumpRegistrySessions(booking.mentorId);
    } else {
      await store.update('mentors', list => list.map(m =>
        m.id === booking.mentorId ? { ...m, sessions: (m.sessions ?? 0) + 1 } : m));
    }

    return withMeet({ ...booking, _mentor: mentor });
  });

  r.post('/api/bookings/:id/cancel', async ({ params }) => {
    let booking;
    await store.update('bookings', list => list.map(b => {
      if (b.id !== params.id) return b;
      if (!['pending', 'confirmed'].includes(b.status))
        throw conflict(`Cannot cancel a ${b.status} booking`);
      booking = { ...b, status: 'cancelled', cancelledAt: now() };
      return booking;
    }));
    if (!booking) throw notFound('Booking not found');

    /* Nothing to refund — there was nothing to hold. */
    const mentor = (await store.mentors()).find(m => m.id === booking.mentorId);
    return withMeet({ ...booking, _mentor: mentor });
  });

  /* ── the mentor says no ──────────────────────────────────────────────
     Distinct from `cancel`, and the distinction is the founder's experience
     rather than tidiness. `cancelled` is a meeting that existed and was
     called off — somebody had it in their calendar. `declined` is a request
     that never became a meeting: nobody agreed to anything, nothing was in
     anybody's diary, and the money goes back in full.

     Collapsing the two, which is what this feature did until now, meant a
     founder whose request was refused read "Cancelled" on a meeting they had
     never been given — and the refund rules could not tell the two apart
     either, so a decline was priced as a late cancellation.

     The hour goes back on the market immediately: `declined` is not in
     LIVE_BOOKING, so the slot the founder was holding stops being held the
     moment the answer is no.

     Reachable from `pending` and `rescheduled` only. A confirmed meeting is
     cancelled, not declined — there is something to cancel. */
  r.post('/api/bookings/:id/decline', async ({ params, body }) => {
    let booking;
    await store.update('bookings', list => list.map(b => {
      if (b.id !== params.id) return b;
      if (!['pending', 'rescheduled'].includes(b.status)) {
        throw conflict(`Cannot decline a ${b.status} booking`);
      }
      booking = {
        ...b,
        status: 'declined',
        declinedAt: now(),
        declinedBy: body?.by === 'founder' ? 'founder' : 'mentor',
        declineReason: String(body?.reason ?? '').slice(0, 240),
      };
      return booking;
    }));
    if (!booking) throw notFound('Booking not found');

    const mentor = (await store.mentors()).find(m => m.id === booking.mentorId);
    /* Said in the thread, because a refusal that appears only as a status
       change on a card is a door closing with nobody in the room. The two
       directions read differently on purpose: a mentor declining is turning
       work down, a founder rejecting a proposed time is saying that hour does
       not work — neither is the other. */
    await store.update('threads', list => list.map(t => t.mentorId !== booking.mentorId ? t : {
      ...t, unread: booking.declinedBy === 'mentor' ? t.unread + 1 : t.unread,
      msgs: [...t.msgs, booking.declinedBy === 'mentor'
        ? { id: uid(), who: 'them', at: now(),
            t: "I can't take this one, sorry."
              + (booking.declineReason ? ` ${booking.declineReason}` : '')
              + ' Nothing has been charged.' }
        : { id: uid(), who: 'me', at: now(),
            t: "That time doesn't work for me either — I'll look again." }],
    }));

    return withMeet({ ...booking, _mentor: mentor });
  });

  r.post('/api/bookings/:id/rate', async ({ params, body }) => {
    const overall = Number(body?.overall), analysis = Number(body?.analysis);
    if (!(overall >= 1 && overall <= 5)) throw badRequest('overall must be 1–5');
    if (!(analysis >= 1 && analysis <= 5)) throw badRequest('analysis must be 1–5');

    let booking;
    await store.update('bookings', list => list.map(b => {
      if (b.id !== params.id) return b;
      if (b.status !== 'done') throw conflict('Only completed meetings can be rated');
      if (b.rated) throw conflict('Already rated');
      booking = { ...b, rated: true, myRating: overall, ratingNote: (body.note ?? '').slice(0, 1000) };
      return booking;
    }));
    if (!booking) throw notFound('Booking not found');

    /* Public rating is a running mean — the trust signal other founders read. */
    await store.update('mentors', list => list.map(m => {
      if (m.id !== booking.mentorId) return m;
      const n = m.reviews ?? 0;
      return { ...m, reviews: n + 1,
        rating: round1(((m.rating ?? 0) * n + overall) / (n + 1)),
        analysis: round1(((m.analysis ?? 0) * n + analysis) / (n + 1)) };
    }));
    return booking;
  });

  /* ── messages ─────────────────────────────────────────── */

  r.get('/api/threads', async () => store.read('threads'));

  r.post('/api/threads/:mentorId/messages', async ({ params, body }) => {
    const text = (body?.text ?? '').trim();
    if (!text) throw badRequest('text is required');
    if (text.length > 4000) throw badRequest('message too long (4000 max)');

    const mentor = (await store.mentors()).find(m => m.id === params.mentorId);
    if (!mentor) throw notFound('Mentor not found');

    const msg = { id: uid(), who: 'me', t: text, at: now() };
    await store.update('threads', list => {
      const found = list.find(t => t.mentorId === params.mentorId);
      if (!found) return [{ id: uid(), mentorId: params.mentorId, unread: 0, msgs: [msg] }, ...list];
      return list.map(t => t.mentorId === params.mentorId ? { ...t, msgs: [...t.msgs, msg] } : t);
    });
    return msg;
  });

  r.post('/api/threads/:mentorId/read', async ({ params }) =>
    store.update('threads', list =>
      list.map(t => t.mentorId === params.mentorId ? { ...t, unread: 0 } : t)));

  /* ── investor pitch ───────────────────────────────────── */
  /* Open to everyone. It used to unlock at 100 purchased credits. */

  r.get('/api/pitches', async () => store.read('pitches'));

  r.post('/api/pitches', async ({ body }) => {
    const { name, line1, line2 } = body ?? {};
    if (!name?.trim()) throw badRequest('name is required');
    if (!line1?.trim() || !line2?.trim()) throw badRequest('both description lines are required');
    if (line1.length > RULES.ideaLineMax || line2.length > RULES.ideaLineMax)
      throw badRequest(`each line is at most ${RULES.ideaLineMax} characters`);
    if (!body.file?.name) throw badRequest('a PDF report is required');
    /* A mobile number is required on every registered idea (2 Oct 2026), so
       the team can reach the founder. Digits only, with an optional leading +;
       a bare 10-digit number is taken as Indian. */
    const digits = String(body.phone ?? '').replace(/[\s().-]/g, '');
    if (!/^\+?\d{10,15}$/.test(digits)) throw badRequest('a valid mobile number is required');
    body.phone = digits.startsWith('+') ? digits : (digits.length === 10 ? '+91' + digits : '+' + digits);

    const pitch = { id: uid(), createdAt: now(), status: 'In review', score: 74,
      ...pick(body, ['name', 'phone', 'line1', 'line2', 'stage', 'sector', 'ask',
                     'equity', 'customers', 'mrr', 'geo', 'file']) };
    await store.update('pitches', list => [...list, pitch]);
    return pitch;
  });

  /* ── support ──────────────────────────────────────────── */

  r.get('/api/tickets', async () => store.read('tickets'));

  r.post('/api/tickets', async ({ body }) => {
    const ticket = { id: 'VWP-' + Math.floor(1000 + Math.random() * 9000),
      at: now(), transcript: (body?.transcript ?? []).slice(-40), status: 'open' };
    await store.update('tickets', list => [...list, ticket]);
    return ticket;
  });

  return r;
}

/* ── helpers ────────────────────────────────────────────── */

const round1 = n => Math.round(n * 10) / 10;

const pick = (obj, keys) => Object.fromEntries(
  keys.filter(k => obj?.[k] !== undefined).map(k => [k, obj[k]]));

function validateMentor(m) {
  const errs = [];
  if (!m?.name?.trim()) errs.push('name is required');
  if (!BANDS.some(b => b.k === m?.band))
    errs.push(`band must be one of: ${BANDS.map(b => b.k).join(', ')}`);
  if (!Array.isArray(m?.expertise) || !m.expertise.length) errs.push('expertise[] is required');
  if (!Array.isArray(m?.domains) || !m.domains.length) errs.push('domains[] is required');
  if (!Array.isArray(m?.stages) || !m.stages.length) errs.push('stages[] is required');
  if (m?.avail && typeof m.avail !== 'object') errs.push('avail must be an object keyed by date');
  return errs;
}

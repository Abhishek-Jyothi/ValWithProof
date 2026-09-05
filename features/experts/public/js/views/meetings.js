/* My meetings — Google Meet room per booking, completion, rating. */

import { el, mount } from '../dom.js';
import { api } from '../api.js';
import { state, refresh, mentorById } from '../store.js';
import { portrait } from '../portrait.js';
import { atOffset, dateLabel, empty, mentorTag } from '../format.js';
import { toast, openModal, closeModal } from '../ui.js';
import { navigate, onLeave } from '../router.js';

/* ── how long they have been waiting ───────────────────────────────────────
   A pending booking said "Awaiting confirmation" and nothing else, which is
   the same sentence one minute in and three days in. Those are not the same
   situation: at one minute there is nothing to do, and at three days a
   founder should be nudging the mentor or picking someone else. This turns
   the booking's own createdAt into the difference. */
function waitedFor(iso) {
  if (!iso) return null;
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (!Number.isFinite(mins) || mins < 0) return null;
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs > 1 ? 's' : ''} ago`;
  const days = Math.floor(hrs / 24);
  return `${days} day${days > 1 ? 's' : ''} ago`;
}

/* When a wait stops being normal. A mentor's own reply time is the honest
   yardstick — it is on their profile and it is what the founder was shown
   before booking — so "slow" means slow FOR THEM, not slow against a number
   this file invented. Doubling it leaves room for a night's sleep before the
   product starts suggesting the founder do something. */
function isOverdue(b, mentor) {
  if (!b.createdAt) return false;
  const hrs = (Date.now() - new Date(b.createdAt).getTime()) / 3600000;
  const expected = Math.max(6, (mentor?.replyHrs ?? 12) * 2);
  return hrs > expected;
}

/* ── where a meeting is in its own life ─────────────────────────────────────
   A confirmed booking used to print its date and time and stop there, which
   means a meeting in eight minutes and a meeting in eight days rendered
   identically — same words, same buttons, same weight. The one question a
   founder opening this page actually has is "is it now?", and the page did
   not answer it.

   One function decides, and everything else on the card reads it: the line
   above the card, whether Join is the primary action, and how often the page
   repaints. Five states, because there are five genuinely different
   situations and the old card collapsed all of them into "confirmed".
   ───────────────────────────────────────────────────────────────────────── */

const MINUTE = 60_000;

/* How early the room is worth opening. Ten minutes is long enough to be
   settled before the other person arrives and short enough that it does not
   invite somebody into an empty room in the middle of the previous day. */
const JOIN_OPENS_MS = 10 * MINUTE;

/* How long after the end the meeting is still the thing on your screen —
   long enough to come back from an overrun and mark it done. */
const GRACE_MS = 45 * MINUTE;

/** A booking's start as real time. Slots are a UTC date plus a UTC hour. */
function startMs(b) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b?.date ?? '')) return null;
  const h = Number(b.utcHour);
  if (!Number.isFinite(h)) return null;
  const day = Date.parse(`${b.date}T00:00:00Z`);
  return Number.isNaN(day) ? null : day + h * 3600_000;
}

function phaseOf(b, mins = 45) {
  const start = startMs(b);
  /* `rescheduled` used to be lumped in with `confirmed` here, and that is a
     meeting the product would have told a founder to turn up to. It is the
     opposite state: the mentor could not make any of the offered times and
     has proposed a different one, which the founder has not agreed to. There
     is no meeting until they do, so it waits with the pending ones. */
  if (b.status !== 'confirmed') return { key: b.status === 'rescheduled' ? 'proposed' : 'pending' };
  if (start === null) return { key: 'scheduled', until: null };
  const now = Date.now();
  const end = start + mins * MINUTE;

  if (now >= end + GRACE_MS) return { key: 'missed', since: now - end };
  if (now >= end) return { key: 'ended', since: now - end };
  if (now >= start) return { key: 'live', left: end - now };
  if (start - now <= JOIN_OPENS_MS) return { key: 'imminent', until: start - now };
  return { key: 'scheduled', until: start - now };
}

/* "in 8 min" / "in 3 hours" / "in 2 days". Deliberately coarse above an hour:
   a meeting on Thursday is on Thursday, and "in 51 hours" is a number nobody
   converts. */
function inWords(ms) {
  const mins = Math.round(ms / MINUTE);
  if (mins < 1) return 'in under a minute';
  if (mins < 60) return `in ${mins} min`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `in ${hrs} hour${hrs > 1 ? 's' : ''}`;
  const days = Math.round(hrs / 24);
  return `in ${days} day${days > 1 ? 's' : ''}`;
}

/* mm:ss, for the last ten minutes — the only stretch where a founder is
   watching the number rather than reading it. */
const clockLeft = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/* The one repaint timer this view is allowed to have. Module-scoped rather
   than per-render, because the thing that has to be true is "at most one
   running", and that is a fact about the view rather than about any one pass
   through it. */
let tick = null;
const stopTicking = () => { if (tick) { clearTimeout(tick); clearInterval(tick); tick = null; } };

/* One live subscription for this view, module-scoped for exactly the reason
   the repaint timer is: what has to be true is "at most one open", and that
   is a fact about the view rather than about any one pass through it.
   `meetingsView` re-enters itself on every tick and after every button, and
   a per-render EventSource would leave a socket behind each time. */
let wire = null;

function closeWire() {
  if (!wire) return;
  try { wire.close(); } catch { /* already gone */ }
  wire = null;
}

function subscribeToDecisions(root) {
  if (wire) return;                       // already listening
  let es;
  try {
    es = new EventSource('/api/live');
  } catch {
    return;                               // no EventSource, or no gateway — the timer carries it
  }
  wire = es;

  const onDecision = async (ev) => {
    let msg = null;
    try { msg = JSON.parse(ev.data); } catch { /* a keepalive, or not ours */ }
    if (!msg?.bookingId) return;

    /* Pull the authoritative row rather than trusting the event's copy. The
       event says something changed and which booking; `refresh()` is what
       every other path in this app uses to find out what a booking now is,
       and having two ideas of that is how a card ends up disagreeing with
       the page it is on. */
    await refresh();
    meetingsView(root);

    const first = String(msg.mentorName ?? '').split(' ')[0] || 'Your mentor';
    const said = {
      confirm: `${first} accepted \u2014 your session is booked`,
      reschedule: `${first} proposed a different time`,
      cancel: `${first} could not take this session \u2014 you are refunded in full`,
      complete: 'Session marked complete',
    }[msg.action];
    if (said) toast(said);
  };

  es.addEventListener('booking-update', onDecision);
  /* The stream drops on a deploy or a sleeping laptop. EventSource
     reconnects on its own; what it cannot do is tell this view that it
     missed something in the gap, so a reconnect re-reads. */
  es.addEventListener('open', () => { refresh().then(() => meetingsView(root)).catch(() => {}); });

  onLeave(closeWire);
}

export function meetingsView(root) {
  const account = state.account;
  /* Soonest first, and a booking with an agreed time outranks one still
     waiting for an answer whatever order the server happened to return them
     in. A page whose top card is next week's meeting while today's is third
     is a page you have to read rather than glance at. */
  const live = state.bookings
    .filter(b => ['pending', 'confirmed', 'rescheduled'].includes(b.status))
    .slice()
    .sort((a, b) => {
      const sa = startMs(a);
      const sb = startMs(b);
      if (sa === null && sb === null) return 0;
      if (sa === null) return 1;
      if (sb === null) return -1;
      return sa - sb;
    });
  const past = state.bookings.filter(b => ['done', 'cancelled', 'declined'].includes(b.status));

  mount(root,
    el('h1', 'My meetings'),
    el('p.sub', 'Every meeting gets its own Google Meet room, created the moment you send the request. ',
      'The room opens once the mentor confirms a slot.'),
    el('div.card', { style: { marginBottom: '16px' } },
      live.length
        ? live.map(card)
        : el('div.empty', el('span.ico', '📅'), 'Nothing scheduled.',
            el('div', { style: { marginTop: '12px' } },
              el('button.btn.p', { onclick: () => navigate('/match') }, 'Find a mentor')))),
    past.length ? el('div',
      el('h3', { style: { marginTop: '20px' } }, 'Past'),
      el('div.card', past.map(pastCard))) : null);

  /* ── keeping "sent 4 minutes ago" true ────────────────────────────────
     The elapsed time above is computed once, at render. On a tab left open
     — which is exactly what somebody waiting on an answer does — it would
     otherwise still read "just now" an hour later, and a stale timestamp is
     worse than none: it is the product telling a founder the request is
     fresh when it is not.

     A minute is the coarsest tick this display can show, so it is the
     fastest one worth running, and it only runs while something is actually
     pending.

     `stopTicking()` first, every time, and that is not defensive tidying.
     This view re-enters itself — from the tick below, and from `action()`
     after every button — so scheduling without clearing would leave one
     more live interval behind on each pass and repaint the page N times a
     minute after N re-renders. Cleared here and again on the way out, so
     the timer never outlives the node it repaints. */
  /* The repaint rate follows the nearest thing that is about to change, and
     that is the whole reason this is a setTimeout rather than a fixed
     interval.

     A minute was right when the only live text was "sent 4 minutes ago". It
     is wrong at both ends now: a meeting counting down inside its last ten
     minutes shows mm:ss and needs a second, and a page whose next event is on
     Thursday does not need waking sixty times an hour to redraw "in 3 days".

     So: one second while any card is inside the join window or running, half
     a minute within the hour, a minute otherwise, and nothing at all when
     there is nothing live to age. */
  stopTicking();
  const rate = repaintRate(live);
  if (rate) {
    tick = setTimeout(() => meetingsView(root), rate);
    onLeave(stopTicking);
  }

  /* ── and the part a timer cannot do ─────────────────────────────────────
     The tick above ages the text on a card. It does not learn anything.

     A founder who has paid and is sitting on "Request pending" is waiting on
     one event, and it happens on somebody else's screen. Polling for it was
     a minute wide, which is a long time to watch a spinner wondering whether
     the product is broken — and the whole shape of this flow is that the
     answer arrives while you are looking at it.

     So the view subscribes to the gateway's live stream, which the shell,
     the inbox and the notification bell are already connected to. A
     `booking-update` lands the moment the mentor presses Accept, and the
     card repaints in the same second.

     The timer stays. SSE is a best effort — a proxy that buffers, a browser
     without EventSource, a deploy with no gateway at all — and a page whose
     correctness depends on a stream staying up is a page that is
     occasionally wrong with no way to notice. Push for the second it
     happens, poll so it cannot be missed. */
  subscribeToDecisions(root);

  function repaintRate(list) {
    let fastest = null;
    for (const b of list) {
      const p = phaseOf(b);
      const want =
        p.key === 'imminent' || p.key === 'live' ? 1000
        : p.key === 'ended' ? 30_000
        : p.key === 'pending' ? 60_000
        : p.key === 'scheduled' && p.until !== null && p.until < 3600_000 ? 30_000
        : p.key === 'scheduled' ? 60_000
        : null;
      if (want !== null && (fastest === null || want < fastest)) fastest = want;
    }
    return fastest;
  }

  function card(b) {
    const m = mentorById(b.mentorId);
    const confirmed = b.status === 'confirmed';
    const proposed = b.status === 'rescheduled';
    const declined = b.status === 'declined';
    const mine = atOffset(b.utcHour, account.tzOff ?? 5.5);
    const theirs = m ? atOffset(b.utcHour, m.tzOff ?? 0) : null;

    /* Two links, two buttons, and they are not interchangeable.

       `meetUrl` is the mentor's own Google Meet room — where the two of them
       actually talk. It is null until the mentor puts their link on their
       profile, and a null link gets no button at all rather than a dead one:
       a founder who clicks Join and lands on a Meet error page at the start of
       a session they booked has been failed twice.

       `roomUrl` is this product's workspace — the brief, chat, files, notes
       and the mentor's recommendations. It always exists, so it is always
       offered, and it is where the Join button appears the moment the mentor
       adds their link. */
    /* Where this meeting is in its own life. Read once and used four times
       below — the strip, whether there is still a room to join, the Join
       button's weight, and whether the card is carrying an overdue nudge — so
       none of them can disagree. Read BEFORE `joinable`, because whether the
       hour has passed is half of what makes a booking joinable. */
    const p = phaseOf(b);
    const open = p.key === 'imminent' || p.key === 'live';

    /* A session that has happened is not a door.

       The gateway takes `meetUrl` off a booking whose hour has passed, so
       there is usually nothing here to offer anyway — this is the same rule
       said in the browser, so the button goes at the moment the clock says
       so rather than at the next poll. Both matter: withholding the string
       is what actually closes the room, and hiding the button is what stops
       a founder clicking into a room the mentor may be using with somebody
       else by now.

       `missed` rather than `ended`: `ended` is the 45-minute grace window a
       session is allowed to overrun into, and shutting the door on a
       conversation still in progress would be the worse failure. */
    const spent = b.ended === true || p.key === 'missed';
    const joinable = confirmed && Boolean(b.meetUrl) && !spent;

    /* Join is the primary action only when joining is the thing to do. Every
       other hour of the week it is a link like any other — a button styled
       as THE action on a meeting three days out trains people to ignore it,
       so that when it finally means "now" it does not read as anything. */
    const joinBtn = joinable
      ? el(open ? 'a.btn.sm.p.meet' : 'a.btn.sm.meet', {
          href: b.meetUrl, target: '_blank', rel: 'noopener noreferrer',
          title: open
            ? 'Opens Google Meet in a new tab'
            : `Opens ${inWords(p.until ?? 0)} — the room is there whenever you are`,
        }, open ? 'Join now ↗' : 'Join Google Meet ↗')
      : null;

    /* `_top` because this app is framed. /meeting is a top-level document,
       and without a target the workspace loads INSIDE the feature pane —
       a whole meeting room in a box with a sidebar beside it. */
    const roomBtn = el('a.btn.sm', {
      href: confirmed ? b.roomUrl : undefined,
      target: '_top',
      style: confirmed ? {} : { pointerEvents: 'none', opacity: .5 }
    }, 'Open workspace');

    return el('div.item', { style: { alignItems: 'flex-start' } },
      m ? portrait(m, { size: 46 }) : null,
      el('div.grow',
        el('div.row.wrap', { style: { gap: '7px' } },
          el('button.ttl', {
            style: { border: 0, background: 0, padding: 0, cursor: 'pointer' },
            onclick: () => m && navigate(`/mentor/${m.id}`)
          }, m?.name ?? 'Mentor'),
          mentorTag()),
        el('div.meta', confirmed
          ? `${dateLabel(b.date)} · ${mine.t} your time${theirs ? ` · ${theirs.t} theirs` : ''}`
          : proposed
            ? `${m?.name?.split(' ')[0] ?? 'Your mentor'} proposed ${dateLabel(b.date)} · ${mine.t} your time`
            : `Sent ${waitedFor(b.createdAt) ?? 'recently'} · ${b.options.length} time${b.options.length > 1 ? 's' : ''} offered`),

        /* ── the one badge that says where this booking IS ──────────────
           Three states, three words, and they are the whole of the flow the
           founder was promised:

               Request pending   paid, sent, nobody has answered
               New time proposed the mentor countered; it is yours to accept
               Accepted          the mentor took a slot; the room is live

           Written as one expression rather than three scattered ternaries
           so the card cannot end up showing "Confirmed" beside a panel that
           says "waiting" — which is exactly what happened while
           `rescheduled` was being treated as confirmed. */
        el('div.row.wrap', { style: { gap: '6px', marginTop: '6px' } },
          el('span.tag.g', '📹 Google Meet · 45 min'),
          /* Five states, and the split inside `confirmed` is the one worth
             explaining. The mentor saying yes and the room being ready are
             two different moments: a mentor who has not put their Google Meet
             link on their profile can still accept the slot, and until they
             add it there is a booked hour with nothing to click. Calling that
             "Confirmed" beside a dead Join button is the half-truth a founder
             discovers at the start of the session, so it says Accepted, and
             becomes Confirmed the moment there is a room. */
          declined
            ? el('span.tag.d', '✕ Declined')
            : confirmed
              ? (b.meetUrl ? el('span.tag.g', '✓ Confirmed') : el('span.tag.g', '✓ Accepted'))
              : proposed
                ? el('span.tag.w', '↻ Alternative slot')
                : el('span.tag.w', '⏳ Pending'),
          /* Said on every state, because it is the fact a waiting founder is
             least sure of and the one they can least afford to be wrong
             about. */
          b.paid === false ? null : el('span.tag.g', 'Paid')),

        confirmed ? whenStrip(b, m, p) : null,
        confirmed ? null : proposed ? proposedPanel(b, m) : waitingPanel(b, m),

        el('div', { class: `meetbox${joinable ? '' : ' pending-meet'}` },
          el('span.gmk', spent ? '🗄' : '📹'),
          el('div', { style: { flex: 1, minWidth: '170px' } },
            el('div.meetlink', spent
              ? 'This session is over'
              : b.meetUrl
                ? b.meetUrl.replace(/^https:\/\//, '')
                : 'Google Meet link not set yet'),
            el('div.help', { style: { marginTop: '2px' } },
              !confirmed
                ? 'Reserved. The link and the workspace open once the mentor confirms a slot.'
                : spent
                  /* Said plainly, because the alternative reading of a missing
                     link — "my mentor never added one" — is an accusation, and
                     it would be false. The room closed because the session
                     happened. */
                  ? 'The video room closed when the session ended. Everything else — the brief, the chat, the files and the notes — stays in the workspace.'
                  : joinable
                    ? 'Video on Google Meet, in a tab of its own. The workspace — brief, chat, files, notes — stays here.'
                    : `${m?.name ?? 'Your mentor'} has not added their Google Meet link yet. The workspace is ready, and the Join button appears here the moment they do.`)),
          b.meetUrl && !spent ? copyButton(b.meetUrl) : null,
          confirmed && b.calendarUrl
            ? el('a.btn.sm', { href: b.calendarUrl, target: '_blank', rel: 'noopener noreferrer' },
                'Add to Calendar')
            : null,
          roomBtn,
          joinBtn),

        el('div.row.wrap', { style: { gap: '8px', marginTop: '10px' } },
          el('button.btn.sm', { onclick: () => navigate(`/messages/${b.mentorId}`) }, '💬 Message mentor'),
          /* A "Simulate confirmation" button lived here — it called
             api.confirm(b.id) from the FOUNDER's side, which let a founder
             mark their own booking confirmed and open the Meet room without
             the mentor ever having agreed to it. Useful while the mentor
             console was being built; a correctness hole once it existed.
             Accepting a slot is the mentor's decision and has exactly one
             door: POST /api/mentor/bookings/:id/confirm, behind a mentor
             session. */
          proposed ? action('Accept this time', () => api.acceptProposed(b.id),
            'Accepted — the Google Meet room is live') : null,
          /* The other answer, and the one a founder had no way to give. A
             proposed time you cannot make used to leave the booking parked
             in `rescheduled` with the money still held and the only exit a
             message to a person. This is that exit, and it refunds in
             full — nobody agreed to a meeting, so nothing here is a late
             cancellation. */
          proposed ? action("Can't make it", () => api.rejectProposed(b.id),
            'Turned down · refunded in full', null, 'dg') : null,
          /* Only while the meeting has NOT ended. Once it has, the strip
             above carries this as its primary action — two identical buttons
             on one card is the founder choosing between the same thing
             twice. */
          confirmed && p.key !== 'ended' && p.key !== 'missed'
            ? action('Mark completed', () => api.complete(b.id),
                'Meeting completed', () => openRating(b))
            : null,
          /* "Cancel" on a request nobody has accepted overstates what is
             being undone — there is no meeting to cancel, only an ask to
             take back, and the hours it frees go straight back on the
             mentor's calendar. Same call, honest label. */
          confirmed
            ? action('Cancel', () => api.cancel(b.id), 'Meeting cancelled', null, 'dg')
            : action('Withdraw request', () => api.withdraw(b.id),
                'Request withdrawn · refunded in full, and the times you offered are free again',
                null, 'dg'))));
  }

  /**
   * The one line that says whether this is now.
   *
   * Above the Meet box rather than inside it, because it is about the
   * meeting and the box is about the room. Four sentences for four
   * situations, and the difference between them is the whole point:
   *
   *   scheduled  a date. Nothing to do, and the card says so.
   *   imminent   a running clock. This is the ten minutes where somebody is
   *              actually looking at the screen, so it counts in mm:ss.
   *   live       it is happening. If they are not in the room they are late,
   *              and no other card on the page should be louder than this.
   *   ended      it is over and nobody said so. The nudge is a button, not a
   *              sentence — the whole reason a booking sits in "confirmed"
   *              forever is that marking it done was somewhere else.
   */
  function whenStrip(b, m, p) {
    const first = m?.name?.split(' ')[0] ?? 'your mentor';

    if (p.key === 'live') {
      return el('div.when.live',
        el('span.when-dot'),
        el('b', 'Happening now'),
        el('span', `${clockLeft(p.left)} left · ${first} is expecting you`));
    }

    if (p.key === 'imminent') {
      return el('div.when.soon',
        el('span.when-dot'),
        el('b', `Starts in ${clockLeft(p.until)}`),
        el('span', b.meetUrl
          ? 'The room is open — join whenever you are ready.'
          : `${first} has not added their Meet link yet.`));
    }

    if (p.key === 'ended' || p.key === 'missed') {
      const mins = Math.round(p.since / MINUTE);
      return el('div.when.past',
        el('b', p.key === 'missed' ? 'This meeting has passed' : 'This meeting has ended'),
        el('span', mins < 60
          ? `${mins} min ago`
          : `${Math.round(mins / 60)} hour${mins >= 120 ? 's' : ''} ago`),
        action('Mark completed', () => api.complete(b.id),
          'Meeting completed', () => openRating(b), 'p'));
    }

    return el('div.when',
      el('b', inWords(p.until ?? 0)),
      el('span', b.meetUrl
        ? 'The Join button lights up ten minutes before.'
        : `${first} has not added their Meet link yet — it appears here when they do.`));
  }

  /**
   * What a founder sees while a mentor decides.
   *
   * The old pending card said "Awaiting confirmation · 2 slots offered" and
   * stopped there, which leaves the three questions a person waiting actually
   * has completely unanswered: what did I ask for, how long has it been, and
   * is this normal. A request that has been sitting for two days looked
   * exactly like one sent thirty seconds ago, so the only way to find out was
   * to message the mentor and ask.
   *
   * So: the offered times in both zones, how long it has been, and one
   * sentence that changes when the wait stops being reasonable — measured
   * against this mentor's own published reply time rather than a number
   * invented here. See isOverdue.
   */
  /**
   * The mentor could not make any of the offered times and suggested one.
   *
   * A state that had no UI at all, because the console's "Propose another
   * time" button had no route behind it — it changed a word on the mentor's
   * own screen and the founder's card went on saying "waiting". Now it goes
   * through the server, and this is what the founder sees when it lands.
   *
   * Written as an ANSWER rather than a status. The mentor has replied; the
   * next move belongs to the founder, and the card says which move it is.
   */
  function proposedPanel(b, m) {
    const first = m?.name?.split(' ')[0] ?? 'Your mentor';
    const yours = atOffset(b.utcHour, account.tzOff ?? 5.5);
    const theirs = m ? atOffset(b.utcHour, m.tzOff ?? 0) : null;

    return el('div.waiting.proposed',
      el('div.waiting-hd',
        el('span.waiting-dot.answered'),
        el('span.waiting-ttl', `${first} suggested a different time`),
        el('span.waiting-age', b.rescheduledAt ? (waitedFor(b.rescheduledAt) ?? '') : '')),

      el('div.waiting-body',
        el('div.waiting-lbl', 'They can do'),
        el('div.waiting-slots',
          el('span.waiting-slot.pick',
            el('b', dateLabel(b.date)),
            `${yours.t}${yours.day ? (yours.day > 0 ? ' +1' : ' \u2212 1') : ''}`,
            theirs ? el('small', `${theirs.t} theirs`) : null)),

        b.rescheduleNote
          ? el('p.help', { style: { margin: '9px 0 0', fontStyle: 'italic' } }, `\u201c${b.rescheduleNote}\u201d`)
          : null,

        /* The money question, answered before it is asked. A founder looking
           at a time they did not choose wants to know whether saying no
           costs them anything. */
        el('p.help', { style: { margin: '9px 0 0' } },
          ['Your payment still stands \u2014 accepting this time books the session you have already paid for. ',
           'If it does not work, message ', el('b', first),
           ' about another time, or press ', el('b', "Can't make it"),
           ' and you are refunded in full.'])));
  }

  function waitingPanel(b, m) {
    const first = m?.name?.split(' ')[0] ?? 'Your mentor';
    const late = isOverdue(b, m);
    const options = b.options ?? [];

    return el('div', { class: `waiting${late ? ' late' : ''}` },
      el('div.waiting-hd',
        /* A pulse, not a spinner. A spinner promises something is happening
           right now and will finish shortly; this is waiting on a person who
           may be asleep, and the animation should not claim otherwise.
           `prefers-reduced-motion` stops it — see the CSS. */
        el('span.waiting-dot'),
        el('span.waiting-ttl', late
          ? `${first} has not answered yet`
          : `Waiting for ${first} to accept`),
        el('span.waiting-age', waitedFor(b.createdAt) ?? '')),

      el('div.waiting-body',
        el('div.waiting-lbl', options.length > 1
          ? `You offered ${options.length} times — they pick one`
          : 'You offered'),
        el('div.waiting-slots', options.map(o => {
          const yours = atOffset(o.utcHour, account.tzOff ?? 5.5);
          const hers = m ? atOffset(o.utcHour, m.tzOff ?? 0) : null;
          return el('span.waiting-slot',
            el('b', dateLabel(o.date)),
            `${yours.t}${yours.day ? (yours.day > 0 ? ' +1' : ' −1') : ''}`,
            hers ? el('small', `${hers.t} theirs`) : null);
        })),

        /* Held, not booked — and the difference matters, because those hours
           are unavailable to everybody else in the meantime. A founder who
           does not know that has no reason to withdraw a request they have
           given up on. */
        el('p.help', { style: { margin: '9px 0 0' } }, late
          ? [`Most of ${first}'s requests are answered within `,
             el('b', `${m?.replyHrs ?? 12} hours`),
             '. These hours are still held for you — message them, or withdraw '
             + 'the request to free the time and pick someone else.']
          : [`${first} usually replies in about `,
             el('b', `${m?.replyHrs ?? 12} hours`),
             '. The hours you offered are held until they answer, so nobody '
             + 'else can take them.']),

        /* This used to end "Nothing is charged and nothing is booked yet",
           which stopped being true the day the paywall was wired up: a paid
           mentor's request cannot be sent until the session has been paid
           for. Telling a founder who has just been charged that nothing has
           been charged is the single worst sentence this card could carry —
           it reads as a failed payment. Say what is actually true, and say
           what happens to the money if the answer is no. */
        el('p.help', { style: { margin: '7px 0 0' } },
          ['Your payment is complete and this time is held for you. If ',
           el('b', first), ' cannot make it, you are refunded in full.'])));
  }

  function pastCard(b) {
    const m = mentorById(b.mentorId);
    return el('div.item',
      m ? portrait(m, { size: 40 }) : null,
      el('div.grow',
        el('div.ttl', m?.name ?? 'Mentor'),
        el('div.meta', b.status === 'declined' ? 'Declined · refunded in full'
          : b.status === 'cancelled' ? 'Cancelled' : 'Completed',
          b.rated ? ` · rated ${b.myRating}★` : '')),
      b.status === 'done' && !b.rated
        ? el('button.btn.p.sm', { onclick: () => openRating(b) }, 'Rate') : null);
  }

  function action(label, fn, okMsg, after, variant) {
    const btn = el('button.btn.sm', { class: variant ?? '' }, label);
    btn.onclick = async () => {
      btn.disabled = true;
      const original = btn.textContent;
      btn.textContent = '…';
      try {
        await fn();
        await refresh();
        toast(okMsg);
        meetingsView(root);
        after?.();
      } catch (err) {
        toast(err.message);
        btn.disabled = false;
        btn.textContent = original;
      }
    };
    return btn;
  }

  function openRating(booking) {
    const m = mentorById(booking.mentorId);
    if (!m) return;
    let overall = 0, analysis = 0;

    const submit = el('button.btn.p', { disabled: true }, 'Publish rating');
    const starRow = onPick => {
      const btns = [1, 2, 3, 4, 5].map(i => el('button', {
        onclick: () => { onPick(i); btns.forEach((b, n) => b.classList.toggle('on', n < i)); }
      }, '★'));
      return el('div.bigstars', btns);
    };
    const sync = () => { submit.disabled = !(overall && analysis); };

    submit.onclick = async () => {
      submit.disabled = true;
      try {
        await api.rate(booking.id, { overall, analysis });
        await refresh();
        closeModal();
        toast('Rating published');
        meetingsView(root);
      } catch (err) { toast(err.message); submit.disabled = false; }
    };

    openModal(el('div',
      el('div', { style: { textAlign: 'center' } },
        portrait(m, { size: 64, round: true }),
        el('h2', { style: { marginTop: '11px' } }, `Rate your meeting with ${m.name.split(' ')[0]}`),
        el('p.help', 'Ratings are public. They are the main trust signal other founders use.')),
      el('div', { style: { marginTop: '12px', fontSize: '12.5px', fontWeight: 700, textAlign: 'center' } }, 'Overall'),
      starRow(v => { overall = v; sync(); }),
      el('div', { style: { fontSize: '12.5px', fontWeight: 700, textAlign: 'center' } }, 'Quality of business analysis'),
      starRow(v => { analysis = v; sync(); }),
      el('div.row', { style: { marginTop: '14px', justifyContent: 'flex-end' } },
        el('button.btn', { onclick: closeModal }, 'Later'), submit)));
  }
}

function copyButton(url) {
  const btn = el('button.btn.sm', 'Copy link');
  btn.onclick = async e => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(url);
      btn.textContent = '✓ Copied';
      toast('Meet link copied');
      setTimeout(() => { btn.textContent = 'Copy link'; }, 1800);
    } catch { toast('Copy failed — select the link manually'); }
  };
  return btn;
}

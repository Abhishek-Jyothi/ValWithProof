/* My meetings — Google Meet room per booking, completion, rating. */

import { el, mount } from '../dom.js';
import { icon } from '../icons.js';
import { api } from '../api.js';
import { state, refresh, mentorById } from '../store.js';
import { portrait } from '../portrait.js';
import { atOffset, dateLabel, empty, mentorTag } from '../format.js';
import { toast, openModal, closeModal } from '../ui.js';
import { navigate, onLeave } from '../router.js';
import * as callLayer from '../ring.js';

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

/**
 * This booking's receipt number.
 *
 * Derived, not stored — the day the booking was made and the tail of its id,
 * so the same booking carries the same number every time anybody looks,
 * with nothing to keep in step. The gateway derives it identically for the
 * receipt document itself; see /api/expert/receipt in gateway/server.js. If
 * one of the two ever changes, the other has to change with it.
 */
function receiptNo(b) {
  const made = Date.parse(b?.createdAt ?? '');
  const day = Number.isFinite(made)
    ? new Date(made).toISOString().slice(0, 10).replace(/-/g, '')
    : '00000000';
  return `VWP-${day}-${String(b?.id ?? '').slice(-4).toUpperCase()}`;
}

/** "Thu 25 Sep 2026" from a YYYY-MM-DD, read as the date it says it is. */
const longDay = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(iso ?? '')
  ? new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB',
      { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  : '—');

/* "Tue, 2 Sep 2025" and "2 Sep 2025" — spelled out here rather than left to
   toLocaleDateString, which writes "Sept" on newer ICU builds. */
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const shortDay = (iso) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso ?? '')) return '—';
  const d = new Date(`${iso}T00:00:00Z`);
  return `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};
const cardDay = (iso) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso ?? '')) return '—';
  return `${WDAY[new Date(`${iso}T00:00:00Z`).getUTCDay()]}, ${shortDay(iso)}`;
};

/* Google Meet's own mark, drawn small, for the tag on each meeting card. */
function gmeetLogo(size = 18) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 87.5 72');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(Math.round(size * 72 / 87.5)));
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('mm-gmeet');
  svg.innerHTML = '<path fill="#00832d" d="M49.5 36l8.53 9.75 11.47 7.33 2-17.02-2-16.64-11.69 6.44z"/>'
    + '<path fill="#0066da" d="M0 51.5V66c0 3.315 2.685 6 6 6h14.5l3-10.96-3-9.54-9.95-3z"/>'
    + '<path fill="#e94235" d="M20.5 0L0 20.5l10.55 3 9.95-3 2.95-9.41z"/>'
    + '<path fill="#2684fc" d="M20.5 20.5H0v31h20.5z"/>'
    + '<path fill="#00ac47" d="M82.6 8.68L69.5 19.42v33.66l13.16 10.79c1.97 1.54 4.85.135 4.85-2.37V11c0-2.535-2.945-3.925-4.91-2.32zM49.5 36v15.5h-29V72h43c3.315 0 6-2.685 6-6V53.08z"/>'
    + '<path fill="#ffba00" d="M63.5 0h-43v20.5h29V36l20-16.57V6c0-3.315-2.685-6-6-6z"/>';
  return svg;
}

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

/* A repaint nobody asked for — the clock tick, or the live stream coming back
   after a drop. It must never cost the founder what they were doing: if they
   are typing or choosing in this view it waits for the next tick, and the
   scroll position is put back so the page does not jump. */
function quietRepaint(root) {
  const a = document.activeElement;
  if (a && root.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) {
    stopTicking();
    tick = setTimeout(() => quietRepaint(root), 5000);
    return;
  }
  const x = window.scrollX, y = window.scrollY;
  meetingsView(root);
  window.scrollTo(x, y);
}

/* What the cards are drawn from. A reconnect re-reads, and repaints only if
   the re-read brought something new. */
const bookingsKey = () => JSON.stringify(state.bookings ?? []);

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
  /* The first `open` is the initial connect — there is nothing missed to
     catch up on. Every LATER one is a reconnect after a drop (a deploy, a
     proxy closing an idle stream, a sleeping laptop): re-read, and repaint
     only if a booking actually changed in the gap. Repainting on every
     reconnect redrew the page each time the stream cycled. */
  let opened = false;
  es.addEventListener('open', () => {
    if (!opened) { opened = true; return; }
    const before = bookingsKey();
    refresh().then(() => { if (wire === es && bookingsKey() !== before) quietRepaint(root); }).catch(() => {});
  });

  onLeave(closeWire);
}

/* Two tabs are drawn by this one view.

   Requests  — what the founder has asked for and is still waiting on: sent
               and unanswered (`pending`), or answered with a different time
               the founder has not agreed to yet (`rescheduled`).
   My meetings — what is actually booked (`confirmed`), and the past.

   The mode is remembered because this view re-enters itself (the repaint
   tick, the live stream, every button) without being told which tab it is. */
let viewMode = 'meetings';
const isRequest = (b) => b.status === 'pending' || b.status === 'rescheduled';
/* Rows the founder has opened on the Requests list, kept across the view's
   own repaints (tick, live stream) so a row does not snap shut under them. */
const openRows = new Set();
/* The session shown on the Join meeting screen when there is more than one. */
let joinPick = null;

export function meetingsView(root, opts) {
  if (opts?.mode) viewMode = opts.mode;
  const requests = viewMode === 'requests';
  const account = state.account;
  /* Soonest first, and a booking with an agreed time outranks one still
     waiting for an answer whatever order the server happened to return them
     in. A page whose top card is next week's meeting while today's is third
     is a page you have to read rather than glance at. */
  const live = state.bookings
    .filter(b => (requests
      ? isRequest(b) || b.status === 'confirmed' || b.status === 'declined'
      : b.status === 'confirmed'))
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
  /* Join meeting: accepted sessions that have not finished, soonest first. */
  const joinable = viewMode === 'join'
    ? state.bookings
        .filter(b => b.status === 'confirmed' && b.ended !== true
          && phaseOf(b, Number(mentorById(b.mentorId)?.sessionMins) || 45).key !== 'missed')
        .slice()
        .sort((a, b) => (startMs(a) ?? Infinity) - (startMs(b) ?? Infinity))
    : [];

  if (viewMode === 'join') {
    mount(root, joinable.length
      ? preJoin(joinable)
      : el('div.pj-empty',
          el('div.pj-empty-ico', icon('video', 28)),
          el('h2', 'No meeting to join yet'),
          el('p', 'When a mentor accepts one of your requests, the session and its Google Meet link appear here.'),
          state.bookings.some(isRequest)
            ? el('button.btn', { onclick: () => navigate('/requests') }, 'See pending requests')
            : el('button.btn.p', { onclick: () => navigate('/match') }, 'Find a mentor')));
  } else if (requests) {
    mount(root,
      el('h1', 'Requests'),
      el('p.sub', 'Every session you have asked for, and where it stands. ',
        'Accepted sessions also appear in My meetings; a rejected request is refunded in full. ',
        'Open a row for the details.'),
      live.length
        ? requestTable(live)
        : el('div.card', { style: { marginBottom: '16px' } },
          el('div.empty', icon('calendar', 28), 'No requests yet.',
              el('div', { style: { marginTop: '12px' } },
                el('button.btn.p', { onclick: () => navigate('/match') }, 'Find a mentor')))));
  } else mount(root,
    /* Layout from Abhishek's sample (2 Oct 2026): a title with a faint
       calendar drawn behind it, and one card per meeting. */
    el('div.mm-head',
      el('div',
        el('h1', 'My meetings'),
        el('p.sub', 'View and manage all your mentor meetings. Join live sessions, mark them as completed ',
          'and keep track of your past conversations.')),
      el('span.mm-head-art', icon('calendar', 76))),
    el(live.length ? 'div.mm-list' : 'div.card', { style: { marginBottom: '16px' } },
      live.length
        ? live.map(card)
        : el('div.empty', icon('calendar', 28), 'Nothing scheduled.',
            state.bookings.some(isRequest)
              ? el('div', { style: { marginTop: '12px' } },
                  el('button.btn', { onclick: () => navigate('/requests') }, 'See pending requests'))
              : el('div', { style: { marginTop: '12px' } },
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
  const rate = repaintRate(viewMode === 'join' ? joinable : live);
  if (rate) {
    tick = setTimeout(() => quietRepaint(root), rate);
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
      const p = phaseOf(b, Number(mentorById(b.mentorId)?.sessionMins) || 45);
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

  /* ── the Requests list ─────────────────────────────────────────────────
     One row per request: who, where it stands, and when. Waiting ones first
     (they are the ones that may need you), then the rest newest first. A row
     opens into the full booking card — offered times, receipt, withdraw,
     accept a proposed time — so nothing the card could do is lost. */
  function requestTable(list) {
    const rank = (b) => (b.status === 'rescheduled' ? 0 : b.status === 'pending' ? 1 : 2);
    const rows = list.slice().sort((a, b) =>
      rank(a) - rank(b) || String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')));
    return el('div.rq', { role: 'table', 'aria-label': 'Your session requests' },
      el('div.rq-head', { role: 'row' },
        el('span', { role: 'columnheader' }, 'Mentor'),
        el('span', { role: 'columnheader' }, 'Status'),
        el('span', { role: 'columnheader' }, 'Time'),
        el('span', { 'aria-hidden': 'true' })),
      rows.map(requestRow));
  }

  /* ── Join meeting: a Google Meet–style "ready to join" screen ───────────
     Left, a dark preview tile with the founder's own initials, the way Meet
     shows you before you enter. Right, "Ready to join?", who is hosting,
     when, and one big Join now. Below, any other accepted sessions, each
     selectable. The link is the mentor's own Meet room from their Session
     setup; the camera and microphone are chosen inside Google Meet itself,
     which is where the call happens. */
  /* Join now: ring the mentor, wait for them, then straight into Google Meet. */
  async function callMentor(b) {
    try {
      const res = await fetch(`/api/session-ring/${encodeURIComponent(b.id)}`, { method: 'POST', credentials: 'same-origin' });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.ring) throw new Error(out.detail || out.error || `gateway answered ${res.status}`);
      callLayer.showSessionCalling(out.ring, { onRingAgain: () => callMentor(b) });
    } catch (err) {
      toast(`Could not call your mentor — ${err.message}`);
    }
  }

  function preJoin(list) {
    const b = list.find((x) => x.id === joinPick) ?? list[0];
    const m = mentorById(b.mentorId);
    const f = slotFacts(b, m);
    const p = phaseOf(b, f.mins);
    const now = p.key === 'imminent' || p.key === 'live';
    const first = (m?.name ?? 'Your mentor').split(' ')[0];
    const me = account?.name || 'You';
    const ini = me.trim().split(/\s+/).filter(Boolean).map((w) => Array.from(w)[0]).slice(0, 2).join('').toUpperCase() || '·';
    const when = f.start === null ? '' : `${dateLabel(f.day ?? b.date)} · ${f.mine.t} – ${f.mineEnd.t}`;
    const status = p.key === 'live' ? `${first} should be in the room now`
      : p.key === 'imminent' ? `Starts ${inWords(p.until ?? 0)}`
      : p.key === 'ended' ? 'Running over — you can still join'
      : p.key === 'scheduled' && p.until != null ? `Starts ${inWords(p.until)}`
      : '';
    const code = b.meetUrl ? b.meetUrl.replace(/^https?:\/\//, '') : null;

    const copyLink = async () => {
      try { await navigator.clipboard.writeText(b.meetUrl); toast('Meeting link copied'); }
      catch { toast(b.meetUrl); }
    };
    const open = () => window.open(b.meetUrl, '_blank', 'noopener,noreferrer');

    const tile = el('div.pj-tile',
      el('div.pj-av', ini),
      el('span.pj-me', me),
      el('span.pj-note', 'Camera and microphone are chosen in Google Meet'),
      el('div.pj-ctrls',
        el('button.pj-ctrl', { type: 'button', title: 'Copy meeting link', 'aria-label': 'Copy meeting link',
          disabled: !b.meetUrl, onclick: copyLink }, icon('copy', 20)),
        el('button.pj-ctrl.pj-go', { type: 'button', title: 'Open in Google Meet', 'aria-label': 'Open in Google Meet',
          disabled: !b.meetUrl, onclick: open }, icon('video', 20)),
        el('button.pj-ctrl', { type: 'button', title: 'Meeting details in My meetings', 'aria-label': 'Meeting details',
          onclick: () => navigate('/meetings') }, icon('calendar', 20))));

    const side = el('div.pj-side',
      el('h2.pj-h', b.meetUrl ? 'Ready to join?' : 'Almost ready'),
      el('div.pj-host',
        m ? portrait(m, { size: 28, round: true }) : null,
        el('span', el('b', m?.name ?? 'Your mentor'), ' is hosting this session')),
      el('p.pj-when', when),
      status ? el('p.pj-status', { class: now ? 'live' : '' }, now ? el('i') : null, status) : null,
      b.meetUrl
        ? el('button.pj-join', { type: 'button', class: now ? 'now' : '', onclick: () => callMentor(b) }, 'Join now')
        : el('button.pj-join', { disabled: true }, 'Waiting for the link'),
      b.meetUrl
        ? el('div.pj-other',
            el('span', 'Other ways to join'),
            el('button', { type: 'button', onclick: copyLink }, icon('copy', 14), 'Copy link'),
            el('a', { href: b.meetUrl, target: '_blank', rel: 'noopener noreferrer' }, icon('ext', 14), code))
        : el('p.pj-wait', `${first} has not added their Google Meet link in Session setup yet. It appears here the moment they do.`),
      b.topic ? el('p.pj-topic', el('span', 'Topic'), b.topic) : null);

    const others = list.length > 1
      ? el('div.pj-list',
          el('h3', 'Your accepted sessions'),
          list.map((x) => {
            const mx = mentorById(x.mentorId);
            const fx = slotFacts(x, mx);
            const on = x.id === b.id;
            return el('button.pj-row', { type: 'button', class: on ? 'on' : '',
              onclick: () => { joinPick = x.id; meetingsView(root); } },
              mx ? portrait(mx, { size: 32, round: true }) : el('span.rq-av', icon('user', 16)),
              el('span.pj-row-t', el('b', mx?.name ?? 'Mentor'), el('em', x.topic || '')),
              el('span.pj-row-w', fx.start === null ? '—' : `${dateLabel(fx.day ?? x.date)} · ${fx.mine.t}`),
              el('span.pj-row-l', x.meetUrl ? 'Link ready' : 'No link yet'));
          }))
      : null;

    return el('div.pj', el('div.pj-main', tile, side), others);
  }

  function requestStatus(b) {
    switch (b.status) {
      case 'confirmed':   return { key: 'ok', label: 'Accepted' };
      case 'rescheduled': return { key: 'new', label: 'New time proposed' };
      /* The mentor said no → Rejected. The founder pulled it back, or turned
         down a time the mentor proposed → Withdrawn. Refunded in full either way. */
      case 'declined':    return b.declinedBy === 'founder'
        ? { key: 'off', label: 'Withdrawn · refunded' }
        : { key: 'no', label: 'Rejected · refunded' };
      default:            return { key: 'wait', label: 'Pending' };
    }
  }

  function requestRow(b) {
    const m = mentorById(b.mentorId);
    const f = slotFacts(b, m);
    const st = requestStatus(b);
    const isOpen = openRows.has(b.id);
    const more = b.status === 'pending' && (b.options?.length ?? 0) > 1 ? ` +${b.options.length - 1} more` : '';
    const when = f.start === null ? '—' : `${dateLabel(f.day ?? b.date)} · ${f.mine.t}`;
    const sub = b.status === 'pending'
      ? `Sent ${waitedFor(b.createdAt) ?? 'recently'}`
      : b.status === 'rescheduled' ? 'Proposed by the mentor'
      : b.status === 'confirmed' ? 'Your time'
      : b.status === 'declined' && b.declinedBy !== 'founder' ? 'The mentor could not take it'
      : b.status === 'declined' ? 'You withdrew it'
      : '';

    const toggle = () => {
      if (openRows.has(b.id)) openRows.delete(b.id); else openRows.add(b.id);
      meetingsView(root);
    };

    return el('div.rq-item', { class: isOpen ? 'open' : '' },
      el('button.rq-row', {
        type: 'button', role: 'row', 'aria-expanded': isOpen ? 'true' : 'false',
        title: isOpen ? 'Hide details' : 'Show details', onclick: toggle,
      },
        el('span.rq-who', { role: 'cell' },
          m ? portrait(m, { size: 36, round: true }) : el('span.rq-av', icon('user', 18)),
          el('span.rq-name',
            el('b', m?.name ?? 'Mentor'),
            el('em', b.topic || m?.occupation || ''))),
        el('span.rq-st', { role: 'cell' }, el(`span.rq-badge.${st.key}`, el('i'), st.label)),
        el('span.rq-when', { role: 'cell' },
          el('b', when + more),
          sub ? el('em', sub) : null),
        el('span.rq-chev', { 'aria-hidden': 'true' }, icon('chevron', 16))),
      isOpen ? el('div.rq-detail', card(b)) : null);
  }

  function card(b) {
    const m = mentorById(b.mentorId);
    const confirmed = b.status === 'confirmed';
    const proposed = b.status === 'rescheduled';
    const declined = b.status === 'declined';
    /* The slot on both clocks, resolved once and read everywhere on this
       card — the meta line, the details block and the receipt. Two of those
       used to work it out separately and could disagree about which DAY a
       late-evening session falls on. */
    const f = slotFacts(b, m);

    /* One link, one button. `meetUrl` is the mentor's own Google Meet room —
       where the two of them actually talk. It is null until the mentor puts
       their link on their profile, and a null link gets no button at all
       rather than a dead one: a founder who clicks Join and lands on a Meet
       error page at the start of a session they booked has been failed
       twice.

       There was a second button here, into this product's workspace. The
       page is the booking now, and the room is the room. */
    /* Where this meeting is in its own life. Read once and used four times
       below — the strip, whether there is still a room to join, the Join
       button's weight, and whether the card is carrying an overdue nudge — so
       none of them can disagree. Read BEFORE `joinable`, because whether the
       hour has passed is half of what makes a booking joinable. */
    /* The mentor's own session length, not a hardcoded 45: a 15-minute
       meeting was counted as live for three quarters of an hour after it
       finished, which is the same clock this card's "has ended" and the
       gateway's grace window both hang off. */
    const p = phaseOf(b, f.mins);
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
        }, gmeetLogo(16), open ? 'Join now ↗' : 'Join Google Meet ↗')
      : null;

    const statusPill = declined
      ? el('span.mm-pill.bad', icon('block', 15), 'Declined')
      : confirmed
        ? el('span.mm-pill.ok', el('span.mm-okdot', icon('check', 11)), b.meetUrl ? 'Confirmed' : 'Accepted')
        : proposed
          ? el('span.mm-pill.wait', icon('repeat', 15), 'Alternative slot')
          : el('span.mm-pill.wait', icon('clock', 15), 'Pending');
    const area = m?.expertise?.[0] || m?.domains?.[0] || null;

    return el('div.item.mm-card', { style: { alignItems: 'flex-start' } },
      el('div.mm-top',
        m ? el('div.mm-ph', portrait(m, { size: 64 })) : null,
        el('div.grow',
          el('div.row.wrap', { style: { gap: '10px' } },
            el('button.ttl', {
              style: { border: 0, background: 0, padding: 0, cursor: 'pointer' },
              onclick: () => m && navigate(`/mentor/${m.id}`)
            }, m?.name ?? 'Mentor'),
            el('span.mm-badge', icon('briefcase', 14), 'Business mentor')),
          el('div.meta.mm-when', confirmed || proposed
            ? `${proposed ? `${m?.name?.split(' ')[0] ?? 'Your mentor'} proposed ` : ''}${cardDay(f.day ?? b.date)} at ${f.mine.t}${f.theirs ? ` · ${f.theirs.t} theirs` : ''}`
            : `Sent ${waitedFor(b.createdAt) ?? 'recently'} · ${b.options.length} time${b.options.length > 1 ? 's' : ''} offered`),
          el('div.row.wrap.mm-tags',
            el('span.mm-tag', gmeetLogo(), `Google Meet · ${f.mins} min`),
            area ? el('span.mm-tag', area) : null,
            b.paid === false ? null : el('span.mm-tag', 'Paid'))),
        el('div.mm-pills',
          statusPill,
          b.paid === false ? null : el('span.mm-pill.paid', icon('card', 15), 'Paid'))),
      el('div.grow.mm-body',
        el('div.meta', { style: { display: 'none' } }, confirmed
          ? `${dateLabel(f.day ?? b.date)} · ${f.mine.t} your time${f.theirs ? ` · ${f.theirs.t} theirs` : ''}`
          : proposed
            ? `${m?.name?.split(' ')[0] ?? 'Your mentor'} proposed ${dateLabel(f.day ?? b.date)} · ${f.mine.t} your time`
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
        el('div.row.wrap.mm-oldtags', { style: { gap: '6px', marginTop: '6px' } },
          el('span.tag.g', `Google Meet · ${f.mins} min`),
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

        /* ── what was booked ──────────────────────────────────────────
           This page is the record of a booking, and it used to be a set of
           doors: a Google Meet URL printed in full, a Copy link button, Add
           to Calendar, Open workspace. Four ways out of the page and no
           statement of the thing itself — a founder could not answer "what
           exactly did I book, and what did it cost" without opening
           something else.

           So the card states the booking, the same facts in the same order
           as the receipt behind the Receipt button, and the one door that
           cannot be anywhere else — Join, while there is something to join —
           stays with the other actions below. */
        bookingDetails(b, m, f),

        el('div.row.wrap.mm-acts', { style: { gap: '8px', marginTop: '10px' } },
          el('button.btn.sm', { onclick: () => openReceipt(b) }, icon('doc', 16), 'Receipt'),
          joinBtn,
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
            ? action('Cancel', () => api.cancel(b.id), 'Meeting cancelled', null, 'dg', 'trash')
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
        el('span.mm-passed', icon('check', 11)),
        el('b', p.key === 'missed' ? 'This meeting has passed' : 'This meeting has ended'),
        el('span', mins < 60
          ? `${mins} min ago`
          : mins < 36 * 60
            ? `${Math.round(mins / 60)} hour${Math.round(mins / 60) === 1 ? '' : 's'} ago`
            : `${Math.round(mins / 1440)} day${Math.round(mins / 1440) === 1 ? '' : 's'} ago`),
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

  /**
   * One booked slot, resolved once.
   *
   * Everything here is derived from the pair the server actually stores — a
   * UTC date and a UTC hour — and never from a formatted string. The founder's
   * DAY is computed from the instant rather than taken from `b.date`: for
   * anybody east of Greenwich an evening session lands on the next UTC day,
   * so the stored date and the date on the founder's calendar are routinely
   * one apart. A booking page that names the wrong day is the one mistake
   * this view cannot make.
   */
  function slotFacts(b, m) {
    const mins = Number(m?.sessionMins) || 45;
    const myOff = account.tzOff ?? 5.5;
    const theirOff = Number.isFinite(Number(m?.tzOff)) ? Number(m.tzOff) : null;
    const start = startMs(b);
    const endHour = Number(b.utcHour) + mins / 60;
    const sameClock = theirOff !== null && Math.abs(theirOff - myOff) < 0.01;
    return {
      mins,
      start,
      day: start === null ? null : new Date(start + myOff * 3600_000).toISOString().slice(0, 10),
      mine: atOffset(b.utcHour, myOff),
      mineEnd: atOffset(endHour, myOff),
      /* Dropped when the two of you are on one clock: the same time printed
         twice makes a reader hunt for the difference between them. */
      theirs: sameClock || theirOff === null ? null : atOffset(b.utcHour, theirOff),
      theirsEnd: sameClock || theirOff === null ? null : atOffset(endHour, theirOff),
    };
  }

  /* A row of the booking, or nothing when there is no fact to put in it.

     A DECLARATION, not a const arrow: the mount() at the top of this view
     runs before this line is reached, and it reaches card() → bookingDetails()
     → here. A `const` would still be in its temporal dead zone at that
     moment and the whole page would throw. */
  function fact(label, value, ico) {
    return value
      ? el('div.bkrow', el('span.bk-k', ico ? icon(ico, 15) : null, label), el('span.bk-v', value))
      : null;
  }

  /* The booked slot as a block of facts — the same ones, in the same order,
     as the receipt behind the Receipt button. A pending request states what
     was ASKED for rather than a time nobody has agreed to yet. */
  function bookingDetails(b, m, f) {
    const confirmed = b.status === 'confirmed';
    const times = f.start === null
      ? null
      : `${f.mine.t} – ${f.mineEnd.t}`;
    /* Two columns, an icon on every row — the sample's details box. */
    return el('div.bkbox.mm-bk',
      el('div.mm-bkcol',
        fact('Booking ID', receiptNo(b), 'repeat'),
        fact('Mentor', m?.name ?? 'Mentor', 'user'),
        fact('Your time', times, 'clock'),
        f.theirs ? fact('Their time', `${f.theirs.t} – ${f.theirsEnd.t}`, 'clock') : null),
      el('div.mm-bkcol',
        fact(confirmed ? 'Date' : 'First choice', f.day ? shortDay(f.day) : null, 'calendar'),
        fact('Duration', `${f.mins} minutes`, 'clock'),
        fact('Type', 'Online · Video meeting', 'video'),
        /* What it cost is deliberately NOT here. The card knows the mentor's
           list price and not what this founder was actually charged, and a
           number this view computes is a number it can get wrong — the
           receipt reads it off the payment record instead. */
        fact('Topic', b.topic, 'note')));
  }

  /**
   * The receipt itself.
   *
   * Fetched rather than assembled here: the amounts come off the payment
   * record's own snapshot of what this session was sold for, and a browser
   * that adds up a platform fee is a browser that can show somebody the
   * wrong total. This view prints what the gateway computed and nothing
   * else — see /api/expert/receipt in gateway/server.js.
   */
  async function openReceipt(b) {
    const body = el('div.receipt', el('p.help', 'Loading your receipt…'));
    openModal(el('div',
      body,
      el('div.row.noprint', { style: { marginTop: 'var(--s4)', justifyContent: 'flex-end', gap: 'var(--s2)' } },
        el('button.btn', { onclick: closeModal }, 'Close'),
        el('button.btn.p', { onclick: () => window.print() }, 'Print / save as PDF'))));

    let r;
    try {
      const res = await fetch(`/api/expert/receipt?bookingId=${encodeURIComponent(b.id)}`,
        { cache: 'no-store', credentials: 'same-origin' });
      if (!res.ok) throw new Error(`the server answered ${res.status}`);
      r = (await res.json())?.receipt;
      if (!r) throw new Error('no receipt came back');
    } catch (err) {
      mount(body, el('p.help', `This receipt could not be loaded — ${err.message}.`));
      return;
    }

    const m = mentorById(b.mentorId);
    const f = slotFacts({ ...b, utcHour: r.utcHour ?? b.utcHour, date: r.date ?? b.date }, m);
    const times = f.start === null ? '—' : `${f.mine.t} – ${f.mineEnd.t}`;

    mount(body,
      el('div.rc-head',
        el('div',
          el('div.rc-brand', 'ValWithProof'),
          el('div.rc-kind', 'Online meeting booking receipt')),
        el('div.rc-no',
          el('div.rc-no-l', 'Receipt no.'),
          el('div.rc-no-v', r.id))),

      el('div.rc-strip',
        el('div', el('span.rc-l', 'Booking status'), el('b', r.bookingStatus)),
        el('div', el('span.rc-l', 'Payment'), el('b', r.paymentStatus)),
        el('div', el('span.rc-l', 'Issued'),
          el('b', longDay(new Date(r.issuedAt).toISOString().slice(0, 10))))),

      el('h3', { style: { marginTop: 'var(--s4)' } }, 'Meeting details'),
      el('div.rc-rows',
        fact('Founder', r.founderName),
        fact('Mentor', r.mentorName),
        fact('Date', longDay(f.day)),
        fact('Time', times),
        f.theirs ? fact(`${(r.mentorName || 'Mentor').split(' ')[0]}'s time`,
          `${f.theirs.t} – ${f.theirsEnd.t}`) : null,
        fact('Duration', `${r.sessionMins} minutes`),
        fact('Meeting type', r.type),
        fact('Topic', r.topic)),

      el('h3', { style: { marginTop: 'var(--s4)' } }, 'Payment summary'),
      el('div.rc-rows',
        r.lines.map((l) => el('div', { class: `bkrow${l.total ? ' bk-total' : ''}` },
          el('span.bk-k', l.label), el('span.bk-v', l.value))),
        fact('Payment method', r.method),
        r.reference ? fact('Reference', r.reference) : null),

      el('p.help', { style: { marginTop: 'var(--s4)' } },
        'This receipt confirms the booking and payment shown above. '
        + 'ValWithProof · Startup validation & founder–mentor meetings.'));
  }

  function action(label, fn, okMsg, after, variant, ico) {
    const btn = el('button.btn.sm', { class: variant ?? '' }, ico ? icon(ico, 16) : null, label);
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

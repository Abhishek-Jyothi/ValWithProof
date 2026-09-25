/* ─────────────────────────────────────────────────────────────────────────
   The ring.

   An instant meeting is a phone call between two people who are both at a
   screen right now, and it was surfaced as a badge on a bell. A badge is
   correct for "somebody replied to your thread" and wrong for this: the
   window to answer is two minutes, the person on the other end is sitting
   there watching a spinner, and a founder looking at another tab — or at this
   one, but not at the top-right corner of it — missed the call entirely and
   never knew it had happened.

   That is not a small miss. It is the whole feature: a mentor pressed Ring,
   nothing visible happened anywhere, and both people concluded the product
   was broken.

   So a ring takes the screen. One layer, two states:

     incoming   somebody is calling. Who, what about, how long is left, and
                two buttons. Nothing else on the page is reachable.
     outgoing   you are asking. It moves through three phases, in place:
                  waiting    — two minutes for them to answer; Cancel
                  confirmed  — "Confirmed — they will start in N min", on the
                               clock counting down to the time THEY named;
                               Cancel
                  started    — they opened the room; Join meeting
                A founder never gets a Join before the mentor has started.

                The N in that middle line is the mentor's own answer, not a
                platform default and not something this founder chose — which
                is why the card prints it rather than describing the wait in
                the abstract. "They will start in 5 min" is a person keeping
                an appointment; "waiting for them to start" is a spinner.

   Both are the same card and the same clock, because they are the same event
   seen from the two ends of it.

   ── what this module does NOT do ─────────────────────────────────────────

   It does not talk to the gateway, hold the request list, or decide what an
   answer means. It is given a request and two callbacks. bell.js owns the
   stream and the answering; the mentor profile owns the asking. Keeping the
   network out of here is what lets the same card serve both directions
   without knowing which one it is in.
   ───────────────────────────────────────────────────────────────────────── */

import { el, mount, clear } from './dom.js';

let layer = null;      // the fixed overlay element, created on first use
let current = null;    // { kind, request, handlers, node }
let tick = null;

/** Where an outgoing request is: waiting | confirmed | started | (ended). */
export function phaseOf(r) {
  if (!r) return null;
  if (r.status === 'pending') return 'waiting';
  /* No start clock means an older accept, which opened the room at once. */
  if (r.status === 'accepted') return (r.startedAt || !r.startBy) ? 'started' : 'confirmed';
  return r.status;
}

/* The clock a card is counting down to, or null when nothing is. */
function deadlineOf(kind, r) {
  if (kind === 'session') return r.ringUntil ?? 0;
  if (kind !== 'outgoing') return r.expiresAt ?? 0;
  const phase = phaseOf(r);
  if (phase === 'waiting') return r.expiresAt ?? 0;
  if (phase === 'confirmed') return r.startBy ?? 0;
  return null;
}

/* mm:ss, floored at zero. A negative clock on a call that has just run out is
   a detail nobody should ever see. */
const mmss = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const initialsOf = (name) => String(name || '')
  .trim().split(/\s+/).filter(Boolean).slice(0, 2)
  .map((w) => [...w][0]).join('').toUpperCase() || '·';

function ensureLayer() {
  if (layer && layer.isConnected) return layer;
  layer = el('div.ringlayer', { hidden: true, role: 'dialog', 'aria-modal': 'true' });
  document.body.append(layer);
  return layer;
}

/* One interval for the whole module, running only while a call is on screen.
   A timer repainting nothing is work nobody can see. */
function retick() {
  clearInterval(tick);
  tick = null;
  if (!current) return;
  if (deadlineOf(current.kind, current.request) === null) return;
  tick = setInterval(() => {
    if (!current) return;
    const left = (deadlineOf(current.kind, current.request) ?? 0) - Date.now();
    const clock = current.node?.querySelector('.ring-clock');
    if (clock) {
      clock.textContent = mmss(left);
      clock.classList.toggle('urgent', left < 45000);
    }
    if (left <= 0) {
      const { handlers, request } = current;
      hide();
      handlers?.onExpire?.(request);
    }
  }, 500);
}

/** Take the call off the screen. Safe to call when nothing is up. */
export function hide(requestId) {
  if (requestId && current && current.request.id !== requestId) return;
  current = null;
  clearInterval(tick);
  tick = null;
  if (!layer) return;
  layer.hidden = true;
  clear(layer);
  document.body.classList.remove('ringing');
}

/** Is this request the one currently on screen? */
export const showing = (requestId) => Boolean(current && current.request.id === requestId);

function card(kind, request, handlers) {
  const theirs = kind === 'incoming'
    ? (request.initiator === 'mentor' ? request.mentorName : request.founderName)
    : request.withName;
  const mins = Number(request.sessionMins) || 30;

  /* What this costs, said on the card rather than after it. A founder being
     rung by a mentor is being offered time; a founder who rang has already
     paid and is owed the reassurance that a no costs nothing. */
  const phase = kind === 'outgoing' ? phaseOf(request) : 'incoming';
  const first = String(theirs || 'They').split(' ')[0];
  /* What the mentor said when they confirmed: 2, 5 or 10 minutes. Falls back
     for a row from before the mentor was the one choosing. */
  const startMins = Number(request.startMins) || Number(request.confirmMins) || 5;
  const paidNote = request.priceInr
    ? 'you are refunded in full'
    : 'nothing is charged';

  const money = kind === 'incoming'
    ? (request.initiator === 'mentor'
      ? `${mins} min · free — they are offering the time`
      : `${mins} min${request.priceInr ? ` · ₹${Number(request.priceInr).toLocaleString('en-IN')} already paid` : ''}`)
    : phase === 'waiting'
      ? `${mins} min · ${first} has 2 min to answer. If they don’t, ${paidNote}.`
      : phase === 'confirmed'
        ? `${mins} min · ${first} said ${startMins} min — join the moment they start. `
          + `If they don’t, ${paidNote}.`
        : `${mins} min on video.`;

  const deadline = deadlineOf(kind, request);
  const clock = deadline === null ? null : el('span.ring-clock', mmss(deadline - Date.now()));

  const actions = kind === 'incoming'
    ? el('div.ring-act',
      el('button.ring-no', {
        type: 'button',
        onclick: () => { const h = handlers; hide(); h?.onDecline?.(request); },
      }, 'Decline'),
      el('button.ring-yes', {
        type: 'button',
        onclick: (e) => {
          e.currentTarget.disabled = true;
          e.currentTarget.textContent = 'Joining…';
          handlers?.onAccept?.(request);
        },
      }, 'Join now'))
    : phase === 'started'
      ? el('div.ring-act',
        el('button.ring-no', {
          type: 'button',
          title: 'Close this — the meeting is also in your notifications',
          onclick: () => hide(),
        }, 'Later'),
        el('button.ring-yes', {
          type: 'button',
          onclick: (e) => {
            e.currentTarget.disabled = true;
            e.currentTarget.textContent = 'Joining…';
            handlers?.onJoin?.(request);
          },
        }, 'Join meeting'))
      : el('div.ring-act',
        el('button.ring-no', {
          type: 'button',
          onclick: () => { const h = handlers; hide(); h?.onCancel?.(request); },
        }, 'Cancel'),
        el('div.ring-waiting' + (phase === 'confirmed' ? '.ok' : ''),
          el('span.ring-dots', el('i'), el('i'), el('i')),
          el('span', phase === 'confirmed' ? `Waiting for ${first} to start…` : 'Waiting for an answer…')));

  /* ── whose screen this is ─────────────────────────────────────────────
     A layer that has taken the whole window without saying who it belongs to
     is the thing people close on reflex. The card said the caller's name and
     nothing about the product, on a white panel any site could have drawn,
     and the founder it was shown to read it as something going wrong in the
     page rather than as their own marketplace ringing them.

     So the mark goes at the top, above the name, on the mark's own ground.
     Two lines of nine-point type is all it takes, and it is the difference
     between a browser dialog and a phone call from somewhere you trust. */
  const brand = el('div.ring-brand',
    el('span.mark', 'V'),
    el('b', 'ValWithProof'),
    el('i'),
    el('span', 'Instant session'));

  return el('div.ringcard',
    el('div.ring-top',
      brand,
      el('div.ring-who',
        el('span.ring-face', initialsOf(theirs)),
        el('div.ring-whotext',
          el('div.ring-name', theirs || 'Someone'),
          el('div.ring-what', kind === 'incoming'
            ? 'wants to meet right now'
            : phase === 'waiting'
              ? 'is being asked to confirm'
              : phase === 'confirmed'
                ? `will start in ${startMins} min`
                : 'started the meeting')))),
    el('div.ring-body',
      request.goal ? el('p.ring-goal', request.goal) : null,
      phase === 'confirmed'
        ? el('div.ring-status', { role: 'status' }, el('b', 'Confirmed'),
          ` — ${first} said they can start in ${startMins} min`)
        : phase === 'started'
          ? el('div.ring-status.go', { role: 'status' }, el('b', 'Started'),
            ` — ${first} has opened the room`)
          : null,
      el('div.ring-meta',
        el('span.ring-money', money),
        clock
          ? el('span.ring-left', clock, el('small', kind === 'incoming'
            ? 'left to answer'
            : phase === 'confirmed' ? 'until they start' : 'left to answer'))
          : null),
      actions),
    /* An escape hatch that is not an answer. Closing the card must not
       silently decline somebody — the request stays live, it stays in the
       bell, and the clock keeps running. */
    kind === 'incoming'
      ? el('button.ring-dismiss', {
        type: 'button',
        title: 'Hide this — the request stays in your notifications',
        onclick: () => hide(),
      }, 'Hide')
      : null);
}

/* ── a SCHEDULED session ringing ───────────────────────────────────────
   The mentor pressed "Join Google Meet" on a booked session and is in the
   room. Same card, same clock, its own words: Join meeting opens Meet. */
function sessionCard(ring, handlers) {
  const who = ring.mentorName || 'Your mentor';
  const first = String(who).split(' ')[0];
  const mins = Number(ring.sessionMins) || 45;
  const clock = el('span.ring-clock', mmss((ring.ringUntil ?? 0) - Date.now()));
  return el('div.ringcard',
    el('div.ring-top',
      el('div.ring-brand', el('span.mark', 'V'), el('b', 'ValWithProof'), el('i'), el('span', 'Scheduled session')),
      el('div.ring-who',
        el('span.ring-face', initialsOf(who)),
        el('div.ring-whotext',
          el('div.ring-name', who),
          el('div.ring-what', 'is calling you into your session')))),
    el('div.ring-body',
      ring.topic ? el('p.ring-goal', ring.topic) : null,
      el('div.ring-status.go', { role: 'status' }, el('b', 'Started'),
        ` — ${first} is waiting in Google Meet`),
      el('div.ring-meta',
        el('span.ring-money', `${mins} min · booked session`),
        el('span.ring-left', clock, el('small', 'ringing'))),
      el('div.ring-act',
        el('button.ring-no', { type: 'button', onclick: () => { const h = handlers; hide(); h?.onLater?.(ring); } }, 'Later'),
        el('button.ring-yes', { type: 'button', onclick: () => { const h = handlers; hide(); h?.onJoin?.(ring); } }, 'Join meeting'))));
}

/* ── the founder CALLING the mentor into a scheduled session ───────────
   Join meeting → "Join now". Rings the mentor, says "Waiting for <mentor>…",
   and opens Google Meet the moment the mentor joins. Polls the ring every
   2s; the mentor's answer also arrives on the live stream. */
let calling = null;
export function showSessionCalling(ring, { onRingAgain } = {}) {
  if (!ring?.id) return;
  stopCalling();
  const l = ensureLayer();
  let r = ring;
  const who = r.mentorName || 'Your mentor';
  const first = String(who).split(' ')[0];
  const node = el('div.ringcard');
  const openMeet = () => {
    const w = window.open(r.meetUrl, '_blank');
    if (w) { try { w.opener = null; } catch { /* fine */ } return true; }
    try { window.top.location.href = r.meetUrl; } catch { window.location.href = r.meetUrl; }
    return false;
  };
  const paint = () => {
    const status = r.status === 'ringing' && Date.now() > r.ringUntil ? 'missed' : r.status;
    const what = { ringing: 'is being called into your session', joined: 'joined the meeting',
      later: 'is on their way', missed: 'has not answered yet' }[status] || '';
    const left = Math.max(0, (r.ringUntil ?? 0) - Date.now());
    clear(node);
    node.append(
      el('div.ring-top',
        el('div.ring-brand', el('span.mark', 'V'), el('b', 'ValWithProof'), el('i'), el('span', 'Scheduled session')),
        el('div.ring-who',
          el('span.ring-face', { style: status === 'ringing' ? '' : 'animation:none' }, initialsOf(who)),
          el('div.ring-whotext', el('div.ring-name', who), el('div.ring-what', what)))),
      el('div.ring-body',
        r.topic ? el('p.ring-goal', r.topic) : null,
        status === 'ringing'
          ? el('div.ring-waiting', { role: 'status', style: 'margin-bottom:16px' },
              el('span.ring-dots', el('i'), el('i'), el('i')), el('span', `Waiting for ${first} to join…`))
          : status === 'joined'
            ? el('div.ring-status.go', { role: 'status' }, el('b', `${first} joined.`), ' Opening Google Meet…')
            : status === 'later'
              ? el('div.ring-status', { role: 'status' }, el('b', `${first} is on their way.`), ' They pressed Later.')
              : el('div.ring-status', { role: 'status' }, el('b', 'No answer yet.'), ` ${first} may be away — ring again or go in and wait.`),
        el('div.ring-meta',
          el('span.ring-money', `${Number(r.sessionMins) || 45} min · Google Meet opens as soon as ${first} joins`),
          status === 'ringing'
            ? el('span.ring-left', el('span.ring-clock', { class: left < 30000 ? 'urgent' : '' }, mmss(left)), el('small', 'ringing'))
            : null),
        el('div.ring-act',
          el('button.ring-no', { type: 'button', onclick: () => stopCalling() }, status === 'joined' ? 'Close' : 'Hide'),
          (status === 'missed' || status === 'later')
            ? el('button.ring-yes', { type: 'button', onclick: () => { stopCalling(); onRingAgain?.(r); } }, `Ring ${first} again`)
            : el('button.ring-yes', { type: 'button', onclick: () => { openMeet(); stopCalling(); } }, 'Open Google Meet ↗'))));
    if (status === 'joined' && !calling?.opening) {
      calling.opening = setTimeout(() => { openMeet(); stopCalling(); }, 1200);
    }
  };
  hide();
  mount(l, node);
  l.hidden = false;
  document.body.classList.add('ringing');
  calling = { node, opening: null, tick: null, poll: null, set: (x) => { if (x && x.bookingId === r.bookingId) { r = x; paint(); } } };
  paint();
  calling.tick = setInterval(paint, 500);
  calling.poll = setInterval(async () => {
    try {
      const res = await fetch(`/api/session-ring/${encodeURIComponent(r.bookingId)}`, { credentials: 'same-origin', cache: 'no-store' });
      const out = await res.json();
      if (out?.ring) calling?.set(out.ring);
    } catch { /* next tick */ }
  }, 2000);
}
export function updateSessionCalling(ring) { calling?.set(ring); }
function stopCalling() {
  if (!calling) return;
  clearInterval(calling.tick); clearInterval(calling.poll); clearTimeout(calling.opening);
  calling = null;
  if (layer) { layer.hidden = true; clear(layer); }
  document.body.classList.remove('ringing');
}

/** Ring the founder into a scheduled session. Idempotent per ring id. */
export function showSession(ring, handlers) {
  if (!ring?.id || (ring.ringUntil ?? 0) <= Date.now()) return;
  if (showing(ring.id)) return;
  const l = ensureLayer();
  const node = sessionCard(ring, handlers);
  current = { kind: 'session', request: ring, handlers: { onExpire: handlers?.onMissed }, node };
  mount(l, node);
  l.hidden = false;
  document.body.classList.add('ringing');
  node.querySelector('.ring-yes')?.focus?.();
  retick();
}

function show(kind, request, handlers) {
  if (!request?.id) return;
  /* Already gone. Showing a card with 0:00 on it and two live buttons is
     offering something the server will refuse. A started meeting has no
     clock and is never "gone" this way. */
  const deadline = deadlineOf(kind, request);
  if (deadline !== null && deadline <= Date.now()) return;

  const l = ensureLayer();
  const node = card(kind, request, handlers);
  current = { kind, request, handlers, node };
  mount(l, node);
  l.hidden = false;
  /* Stops the page behind from scrolling under the call. */
  document.body.classList.add('ringing');
  /* Focus the card so a keyboard lands somewhere sensible, and Escape hides
     rather than answers. */
  node.querySelector('.ring-yes')?.focus?.();
  retick();
}

/**
 * The same request moved on (confirmed, started): redraw the card in place,
 * keeping its handlers. Does nothing unless that request is on screen.
 */
export function update(request) {
  if (!request?.id || !current || current.request.id !== request.id) return false;
  show(current.kind, { ...current.request, ...request }, current.handlers);
  return true;
}

/** Somebody is calling this person. */
export const showIncoming = (request, handlers) => show('incoming', request, handlers);

/**
 * This person is asking somebody. `withName` is who they are asking — the
 * request row does not always carry the other side's name in the shape the
 * caller has it. Handlers: onCancel, onExpire(request), onJoin(request).
 */
export const showOutgoing = (request, handlers) => show('outgoing', request, handlers);

/* Escape hides the card without answering — see the Hide button. */
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && current) hide();
});

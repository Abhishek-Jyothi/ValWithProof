/* ─────────────────────────────────────────────────────────────────────────
   The ring.

   An instant meeting is a phone call between two people who are both at a
   screen right now, and it was surfaced as a badge on a bell. A badge is
   correct for "somebody replied to your thread" and wrong for this: the
   window to answer is three minutes, the person on the other end is sitting
   there watching a spinner, and a founder looking at another tab — or at this
   one, but not at the top-right corner of it — missed the call entirely and
   never knew it had happened.

   That is not a small miss. It is the whole feature: a mentor pressed Ring,
   nothing visible happened anywhere, and both people concluded the product
   was broken.

   So a ring takes the screen. One layer, two states:

     incoming   somebody is calling. Who, what about, how long is left, and
                two buttons. Nothing else on the page is reachable.
     outgoing   you are calling. Who, how long is left, and Cancel — so the
                caller has a visible thing that is happening rather than a
                toast that scrolled away.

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
  tick = setInterval(() => {
    const left = (current.request.expiresAt ?? 0) - Date.now();
    const clock = current.node?.querySelector('.ring-clock');
    if (clock) {
      clock.textContent = mmss(left);
      clock.classList.toggle('urgent', left < 45000);
    }
    if (left <= 0) {
      const { handlers } = current;
      hide();
      handlers?.onExpire?.();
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
  const money = kind === 'incoming'
    ? (request.initiator === 'mentor'
      ? `${mins} min · free — they are offering the time`
      : `${mins} min${request.priceInr ? ` · ₹${Number(request.priceInr).toLocaleString('en-IN')} already paid` : ''}`)
    : `${mins} min · if they cannot take it you are refunded in full`;

  const clock = el('span.ring-clock', mmss((request.expiresAt ?? 0) - Date.now()));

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
    : el('div.ring-act',
      el('button.ring-no', {
        type: 'button',
        onclick: () => { const h = handlers; hide(); h?.onCancel?.(request); },
      }, 'Cancel'),
      el('div.ring-waiting',
        el('span.ring-dots', el('i'), el('i'), el('i')),
        el('span', 'Ringing…')));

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
            : 'is being rung right now')))),
    el('div.ring-body',
      request.goal ? el('p.ring-goal', request.goal) : null,
      el('div.ring-meta',
        el('span.ring-money', money),
        el('span.ring-left', clock, el('small', 'left to answer'))),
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

function show(kind, request, handlers) {
  if (!request?.id) return;
  /* Already gone. Showing a card with 0:00 on it and two live buttons is
     offering something the server will refuse. */
  if ((request.expiresAt ?? 0) <= Date.now()) return;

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

/** Somebody is calling this person. */
export const showIncoming = (request, handlers) => show('incoming', request, handlers);

/**
 * This person is calling somebody. `withName` is who they are ringing —
 * the request row does not always carry the other side's name in the shape
 * the caller has it.
 */
export const showOutgoing = (request, handlers) => show('outgoing', request, handlers);

/* Escape hides the card without answering — see the Hide button. */
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && current) hide();
});

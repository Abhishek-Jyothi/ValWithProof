/* ─────────────────────────────────────────────────────────────────────────
   The bell.

   One place in the chrome where everything that happened while you were
   looking elsewhere collects: an instant meeting somebody is waiting on right
   now, a booking confirmed, a message, a meeting about to start.

   ── why it swings ────────────────────────────────────────────────────────

   Motion here is state, not decoration. A founder is in a task — reading a
   profile, writing a brief — and the one thing that must interrupt them is
   somebody sitting at a screen waiting three minutes for an answer. A badge
   that silently changes from 2 to 3 in the corner of the eye does not do
   that, and neither does a generic pulse: a pulse says "look at me", where a
   swing says "a bell rang".

   So it is a real damped oscillation — big first swing, each one smaller,
   settling to rest — and the clapper lags the body the way a clapper does.
   That is the difference between an animation and a thing that moved.

   It fires ONLY for the kinds the gateway marks `ring: true`, which today is
   an instant meeting request and a meeting about to start. Everything else
   lands quietly and the count moves. See KINDS in gateway/notifications.js
   for why almost nothing is allowed to make a noise.

   ── the tone ─────────────────────────────────────────────────────────────

   Two notes, a fifth apart, once. WebAudio rather than an audio file: nothing
   to ship, nothing to 404, and it cannot start before the person has
   interacted with the page — which is exactly the browser behaviour we want
   for something that makes a sound.

   Throttled hard. A burst of three arriving together is one event to a person
   in a room, and three overlapping tones is the noise that gets a product
   muted forever.
   ───────────────────────────────────────────────────────────────────────── */

import { el, svg, mount, clear } from './dom.js';
/* Namespaced `callLayer`, not `ring`: mountBell already has a local `ring()`
   — the chime and the bell swing — and inside that function it wins, so a
   module imported under the same name would resolve to it and every call
   here would be a TypeError at the one moment it matters. */
import * as callLayer from './ring.js';
import { followOutgoing, openMeet, preopenTab } from './call.js';
import { toast } from './ui.js';


/* ── getting into the room ────────────────────────────────────────────────
   The meeting room is a TOP-LEVEL document at /meeting. This app is framed
   by the shell at /f/experts, so `window.location` in here is the FRAME:
   pointing it at the room drops a whole meeting — video panel, chat, files —
   inside a pane with a sidebar and a "Reload" chip around it, at whatever
   height the frame happens to be.

   That is what "Join now did nothing" actually was. Something did happen; it
   happened inside a box the founder was not looking at.

   So the navigation goes to the top document. Same origin — the shell frames
   this app from the gateway itself — so touching `window.top.location` is
   allowed. The catch is for the one case where it is not (a parent we do not
   own), and there a new tab is the honest fallback: the room opens either
   way, which is the promise. */
function enterRoom(meetingId, _role, tab) {
  /* Google Meet directly — the workspace no longer opens on join. */
  return openMeet(meetingId, tab);
}

/* ══════════════════════════════════════════════════════════════════════════
   Icons.

   Drawn, one stroke weight, one corner treatment — not glyphs. An emoji in a
   notification row renders as a different picture on every platform and at a
   weight nobody chose; these are the product's own drawing at 1.75px, the
   same as the rest of the chrome.
   ══════════════════════════════════════════════════════════════════════════ */

const stroke = (...d) => svg('svg', {
  viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
  'stroke-width': '1.75', 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
  'aria-hidden': 'true', focusable: 'false',
}, ...d.map((p) => svg('path', { d: p })));

export const ICONS = {
  bolt: () => stroke('M13 2 4.5 13.5H11l-1 8.5 8.5-11.5H12l1-8.5z'),
  calendar: () => stroke('M8 2v3M16 2v3', 'M3.5 9.5h17', 'M4.5 5h15a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z'),
  check: () => stroke('M20.5 6.5 9.5 17.5 3.5 11.5'),
  x: () => stroke('M18 6 6 18M6 6l12 12'),
  clock: () => stroke('M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z', 'M12 7.5V12l3 2'),
  message: () => stroke('M20.5 12a8.5 8.5 0 0 1-12.3 7.6L3.5 21l1.4-4.7A8.5 8.5 0 1 1 20.5 12z'),
  /* A camera, for the moment somebody walks into the room. Deliberately not
     the bolt — an instant REQUEST and an arrival in a booked meeting are two
     different events, and a panel that draws them the same way makes the
     reader open both to find out which is which. */
  video: () => stroke('M3.5 6.5h11a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z', 'm15.5 10.5 5-3v9l-5-3z'),
  lock: () => stroke('M7.5 10.5V7.5a4.5 4.5 0 0 1 9 0v3', 'M5.5 10.5h13a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1z'),
  spark: () => stroke('M12 3v4M12 17v4M3 12h4M17 12h4', 'M12 8.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z'),
  dot: () => stroke('M12 8.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7z'),
};

/**
 * The bell, as two independently-swinging parts.
 *
 * The body and the clapper are separate groups so the clapper can lag — a
 * bell whose contents move in lockstep with its shell reads as a picture
 * being rotated, which is what it would be. The lag is the whole tell.
 */
function bellIcon() {
  const body = svg('g', { class: 'bell-body' },
    svg('path', {
      d: 'M18.5 16.5V11a6.5 6.5 0 1 0-13 0v5.5L4 18.5h16l-1.5-2z',
      fill: 'none', stroke: 'currentColor', 'stroke-width': '1.75',
      'stroke-linejoin': 'round',
    }),
    svg('path', {
      d: 'M12 2.2v2.3',
      stroke: 'currentColor', 'stroke-width': '1.75', 'stroke-linecap': 'round',
    }));

  const clapper = svg('g', { class: 'bell-clapper' },
    svg('path', {
      d: 'M9.8 18.5a2.2 2.2 0 0 0 4.4 0',
      fill: 'none', stroke: 'currentColor', 'stroke-width': '1.75',
      'stroke-linecap': 'round',
    }));

  return svg('svg', {
    viewBox: '0 0 24 24', class: 'bell-svg',
    'aria-hidden': 'true', focusable: 'false',
  }, body, clapper);
}

/* ══════════════════════════════════════════════════════════════════════════
   The tone.
   ══════════════════════════════════════════════════════════════════════════ */

let audioCtx = null;
let lastToneAt = 0;

/* Two arrivals inside this window are one event to the person hearing it. */
const TONE_GAP_MS = 3000;

/**
 * Two short notes, a fifth apart, once.
 *
 * A phone ring is insistent because it has to survive a pocket; this only has
 * to be noticed by somebody already looking at a screen, so it says its piece
 * and stops. Anything longer is a thing people learn to switch off.
 *
 * Every failure path is silent by design: a browser that refuses to make a
 * sound has not broken anything, and a notification that arrives without its
 * tone is still a notification.
 */
export function playTone({ force = false } = {}) {
  const now = Date.now();
  if (!force && now - lastToneAt < TONE_GAP_MS) return false;
  if (muted()) return false;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    const ctx = audioCtx || (audioCtx = new Ctx());
    if (ctx.state === 'suspended') ctx.resume();

    [[660, 0], [990, 0.18]].forEach(([hz, offset]) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = hz;
      const t = ctx.currentTime + offset;
      /* Ramped rather than switched. A gain that jumps from 0 to full is a
         click before it is a note, and the click is the part people hear. */
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.34);
    });
    lastToneAt = now;
    return true;
  } catch {
    return false;   // a browser that will not make a sound is not an error
  }
}

/* Muting is a preference, so it outlives the tab. Wrapped because a browser
   with site data blocked throws on the property access itself. */
const MUTE_KEY = 'vwp.bell.muted';
export function muted() {
  try { return localStorage.getItem(MUTE_KEY) === '1'; } catch { return false; }
}
function setMuted(on) {
  try { localStorage.setItem(MUTE_KEY, on ? '1' : '0'); } catch { /* nothing to do */ }
}

/* ══════════════════════════════════════════════════════════════════════════
   The component.
   ══════════════════════════════════════════════════════════════════════════ */

const fmtAgo = (ms) => {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
};

const mmss = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * Build and mount the bell into `host`.
 *
 * Returns { destroy, refresh, ring } — `ring` exists so the UI test can make
 * it ring without inventing a notification on the server, and so a developer
 * can check the animation without waiting for somebody to call them.
 */
export function mountBell(host, {
  /* Where the answer buttons send an instant request. Both consoles use the
     same two endpoints; only the role differs, and the gateway reads that
     from the session rather than from anything sent here. */
  onNavigate = () => {},
  pollMs = 45000,
} = {}) {
  let items = [];
  let unread = 0;
  let invites = [];            // live instant requests addressed to me
  let open = false;
  let loading = true;
  let failed = null;
  let busy = null;             // request id currently being answered

  const badge = el('span.bell-badge', { hidden: true });
  const icon = bellIcon();
  const button = el('button.bell-btn', {
    type: 'button',
    'aria-haspopup': 'dialog',
    'aria-expanded': 'false',
    'aria-label': 'Notifications',
    onclick: () => setOpen(!open),
  }, icon, badge);

  const panel = el('div.bell-pop', {
    role: 'dialog',
    'aria-label': 'Notifications',
    hidden: true,
  });

  const root = el('div.bell', button, panel);
  mount(host, root);

  /* ── the swing ──────────────────────────────────────────────────────────
     Restarted rather than queued. Two notifications a second apart should
     look like the bell was struck twice, which means the second strike
     interrupts the first swing — exactly what removing and re-adding the
     class does once a reflow has been forced between them. */
  let ringTimer = null;
  function ring({ sound = true } = {}) {
    root.classList.remove('ringing');
    void root.offsetWidth;                       // force the restart
    root.classList.add('ringing');
    clearTimeout(ringTimer);
    ringTimer = setTimeout(() => root.classList.remove('ringing'), 1400);
    if (sound) playTone();
  }

  /* ── data ───────────────────────────────────────────────────────────── */

  async function load({ quiet = false } = {}) {
    if (!quiet) loading = true;
    try {
      const [feed, live] = await Promise.all([
        getJSON('/api/notifications?limit=40'),
        getJSON('/api/instant/state'),
      ]);
      /* Both endpoints are absent when this app is opened standalone on its
         own port, where there is no gateway and no account. That is not an
         error state to report — there is genuinely nothing to notify about —
         so the bell simply does not appear. */
      if (feed === null && live === null) { root.remove(); return; }
      items = feed?.items ?? [];
      unread = feed?.unread ?? 0;
      invites = live?.incoming ?? [];
      /* A tab opened, restored, or woken mid-call learns about it here rather
         than from the stream, and it must take the screen the same way — the
         whole point is that a ring is not something you have to go looking
         for. Idempotent: offerCall does nothing if that call is already up. */
      getJSON('/api/session-ring/mine').then((d) => { if (d?.ring) offerSession(d.ring); }).catch(() => {});
      if (invites.length) offerCall(invites[0]);
      /* And the other direction: a request this founder made that is still
         waiting for a confirm, or confirmed and waiting for the start, comes
         back on a reload rather than vanishing with the tab it was made in. */
      else {
        const mine = (live?.outgoing ?? []).find((r) => r.initiator !== 'mentor'
          && ['waiting', 'confirmed'].includes(callLayer.phaseOf(r)));
        if (mine) followOutgoing(mine);
      }
      failed = null;
    } catch (err) {
      failed = err.message || 'Could not load notifications.';
    } finally {
      loading = false;
      paint();
    }
  }

  async function getJSON(path) {
    const res = await fetch(path, { credentials: 'same-origin', cache: 'no-store' });
    if (res.status === 404 || res.status === 401) return null;
    if (!res.ok) throw new Error(`Request failed (${res.status})`);
    return res.json();
  }

  async function post(path, body) {
    const res = await fetch(path, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body ?? {}),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || data.error || `Request failed (${res.status})`);
    return data;
  }

  /* ── live ───────────────────────────────────────────────────────────── */

  let es = null;
  try {
    es = new EventSource('/api/live');
    es.addEventListener('notification', (e) => {
      let row = null;
      try { row = JSON.parse(e.data); } catch { return; }
      /* Upsert rather than append: the gateway dedupes on its side too, and a
         row that replaced an earlier one carries the same id. Two copies of
         one conversation in the panel would be this client disagreeing with
         the server about what it was told. */
      items = [row, ...items.filter((n) => n.id !== row.id)].slice(0, 40);
      unread = items.filter((n) => !n.read).length;
      if (row.ring) ring();
      paint();
    });
    /* An instant request needs the live row, not just the notification: it
       carries the expiry the countdown reads and the ids the buttons post to. */
    const onInvite = (e) => {
      let r = null;
      try { r = JSON.parse(e.data); } catch { return; }
      invites = [r, ...invites.filter((x) => x.id !== r.id)];
      ring();
      paint();
      offerCall(r);
    };
    es.addEventListener('instant-invite', onInvite);
    es.addEventListener('instant-request', onInvite);
    const drop = (e) => {
      let r = null;
      try { r = JSON.parse(e.data); } catch { return; }
      invites = invites.filter((x) => x.id !== r.id);
      callLayer.hide(r.id);
      paint();
    };
    es.addEventListener('instant-cancelled', drop);
    /* A mentor pressed "Join Google Meet" on a booked session. */
    es.addEventListener('session-ring', (e) => {
      let r = null;
      try { r = JSON.parse(e.data); } catch { return; }
      if (r?.from === 'founder') { callLayer.updateSessionCalling(r); return; }
      if (r?.status === 'ringing') { offerSession(r); ring(); }
    });
    /* ── news about something THIS founder asked for ─────────────────────
       `instant-update` is published to the ASKER, so one arriving here means
       this founder made the request and it has moved on:

         confirmed  the card turns into "Confirmed — waiting for <mentor> to
                    start", with the start clock
         started    the card offers Join meeting, and the bell rings — the
                    founder joins by their own click, never before the
                    mentor has opened the room
         anything else is an ending, said rather than followed. */
    es.addEventListener('instant-update', (e) => {
      let r = null;
      try { r = JSON.parse(e.data); } catch { return; }
      invites = invites.filter((x) => x.id !== r.id);
      paint();
      const phase = callLayer.phaseOf(r);
      if (r.initiator !== 'mentor' && (phase === 'confirmed' || phase === 'started')) {
        followOutgoing(r);
        if (phase === 'started') ring();
        return;
      }
      /* A mentor's own (older) invitation that this founder accepted. */
      if (phase === 'started' && r.meetingId) {
        followOutgoing(r, { withName: r.mentorName });
        ring();
        return;
      }
      callLayer.hide(r.id);
      const them = String(r.mentorName || 'They').split(' ')[0];
      const money = r.priceInr ? 'you have been refunded in full' : 'nothing was charged';
      if (r.status === 'declined') {
        toast(r.endReason === 'suspended'
          ? `${them} is no longer available — ${money}.`
          : `${them} can’t join right now — ${money}.`);
      } else if (r.status === 'expired') {
        toast(r.endReason === 'not_started'
          ? `${them} did not start the meeting in time — ${money}.`
          : `${them} did not confirm in time — ${money}.`);
      } else if (r.status === 'cancelled' && r.endReason !== 'withdrawn') {
        toast(`${them} is no longer available — ${money}.`);
      } else if (r.status === 'cancelled') {
        toast(`${them} can’t start the meeting after all — ${money}.`);
      }
    });
  } catch { /* no EventSource — the poll below covers it, slower */ }

  const poll = setInterval(() => load({ quiet: true }), pollMs);

  /* An invitation expires in three minutes and the panel shows the countdown,
     so it has to tick — but only while somebody is looking at it. A timer
     repainting a closed popover is work nobody can see. */
  let tick = null;
  function retick() {
    clearInterval(tick);
    tick = null;
    if (!open || !invites.length) return;
    tick = setInterval(() => {
      const before = invites.length;
      invites = invites.filter((r) => (r.expiresAt ?? 0) > Date.now());
      if (invites.length !== before) paint(); else paintCountdowns();
    }, 1000);
  }

  /* ── open / close ───────────────────────────────────────────────────── */

  function setOpen(next, { restoreFocus = false } = {}) {
    open = next;

    /* Focus moves BEFORE the panel is hidden, and that order is the whole
       reason this is not one line.

       Hiding an element that contains the focused node makes the browser
       reset focus to <body> — and it does that as its own step, after the
       synchronous handler that hid it. So `panel.hidden = true;
       button.focus()` puts focus on the button and then loses it a moment
       later, and somebody who pressed Escape is left with focus nowhere,
       tabbing from the top of the document again.

       Focusing first means the focused node is already outside the panel when
       it disappears, so there is nothing for the browser to fix up. */
    if (!open && restoreFocus) button.focus();

    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    root.classList.toggle('on', open);
    if (open) {
      position();
      markRead();
      panel.querySelector('.bell-pop-body')?.focus?.();
    }
    retick();
    paint();
  }

  /* Fixed, and positioned from the button's own rectangle.
     `position: fixed` because the topbar this lives in is a flex row inside a
     sticky header — an absolutely positioned popover in there is clipped by
     the first ancestor with a scroll or an overflow, and the topbar has both
     on narrow screens. Fixed escapes all of it. */
  function position() {
    const r = button.getBoundingClientRect();
    const width = Math.min(392, window.innerWidth - 16);
    /* Right-aligned to the button, then pulled back inside the viewport —
       on a narrow screen the bell sits near the edge and the panel is wider
       than the space to its right. */
    const right = Math.max(8, Math.min(window.innerWidth - r.right, window.innerWidth - width - 8));
    panel.style.width = `${width}px`;
    panel.style.top = `${Math.round(r.bottom + 8)}px`;
    panel.style.right = `${Math.round(right)}px`;
  }

  /**
   * Click-away, and it has to ask `composedPath` rather than `contains`.
   *
   * The panel repaints on click — pressing Decline sets `busy` and calls
   * paint(), which replaces the panel's whole subtree including the button
   * that was just pressed. The click then finishes bubbling to `document`,
   * where `e.target` is now a DETACHED node: `root.contains(e.target)` is
   * false, the handler concludes the click was outside the bell, and the
   * panel closes itself the moment you use it.
   *
   * That produced two symptoms that looked unrelated — a declined invitation
   * still sitting in the panel (paint() returns early while closed, so the
   * DOM kept the stale card) and Escape not restoring focus (the panel was
   * already closed, so the Escape handler did nothing).
   *
   * `composedPath()` is the fix rather than a workaround: the path is
   * captured when the event is dispatched, so it lists the ancestors the
   * click actually travelled through whether or not they are still in the
   * document a moment later.
   */
  const onDocClick = (e) => {
    if (!open) return;
    const path = typeof e.composedPath === 'function' ? e.composedPath() : null;
    const inside = path ? path.includes(root) : root.contains(e.target);
    if (!inside) setOpen(false);
  };
  /* Escape returns focus; a click away does not. Somebody who pressed Escape
     is navigating by keyboard and needs somewhere to be, and somebody who
     clicked into the page has already chosen where they are going. */
  const onKey = (e) => { if (e.key === 'Escape' && open) setOpen(false, { restoreFocus: true }); };
  const onResize = () => { if (open) position(); };
  document.addEventListener('click', onDocClick);
  document.addEventListener('keydown', onKey);
  window.addEventListener('resize', onResize);

  async function markRead() {
    if (!unread) return;
    const had = unread;
    unread = 0;
    items = items.map((n) => ({ ...n, read: true }));
    paint();
    try { await post('/api/notifications/read', { all: true }); } catch {
      /* Put the number back rather than silently claiming it was cleared. */
      unread = had;
      paint();
    }
  }

  /* ── the call itself ─────────────────────────────────────────────────
     A ring used to be a badge and a chime, and the card to answer it lived
     inside a popover the founder had to think to open. Inside three minutes,
     with the person on the other end watching a spinner, that is a call
     nobody answers: the mentor rang, the founder saw a dot appear somewhere
     in the corner, and both of them concluded the product had done nothing.

     So the call takes the screen. The bell keeps its card — a request that is
     hidden, or that arrived while the tab was in the background, is still
     answerable from there — but the layer is what a person actually meets.

     Idempotent on purpose: the same request arrives from the stream and from
     the next poll, and putting it up twice would restart the clock and steal
     focus back off the button somebody was reaching for. */
  function offerCall(r) {
    if (!r?.id || callLayer.showing(r.id)) return;
    if ((r.expiresAt ?? 0) <= Date.now()) return;
    callLayer.showIncoming(r, {
      onAccept: (req) => answer(req, 'accept'),
      onDecline: (req) => answer(req, 'decline'),
      /* Nobody answered. The gateway has already expired the row and refunded
         whoever paid — this is only the screen catching up, and it says so
         rather than leaving a dead card up. */
      onExpire: () => {
        invites = invites.filter((x) => x.id !== r.id);
        paint();
        toast('The call rang out.');
      },
    });
  }

  /* ── answering an instant request ───────────────────────────────────── */

  function offerSession(r) {
    /* Inside the founder app the shell rings (on every page); the frame only
       rings when Experts is opened on its own. */
    if (window.top !== window.self) return;
    if (!r?.id || callLayer.showing(r.id)) return;
    const tell = (answer) => fetch(`/api/session-ring/${encodeURIComponent(r.bookingId)}/answer`, {
      method: 'POST', credentials: 'same-origin',
      headers: { 'content-type': 'application/json' }, body: JSON.stringify({ answer }),
    }).catch(() => {});
    callLayer.showSession(r, {
      onJoin: (x) => {
        /* Straight into Google Meet, inside the click so no popup blocker stops it. */
        /* No 'noopener' in the features string: with it window.open returns
           null even on success and the fallback below would fire too. */
        const w = window.open(x.meetUrl, '_blank');
        if (w) { try { w.opener = null; } catch { /* cross-origin */ } }
        else { try { window.top.location.href = x.meetUrl; } catch { window.location.href = x.meetUrl; } }
        tell('joined');
      },
      onLater: () => { tell('later'); toast('We told them you are on your way — the Meet link is in Join meeting.'); },
      onMissed: () => toast('Missed the call — your Meet link is in Join meeting.'),
    });
  }

  async function answer(r, how) {
    busy = r.id;
    paint();
    const tab = how === 'accept' ? preopenTab() : null;
    try {
      const out = await post(`/api/instant/${encodeURIComponent(r.id)}/${how}`);
      invites = invites.filter((x) => x.id !== r.id);
      callLayer.hide(r.id);
      if (how === 'accept' && out.meetingId) {
        const role = r.initiator === 'mentor' ? 'founder' : 'mentor';
        enterRoom(out.meetingId, role, tab);
        return;
      }
      try { tab?.close(); } catch { /* nothing to open */ }
      /* The panel stays open. Declining one invitation is not a reason to
         close the list — there may be another one behind it, and closing was
         also hiding the repaint, so the card that had just been declined was
         still sitting in the panel the next time it was opened until a poll
         caught up. */
      toast('Declined — they have been told.');
    } catch (err) {
      try { tab?.close(); } catch { /* already gone */ }
      /* The answer did not land — the window closed, or the network went. The
         card comes down either way: leaving a live-looking Join button over a
         request the server has already refused is worse than saying so. */
      callLayer.hide(r.id);
      toast(err.message);
    } finally {
      busy = null;
      paint();
    }
  }

  /* ── paint ──────────────────────────────────────────────────────────── */

  function paintCountdowns() {
    for (const node of panel.querySelectorAll('[data-expires]')) {
      const left = Number(node.dataset.expires) - Date.now();
      node.textContent = mmss(left);
      node.classList.toggle('urgent', left < 45000);
    }
  }

  function paint() {
    badge.hidden = unread === 0;
    badge.textContent = unread > 9 ? '9+' : String(unread);
    button.setAttribute('aria-label',
      unread ? `Notifications, ${unread} unread` : 'Notifications');
    root.classList.toggle('has-unread', unread > 0);
    if (!open) return;

    mount(panel,
      el('div.bell-pop-hd',
        el('b', 'Notifications'),
        el('button.bell-mute', {
          type: 'button',
          class: muted() ? 'off' : '',
          title: muted() ? 'Sound is off — turn it on' : 'Sound is on — turn it off',
          'aria-pressed': muted() ? 'true' : 'false',
          onclick: (e) => { e.stopPropagation(); setMuted(!muted()); paint(); },
        }, muted() ? 'Sound off' : 'Sound on')),
      el('div.bell-pop-body', { tabindex: '-1' },
        invites.length ? el('div.bell-live', invites.map(inviteCard)) : null,
        failed ? el('div.bell-msg.bad', failed) : null,
        loading ? skeleton()
          : items.length ? items.map(row)
          : invites.length ? null
          : empty()));
    paintCountdowns();
  }

  /* An instant request is not a notification, it is a question with a clock on
     it — so it sits above the list with its own answer buttons rather than
     being a row you have to click through to act on. Three minutes is not long
     enough for a second navigation. */
  function inviteCard(r) {
    const theirs = r.initiator === 'mentor' ? r.mentorName : r.founderName;
    const sub = r.initiator === 'mentor'
      ? `${r.sessionMins} min · free, they are offering`
      : `${r.sessionMins} min${r.priceInr ? ` · ₹${r.priceInr.toLocaleString('en-IN')} paid` : ''}`;
    const working = busy === r.id;

    return el('div.bell-invite', { key: r.id },
      el('div.bell-invite-hd',
        el('span.bell-invite-ic', ICONS.bolt()),
        el('div', { style: { minWidth: 0 } },
          el('b', `${theirs} wants to meet now`),
          el('span.bell-invite-sub', sub)),
        el('span.bell-invite-left', { dataset: { expires: String(r.expiresAt ?? 0) } }, '')),
      r.goal ? el('p.bell-invite-goal', r.goal) : null,
      el('div.bell-invite-act',
        el('button.bell-yes', {
          type: 'button', disabled: working,
          onclick: () => answer(r, 'accept'),
        }, working ? 'Joining…' : 'Join now'),
        el('button.bell-no', {
          type: 'button', disabled: working,
          onclick: () => answer(r, 'decline'),
        }, 'Not now')));
  }

  function row(n) {
    const draw = ICONS[n.icon] ?? ICONS.dot;
    const go = () => {
      setOpen(false);
      if (n.href) onNavigate(n.href);
    };
    return el('button.bell-row', {
      key: n.id, type: 'button',
      class: n.read ? '' : 'fresh',
      onclick: go,
    },
      el('span.bell-row-ic', { class: `k-${n.kind}` }, draw()),
      el('span.bell-row-txt',
        el('b', n.title),
        n.body ? el('span', n.body) : null),
      el('span.bell-row-at', fmtAgo(n.at)));
  }

  /* Skeletons rather than a spinner: the panel has a known shape, and three
     grey rows say "a list is coming" where a spinner says "something is
     happening somewhere". */
  const skeleton = () => el('div.bell-skel',
    [0, 1, 2].map((i) => el('div.bell-skel-row', { key: i },
      el('span.bell-skel-ic'),
      el('span.bell-skel-l',
        el('i', { style: { width: `${72 - i * 12}%` } }),
        el('i', { style: { width: `${52 - i * 8}%` } })))));

  /* An empty state that says what will land here, not "nothing yet". */
  const empty = () => el('div.bell-empty',
    el('span.bell-empty-ic', ICONS.bolt()),
    el('b', 'Nothing waiting'),
    el('span', 'Meeting requests, confirmations and new messages arrive here — '
      + 'and the bell rings when somebody needs you now.'));

  load();

  return {
    ring,
    refresh: () => load({ quiet: true }),
    destroy() {
      clearInterval(poll);
      clearInterval(tick);
      clearTimeout(ringTimer);
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      try { es && es.close(); } catch { /* already gone */ }
      clear(host);
    },
  };
}

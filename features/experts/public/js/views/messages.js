/* Messages — the founder's half of the founder ↔ mentor inbox.

   The threads come from the product gateway now, not from this app's own
   store. The reason is in gateway.js and is worth the one line here: the
   local collection is keyed on mentorId with no founder on it, so with real
   founder accounts every founder shared one conversation — and the mentor
   console, which is served by the gateway, could not read it at all. One
   store, visible to both people, is the only shape in which a reply works.

   Everything else about this view is the same: a list of people, one
   conversation, full history, no caps. */

import { el, mount } from '../dom.js';
import { icon } from '../icons.js';
import { state, refresh, mentorById } from '../store.js';
import { portrait } from '../portrait.js';
import { timeAgo, empty, attachmentChip } from '../format.js';
import { toast } from '../ui.js';
import { navigate, onLeave, viewToken, isStale } from '../router.js';
import { withPayment } from '../pay.js';
import { inboxAvailable, markRead, openThread, sendMessage, subscribeLive } from '../gateway.js';

/* The founder closed the payment sheet. Not an error and not an empty state —
   the conversation is there and has a price on it, and this says which. */
const paywallNote = (mentorId) => empty('lock', 'This mentor charges for their time.',
  el('div',
    el('div.help', { style: { maxWidth: '430px', margin: '0 auto 12px' } },
      'Messaging is part of a session with them rather than a separate thing to buy: ',
      'pay once and the conversation stays open, before the meeting and after it.'),
    el('button.btn.p', { onclick: () => navigate(`/mentor/${mentorId}`) },
      'See their profile & price')));

/* One live subscription for the app, not one per paint. `messagesView` runs
   again on every render and an EventSource opened here would otherwise leak
   a connection each time.

   It is also dropped on the way out. It was not, and the consequence was the
   same bug Browse had by a different road: the callback calls render(), and
   render() mounts into #view — so a message arriving while the founder was
   reading My meetings replaced that page with the inbox. A live connection
   that outlives its view is a view that repaints itself from off screen. */
let unsubscribe = null;
let liveFor = null;

/* Kept between paints of the inbox (see render()). */
const ui = { q: '', filter: 'all', showPane: false };

/* "11:42", "Yesterday", "Mon", "12 Sep" — a list scans by recency, and "29d
   ago" says less than the date does. */
function shortWhen(at) {
  const d = new Date(at); if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 86400000);
  if (diff === 0) return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (diff === 1) return 'Yesterday';
  if (diff < 7) return d.toLocaleDateString([], { weekday: 'short' });
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
}
function dayLabel(at) {
  const d = new Date(at); if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
}
const clock = (at) => { const d = new Date(at); return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };

/* The conversation as it should be READ: a day divider when the date
   changes, a run of identical product notices ("Meeting requested ·
   Advisory" seven times over) folded into one line with a count, and
   consecutive messages from the same side drawn as one group. */
function streamItems(msgs) {
  const out = [];
  let lastDay = '';
  for (let i = 0; i < msgs.length; i++) {
    const x = msgs[i];
    const dl = x.at ? dayLabel(x.at) : '';
    if (dl && dl !== lastDay) { out.push({ kind: 'day', label: dl }); lastDay = dl; }
    if (x.from === 'system') {
      const prev = out[out.length - 1];
      if (prev && prev.kind === 'sys' && prev.text === x.text) { prev.n += 1; prev.at = x.at; continue; }
      out.push({ kind: 'sys', text: x.text, n: 1, at: x.at });
      continue;
    }
    const prev = out[out.length - 1];
    const cont = prev && prev.kind === 'msg' && prev.x.from === x.from
      && x.at && prev.x.at && (new Date(x.at) - new Date(prev.x.at)) < 5 * 60000;
    if (prev && cont) prev.tail = false;
    out.push({ kind: 'msg', x, cont: Boolean(cont), tail: true });
  }
  return out;
}

export function messagesView(root, mentorId) {
  const token = viewToken();
  /* Read off `state` on every paint — refresh() swaps in new arrays, so
     anything captured in a local goes stale after the first send. */
  const threads = () => state.threads;

  /* The route still names a MENTOR, because that is what the founder clicked
     and what a bookmark should keep working for. Threads are addressed by
     their own id internally; this is the one place the two meet. */
  const fromRoute = mentorId ? threads().find(t => t.mentorId === mentorId) : null;
  let selected = fromRoute?.id ?? threads()[0]?.id ?? null;

  /* Arriving at /messages/<mentor> for somebody there is no thread with yet —
     "Message mentor" on a booking card, or a link from a profile. Open one
     and come back, rather than silently showing a different conversation
     than the one that was asked for. */
  if (mentorId && !fromRoute && inboxAvailable() !== false) {
    withPayment(() => openThread(mentorId))
      .then(t => {
        /* Opening a thread is two round trips, and with a payment sheet in
           between it can be a good deal longer — the founder may well be
           somewhere else by the time it finishes. */
        if (isStale(token)) return;
        if (t?.cancelled) {
          return mount(root,
            el('h1', 'Messages'),
            paywallNote(mentorId));
        }
        if (t) return refresh().then(() => { if (!isStale(token)) messagesView(root, mentorId); });
      })
      .catch(err => { if (!isStale(token)) toast(err.message); });
    return mount(root, el('h1', 'Messages'), el('p.sub', 'Opening the conversation…'));
  }

  if (inboxAvailable() === false) {
    return mount(root,
      el('h1', 'Messages'),
      empty('message', 'Messages need the product shell.',
        el('div.help', { style: { maxWidth: '420px', margin: '0 auto' } },
          'A conversation belongs to your founder account, and this app is open on its own ',
          'rather than inside ValWithProof. Open Experts from the product sidebar to read ',
          'and reply to your mentors.')));
  }

  if (!threads().length) {
    return mount(root,
      el('h1', 'Messages'),
      el('p.sub', 'Direct conversations with your mentors — before the meeting to share context, ',
        'after it to follow up.'),
      empty('message', 'No conversations yet.',
        el('div',
          el('div.help', { style: { maxWidth: '400px', margin: '0 auto 12px' } },
            'Message a mentor from their profile, or request a meeting — either one opens a ',
            'conversation they can reply to.'),
          el('button.btn.p', { onclick: () => navigate('/match') }, 'Find a mentor'))));
  }

  /* Live. Re-render on anything the gateway says touched a thread; the
     refresh is what actually brings the new message in. */
  if (liveFor !== 'messages') {
    if (unsubscribe) unsubscribe();
    unsubscribe = subscribeLive(() => {
      /* Off screen means off. Without this the inbox paints itself over
         whatever the founder navigated to. */
      if (isStale(token)) return;
      refresh().then(() => { if (!isStale(token)) render(); }).catch(() => {});
    });
    liveFor = 'messages';
  }

  onLeave(() => {
    if (unsubscribe) unsubscribe();
    unsubscribe = null;
    liveFor = null;
  });

  render();

  /* ── inbox state that survives a repaint ──────────────────────────────
     The search box and the All/Unread filter live outside render(), and the
     list is painted into its own box, so typing in the search does not
     rebuild (and blur) the field. `showPane` is the phone layout's one bit:
     list or conversation, never both squeezed side by side. */
  function render() {
    const unread = threads().reduce((n, t) => n + (t.unread || 0), 0);
    mount(root,
      el('div.ib-head',
        el('div',
          el('h1', 'Inbox'),
          el('p.sub', 'Your conversations with mentors — share context before a meeting, follow up after it.')),
        unread ? el('span.ib-count', `${unread} unread`) : null),
      el('div', { class: `ib${ui.showPane ? ' show-pane' : ''}` }, threadList(), pane()));
    scrollToEnd();
  }

  function threadList() {
    const listBox = el('div.ib-list', { role: 'listbox', 'aria-label': 'Conversations' });
    const search = el('input.ib-search', {
      type: 'search', placeholder: 'Search conversations…', value: ui.q,
      'aria-label': 'Search conversations',
      oninput: (e) => { ui.q = e.target.value; paintList(); },
    });
    const tab = (key, label) => el('button', {
      class: `ib-tab${ui.filter === key ? ' on' : ''}`,
      onclick: () => { ui.filter = key; render(); },
    }, label);

    function paintList() {
      const q = ui.q.trim().toLowerCase();
      const rows = threads().filter((t) => {
        if (ui.filter === 'unread' && !t.unread) return false;
        if (!q) return true;
        const m = mentorById(t.mentorId);
        return [m?.name, t.withName, m?.company, m?.occupation, t.lastMessage?.text]
          .filter(Boolean).some((v) => String(v).toLowerCase().includes(q));
      });
      mount(listBox, rows.length ? rows.map(row) : el('div.ib-none',
        ui.filter === 'unread' && !q ? 'You are all caught up.' : 'No conversation matches.'));
    }

    function row(t) {
      const m = mentorById(t.mentorId);
      const last = t.lastMessage;
      const name = m?.name ?? t.withName ?? 'Mentor';
      const preview = last
        ? `${last.from === 'founder' ? 'You: ' : ''}${last.text || ((last.files ?? []).length ? 'Sent an attachment' : '')}`
        : 'No messages yet';
      return el('button.ib-row', {
        class: [t.id === selected ? 'on' : '', t.unread ? 'unread' : ''].filter(Boolean).join(' '),
        role: 'option', 'aria-selected': String(t.id === selected),
        onclick: async () => {
          selected = t.id;
          ui.showPane = true;
          if (t.unread) { await markRead(t.id); await refresh().catch(() => {}); }
          navigate(`/messages/${t.mentorId}`, { silent: true });
          render();
        },
      },
        el('span.ib-av', m ? portrait(m, { size: 44, round: true }) : portrait({ name }, { size: 44, round: true })),
        el('span.ib-rowmain',
          el('span.ib-rowtop',
            el('b.ib-nm', name),
            last?.at ? el('span.ib-when', shortWhen(last.at)) : null),
          el('span.ib-rowbot',
            el('span.ib-pv', preview),
            t.closed ? el('span.ib-lock', { title: 'Closed when the session ended' }, icon('lock', 13)) : null,
            t.unread ? el('span.ib-badge', t.unread) : null)));
    }

    paintList();
    return el('aside.card.ib-side',
      el('div.ib-tools', search, el('div.ib-tabs', tab('all', 'All'), tab('unread', 'Unread'))),
      listBox);
  }

  function pane() {
    const thread = threads().find(t => t.id === selected);
    if (!thread) return el('div.card', el('div.empty', icon('message', 28), 'Pick a conversation.'));

    const m = mentorById(thread.mentorId);
    /* A conversation lasts as long as the arrangement behind it. The gateway
       decides when that is over — 45 minutes after the last booked session,
       the same grace the meeting link gets — and says so on the thread; this
       view does not work it out for itself, because the server is the half
       that can actually refuse a message. See pairClosure in gateway/server.js. */
    const closed = thread.closed === true;
    /* Only sessions that are still ahead of them. A booking whose hour has
       gone has no room to offer, and a strip saying "this meeting has ended"
       above a closed conversation is the same fact printed twice. */
    const live = state.bookings.filter(b =>
      b.mentorId === thread.mentorId
      && ['pending', 'confirmed'].includes(b.status)
      && b.ended !== true);

    const box = el('textarea', {
      placeholder: `Message ${(m?.name ?? thread.withName ?? 'your mentor').split(' ')[0]}…`,
      rows: 1,
      onkeydown: e => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
      },
      /* Grows with what is typed, up to about six lines, then scrolls. */
      oninput: e => { const t = e.target; t.style.height = 'auto'; t.style.height = `${Math.min(t.scrollHeight, 150)}px`; },
    });
    const sendBtn = el('button.btn.p', { onclick: send }, 'Send');

    /* ── attachments ──────────────────────────────────────────────────────
       A founder sending a mentor their deck, their traction sheet or a
       screenshot of the funnel is most of what this conversation is for, and
       until now the only way to do it was to paste a link to somewhere else.

       `pending` holds files that are already ON the server — uploaded when
       they were chosen, not when Send is pressed, so a 20 MB deck is going up
       while the covering note is still being typed. `staged` is where the tray
       is drawn, kept outside render() so a re-render mid-upload does not lose
       it. */
    const A = window.VWPAttach;
    let pending = [];
    let uploading = '';
    const tray = el('div.tray', { style: { display: 'none' } });
    const clip = A ? el('button.clip', {
      title: 'Attach an image, PDF, deck or document',
      onclick: async () => { const chosen = await A.pick(); if (chosen.length) take(chosen); },
    }, icon('clip', 17)) : null;

    function paintTray() {
      if (!pending.length && !uploading) { tray.style.display = 'none'; mount(tray); return; }
      tray.style.display = '';
      mount(tray,
        pending.map(f => {
          const d = A.describe(f.kind);
          return el('span.trayitem',
            f.inline
              ? el('img.trayimg', { src: A.urlFor(f, { inline: true }), alt: '' })
              : el('span.trayico', { style: { background: d.tint } }, d.icon),
            el('span.trayname', { title: f.name }, f.name),
            el('span.traysz', A.humanSize(f.size)),
            el('button.trayx', {
              onclick: () => { pending = pending.filter(x => x.id !== f.id); paintTray(); },
            }, '✕'));
        }),
        uploading ? el('span.trayitem.busy', el('span.spin.sm'), ' ', uploading) : null);
    }

    async function take(list) {
      if (!A) return;
      const room = A.MAX_PER_MESSAGE - pending.length;
      if (room <= 0) { toast(`Up to ${A.MAX_PER_MESSAGE} files per message.`); return; }
      uploading = 'Uploading…'; paintTray();
      const out = await A.upload(Array.prototype.slice.call(list).slice(0, room), {
        onProgress: (done, total, name) => {
          uploading = total > 1
            ? `Uploading ${Math.min(done + 1, total)} of ${total}${name ? ` · ${name}` : ''}…`
            : 'Uploading…';
          paintTray();
        },
      });
      uploading = '';
      pending = pending.concat(out.files);
      /* Every refusal, named. "Some files failed" is not something anybody can
         act on; "deck.pptx is 31 MB — the limit is 25 MB" is. */
      out.failed.forEach(f => toast(`${f.name} — ${f.error}`));
      paintTray();
    }

    async function send() {
      const text = box.value.trim();
      const outgoing = pending;
      /* An attachment on its own is a message. Requiring a covering note to
         send a deck is how "here" becomes the covering note. */
      if (!text && !outgoing.length) return;
      box.value = '';
      pending = []; paintTray();
      sendBtn.disabled = true;
      try {
        await sendMessage(thread.id, text, outgoing);
        await refresh();
        render();
      } catch (err) {
        toast(err.message);
        box.value = text;          // never silently eat what somebody typed
        pending = outgoing; paintTray();   // nor what they attached
      } finally { sendBtn.disabled = false; }
    }

    return el('div.card',
      el('div.panehd',
        el('button.ib-back', { 'aria-label': 'Back to conversations',
          onclick: () => { ui.showPane = false; render(); } }, '←'),
        m ? portrait(m, { size: 40, round: true }) : null,
        el('div', { style: { flex: 1, minWidth: 0 } },
          el('div.ttl', m?.name ?? thread.withName ?? 'Mentor'),
          el('div.meta', m ? [m.occupation, m.company, m.tz].filter(Boolean).join(' · ') : 'Conversation')),
        closed ? el('span.ib-chip.off', 'Closed')
          : live.some((b) => b.status === 'confirmed') ? el('span.ib-chip.ok', 'Session booked')
          : live.length ? el('span.ib-chip', 'Awaiting confirmation') : null,
        m ? el('button.btn.sm', { onclick: () => navigate(`/mentor/${m.id}`) }, 'View profile') : null),

      /* The strip above the conversation. It offers whichever of the two links
         is real: the mentor's Google Meet room once they have set one, and the
         workspace otherwise — never a Join button pointing at nothing. A
         missing link is also worth saying here specifically, because the
         founder is already looking at the box they would use to ask about it. */
      live.length ? el('div.pad', { style: { paddingBottom: 0 } }, live.map(b => {
        const confirmed = b.status === 'confirmed';
        /* An ended meeting has no door. `ended` is set by the gateway the
           moment either side closes the room, and the link is withheld
           server-side as well — this is the second of the two, not the only
           one. */
        const ended = b.ended === true || b.status === 'done' || b.status === 'cancelled';
        const joinable = confirmed && !ended && Boolean(b.meetUrl);
        return el('div.meetbox', { class: joinable ? '' : 'pending-meet',
          style: { marginTop: 0, marginBottom: '10px' } },
          el('span.gmk', icon('video', 15)),
          el('div', { style: { flex: 1, minWidth: '150px' } },
            el('div', { style: { fontSize: '12.5px', fontWeight: 700 } }, b.topic),
            el('div', { class: joinable ? 'meetlink' : 'ib-meetstate' }, ended
              ? 'This meeting has ended'
              : joinable
                ? b.meetUrl.replace(/^https:\/\//, '')
                : confirmed ? 'Waiting on their Google Meet link' : 'Awaiting confirmation')),
          confirmed ? el('a.btn.sm', { href: b.roomUrl, target: '_top' }, ended ? 'Notes & files' : 'Workspace') : null,
          joinable
            ? el('a.btn.sm.meet', { href: b.meetUrl, target: '_blank', rel: 'noopener noreferrer' },
                'Join Google Meet ↗')
            : null);
      })) : null,

      el('div.stream.ib-stream', { id: 'stream' },
        thread.msgs.length ? null : el('div.ib-hello',
          el('span.ib-hello-ic', icon('message', 22)),
          el('b', `Start the conversation with ${(m?.name ?? thread.withName ?? 'your mentor').split(' ')[0]}`),
          el('span', 'Share your idea, what you want from the session, or a deck — they see it before you meet.')),
        /* `from` is a SIDE, not a person: 'founder' is me, 'mentor' is them,
           'system' is the product. */
        streamItems(thread.msgs).map((it) => {
          if (it.kind === 'day') return el('div.ib-day', el('span', it.label));
          if (it.kind === 'sys') return el('div.ib-sys',
            el('span', it.text, it.n > 1 ? el('b.ib-times', ` ×${it.n}`) : null,
              it.at ? el('i', ` · ${clock(it.at)}`) : null));
          const x = it.x;
          const mine = x.from === 'founder';
          return el('div', {
            class: `bub ${mine ? 'me' : 'them'}${it.cont ? ' cont' : ''}${it.tail ? ' tail' : ''}`
              + (!x.text && (x.files ?? []).length ? ' filesonly' : ''),
          },
            x.text,
            (x.files ?? []).length
              ? el('div', { class: `fchips ${mine ? 'mine' : ''}` }, x.files.map(attachmentChip))
              : null,
            it.tail ? el('div.stamp', { title: x.at ? new Date(x.at).toLocaleString() : '' }, clock(x.at) || timeAgo(x.at)) : null);
        })),

      closed ? null : tray,
      closed
        /* Read-only, and it says which of the two things that could mean:
           the session is over, not that anything was taken away. The way
           back is a booking, so the way back is the button. */
        ? el('div.sendrow.closedrow',
            el('span.closedrow-ico', icon('lock', 17)),
            el('div.closedrow-main',
              el('div.closedrow-line', 'This conversation closed when your session ended'),
              el('div.help', thread.closedAt
                ? `Closed ${timeAgo(thread.closedAt)}. Everything here stays readable — booking another meeting opens it again.`
                : 'Everything here stays readable — booking another meeting opens it again.')),
            m ? el('button.btn.p', { onclick: () => navigate(`/mentor/${m.id}`) },
                  `Book ${m.name.split(' ')[0]} again`) : null)
        : el('div.ib-compose',
            el('div.sendrow', clip, box, sendBtn),
            el('div.ib-hint', 'Enter to send · Shift + Enter for a new line')));
  }

  function scrollToEnd() {
    const s = document.getElementById('stream');
    if (s) s.scrollTop = s.scrollHeight;
  }
}

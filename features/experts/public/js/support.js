/* ─────────────────────────────────────────────────────────────────────────
   Support — the FAQ, and the ticket it escalates into.

   What this was: a keyword FAQ with an "Escalate to admin" button that called
   `api.escalate()`, which POSTed to this app's own `/api/tickets`, got an id
   back, printed it, and ended there. Nothing read that collection. There was
   no admin console, no queue, no notification and no way to reply. The
   sentence "a person will pick it up" was addressed to nobody.

   What it is now: the FAQ still answers first, because most of these questions
   have one correct answer and making somebody wait for a human to type it is
   worse service rather than better. But escalating POSTs to the gateway's
   /api/support, lands in data/support.json, appears in the admin console
   immediately, and the administrator's reply comes back into this same window.

   ── why the gateway and not this app ─────────────────────────────────────

   The same reason the inbox moved there (see js/gateway.js): the admin console
   is a document served by the gateway and cannot read this app's private
   store, so the half of the product that has to answer had no way to see what
   was asked. Tickets follow the threads.

   Standalone on its own port there is no gateway and no founder account, so
   there is nothing to attach a ticket to. The FAQ still works; escalation says
   so plainly rather than failing at the moment somebody needs help.
   ───────────────────────────────────────────────────────────────────────── */

import { el, mount, clear } from './dom.js';
import { icon } from './icons.js';
import { toast } from './ui.js';

const KB = [
  { k: ['credit', 'refund', 'escrow', 'money', 'charge', 'cost', 'price', 'free', 'pay'],
    a: 'Each mentor sets their own price in rupees, and many list sessions as free. You see the exact total — the mentor\'s price plus the platform fee, itemised — before you confirm anything. There is no wallet, no credits and no balance to top up. Cancel far enough ahead and you are refunded.' },
  { k: ['currency', 'dollar', 'usd', 'euro', 'pound', 'exchange', 'convert'],
    a: 'A mentor may list their usual range in the currency they quote in — dollars, euros, dirhams. That range is a guide to what they charge. The booking itself is always charged and settled in rupees, at the single price shown on their profile before you confirm.' },
  { k: ['unlock', 'investor', 'pitch', 'lock'],
    a: 'Investor Pitch is open to everyone and has its own entry in the sidebar, below Experts. Register your idea, attach your validation report, and it goes to matched investors — your contact details stay hidden until you approve a meeting.' },
  { k: ['pdf', 'upload', 'report', 'file', 'attach', 'deck', 'ppt', 'document', 'photo', 'image', 'screenshot'],
    a: 'You can attach images, PDFs, presentations, Word and Excel documents to any message — to a mentor, in the meeting room, or to a support ticket. Drag them in, paste a screenshot, or use the paperclip. Images go up to 8 MB and documents to 25 MB, six per message.' },
  { k: ['two line', '2 line', 'description', 'idea line'],
    a: 'The idea description is exactly two lines, 95 characters each. Line one is what it does and who for; line two is the proof and what you are raising.' },
  { k: ['meet', 'google', 'video', 'link', 'join', 'call'],
    a: 'Meetings run on Google Meet, in the mentor\'s own room. The link is on the meeting card and inside the conversation once the mentor confirms a slot. It opens in a second tab — Google Meet cannot be embedded — while the chat, files and notes stay here in the product.' },
  { k: ['chat', 'message', 'dm', 'conversation'],
    a: 'Every mentor you book gets a conversation in Messages, and you can message any mentor from their profile before booking. Full history, no message or character caps, and you can attach files.' },
  { k: ['complete', 'completed', 'finish', 'release'],
    a: 'Because meetings run on Google Meet, you confirm completion yourself. Hit Mark completed on the meeting card — that closes the meeting and opens the rating form.' },
  { k: ['tier', 'expensive', 'pricing', 'promoted', 'sponsored', 'advert'],
    a: 'The tier on a profile is verified experience, not a price: Associate, Practitioner, Senior, Expert, Principal. Verified company revenue above $10M moves a mentor up one band. Nobody sets their own tier, and nobody can pay for placement — promoted listings do not exist in this product.' },
  { k: ['verify', 'verification', 'trust', 'background', 'safe'],
    a: 'Every mentor passes government ID, LinkedIn and company checks plus references before going live. Completion rate, on-time rate and 12-month cancellations are public on every profile.' },
  { k: ['match', 'recommend', 'rank', 'score', 'fit'],
    a: 'Your brief runs through our analysis pipeline, which infers domain, stage and market from the text, then scores every mentor on skill match, domain, experience, session quality, reliability and schedule overlap. The order is the score — no part of it is bought.' },
  { k: ['reschedule', 'cancel', 'no show', 'late'],
    a: 'You can cancel any time before the meeting starts, with nothing to lose by doing it. If a mentor cancels a confirmed meeting it counts against the cancellation rate shown on their profile.' },
];

const QUICK = ['How do I join the meeting?', 'What does a mentor cost?',
               'How are mentors verified?', 'Can I send a file?'];

const TOPICS = ['Account & sign-in', 'Payments & refunds', 'Meetings & scheduling',
                'Mentor verification', 'Reports & prototypes', 'Something else'];

/* The gateway, over the product's own origin. Same shape as js/gateway.js and
   for the same reason: rooted at `/` rather than at this app's mount point,
   because these are the gateway's routes and not this app's. */
async function call(method, path, body) {
  let res;
  try {
    res = await fetch(path, {
      method,
      credentials: 'same-origin',
      cache: method === 'GET' ? 'no-store' : 'default',
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the support service.');
  }
  if (res.status === 404) { const e = new Error('Support is not available here.'); e.absent = true; throw e; }
  if (res.status === 401) { const e = new Error('Sign in to open a support ticket.'); e.auth = true; throw e; }
  const text = await res.text();
  let data = null;
  if (text) { try { data = JSON.parse(text); } catch { /* not JSON */ } }
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data;
}

const A = () => window.VWPAttach;

function fileChip(f) {
  const a = A();
  if (!a) return null;
  const d = a.describe(f.kind);
  return f.inline
    ? el('a.fchip.img', { href: a.urlFor(f), target: '_blank', rel: 'noopener noreferrer' },
        el('img', { src: a.urlFor(f, { inline: true }), alt: f.name, loading: 'lazy' }),
        el('span.fchip-cap', f.name))
    : el('a.fchip.doc', { href: a.urlFor(f), target: '_blank', rel: 'noopener noreferrer' },
        el('span.fchip-ico', { style: { background: d.tint } }, d.icon),
        el('span.fchip-meta',
          el('span.fchip-name', f.name),
          el('span.fchip-sub', `${d.label} · ${a.humanSize(f.size)} · download`)));
}

export function mountSupport() {
  const openBtn = document.getElementById('support-open');
  const root = document.getElementById('support-root');
  if (!openBtn || !root) return;

  /* Tickets outlive the window. Held out here rather than inside render() so
     that closing the panel and reopening it does not lose the conversation,
     and so the unread count on the button stays current while it is shut. */
  let tickets = [];
  const unread = () => tickets.reduce((n, t) => n + (t.unread || 0), 0);

  function paintBadge() {
    clear(openBtn);
    openBtn.append('Support');
    const n = unread();
    if (n > 0) openBtn.append(el('span.fabdot', String(n)));
  }

  async function loadTickets() {
    try {
      const d = await call('GET', '/api/support');
      tickets = d?.tickets ?? [];
    } catch {
      /* No gateway, or signed out. Neither is worth a toast — the FAQ half of
         this window works without either, and the escalation path says so at
         the moment it is used rather than on every poll. */
      tickets = [];
    }
    paintBadge();
    return tickets;
  }

  /* Watching for a reply while the window is closed. An answer that only
     appears once you think to look for it arrives late for no reason. */
  loadTickets();
  setInterval(loadTickets, 30000);
  try {
    const live = new EventSource('/api/live');
    live.addEventListener('support-message', loadTickets);
    live.addEventListener('support-status', loadTickets);
  } catch { /* the poll covers it */ }

  openBtn.onclick = () => { openBtn.classList.add('hidden'); render(); };

  function close() { clear(root); openBtn.classList.remove('hidden'); paintBadge(); }

  function render() {
    let pane = 'chat';              // 'chat' | 'list' | a ticket id
    let misses = 0;
    let pending = [];               // uploaded and staged, not yet sent
    let uploading = '';
    let sending = false;
    let topic = TOPICS[TOPICS.length - 1];
    let liveHere = null;

    const msgs = [{ r: 'bot', t: "Hi — ValWithProof support. Ask me about mentors, meetings, files or payments. If I can't answer it, I'll open a ticket with a real administrator and the reply comes back here." }];

    const body = el('div.cwb');
    const shell = el('div.chatwin');
    const input = el('input', {
      placeholder: 'Type your question…',
      onkeydown: e => { if (e.key === 'Enter') submit(); },
    });

    function closeAll() {
      try { liveHere && liveHere.close(); } catch { /* already gone */ }
      close();
    }

    /* ── attachments ───────────────────────────────────────────────────── */
    async function take(list) {
      const a = A();
      if (!a) { toast('Attachments are unavailable here.'); return; }
      const room = a.MAX_PER_MESSAGE - pending.length;
      if (room <= 0) { toast(`Up to ${a.MAX_PER_MESSAGE} files at a time.`); return; }
      uploading = 'Uploading…'; paint();
      const out = await a.upload(Array.prototype.slice.call(list).slice(0, room), {
        onProgress: (done, total) => {
          uploading = total > 1 ? `Uploading ${Math.min(done + 1, total)} of ${total}…` : 'Uploading…';
          paint();
        },
      });
      uploading = '';
      pending = pending.concat(out.files);
      out.failed.forEach(f => toast(`${f.name} — ${f.error}`));
      paint();
    }

    const trayNode = () => {
      if (!pending.length && !uploading) return null;
      const a = A();
      return el('div.tray',
        pending.map(f => {
          const d = a ? a.describe(f.kind) : { icon: 'clip', tint: '#0b2545' };
          return el('span.trayitem',
            f.inline
              ? el('img.trayimg', { src: a.urlFor(f, { inline: true }), alt: '' })
              : el('span.trayico', { style: { background: d.tint } }, d.icon),
            el('span.trayname', { title: f.name }, f.name),
            el('button.trayx', {
              onclick: () => { pending = pending.filter(x => x.id !== f.id); paint(); },
            }, '✕'));
        }),
        uploading ? el('span.trayitem.busy', el('span.spin.sm'), ' ', uploading) : null);
    };

    const clipBtn = () => el('button.clip.sm', {
      disabled: Boolean(uploading),
      title: 'Attach an image, PDF, deck or document',
      onclick: async () => {
        const a = A(); if (!a) return;
        const chosen = await a.pick();
        if (chosen.length) take(chosen);
      },
    }, icon('clip', 17));

    /* ── the FAQ ───────────────────────────────────────────────────────── */
    function ask(text) {
      const t = (text ?? '').trim();
      if (!t) return;
      input.value = '';
      msgs.push({ r: 'usr', t });
      paint();
      setTimeout(() => {
        const low = t.toLowerCase();
        const hit = KB.find(k => k.k.some(w => low.includes(w)));
        if (hit) { misses = 0; msgs.push({ r: 'bot', t: hit.a }); }
        else {
          misses += 1;
          msgs.push({ r: 'bot', t: misses >= 2
            ? "I don't have an answer for that one. Open a ticket below and an administrator will pick it up — everything we have said here goes with it."
            : "I'm not sure I follow — try rephrasing, or open a ticket below to reach a person." });
        }
        paint();
      }, 500);
    }

    /* ── escalation ────────────────────────────────────────────────────── */
    async function escalate() {
      if (sending) return;
      const said = msgs.filter(m => m.r === 'usr');
      if (!said.length && !pending.length) {
        msgs.push({ r: 'bot', t: "Tell me what has gone wrong first — even one line — and I'll put it in front of an administrator." });
        paint();
        return;
      }
      sending = true; paint();
      try {
        const d = await call('POST', '/api/support', {
          topic,
          subject: said.length ? said[said.length - 1].t : 'Support request',
          /* The transcript already carries every word of this conversation;
             repeating it as an opening message printed each question twice. */
          text: '',
          files: pending.map(f => ({ id: f.id })),
          transcript: msgs.slice(1).map(m => ({ by: m.r === 'bot' ? 'bot' : 'user', text: m.t })),
        });
        pending = [];
        msgs.push({ r: 'bot', t: `Ticket ${d.ticket.ref} is open with the admin team, with everything above attached. The reply arrives in this window — you do not have to wait here for it.` });
        toast(`Ticket ${d.ticket.ref} opened`);
        await loadTickets();
        pane = d.ticket.id;
      } catch (err) {
        msgs.push({ r: 'bot', t: err.auth
          ? 'Opening a ticket needs an account — sign in and try again. Nothing above is lost.'
          : err.absent
            ? 'Support tickets are only available inside the product. Open ValWithProof from the main app and try again.'
            : `That did not reach the admin team — ${err.message}. Nothing above is lost; try again in a moment.` });
      }
      sending = false;
      paint();
    }

    async function sendReply() {
      const t = input.value.trim();
      const ticket = tickets.find(x => x.id === pane);
      if (!ticket || sending || (!t && !pending.length)) return;
      input.value = '';
      const outgoing = pending;
      pending = []; sending = true; paint();
      try {
        const d = await call('POST', `/api/support/${encodeURIComponent(ticket.id)}/reply`,
          { text: t, files: outgoing.map(f => ({ id: f.id })) });
        tickets = tickets.map(x => (x.id === ticket.id ? d.ticket : x));
      } catch (err) {
        toast(`Not sent — ${err.message}`);
        /* Never eat what somebody typed, or what they attached. The bytes are
           already stored; only the message failed to go. */
        input.value = t; pending = outgoing;
      }
      sending = false;
      paint();
    }

    const submit = () => (pane === 'chat' ? ask(input.value) : sendReply());

    function openTicket(id) {
      pane = id;
      const t = tickets.find(x => x.id === id);
      if (t && t.unread) {
        call('POST', `/api/support/${encodeURIComponent(id)}/read`)
          .then(loadTickets).then(paint).catch(() => {});
      }
      paint();
    }

    /* ── painting ──────────────────────────────────────────────────────── */
    function paint() {
      const ticket = tickets.find(x => x.id === pane) ?? null;
      const n = unread();

      if (pane === 'chat') {
        mount(body, msgs.map(m => el('div', { class: `bmsg ${m.r === 'bot' ? 'bot' : 'usr'}` }, m.t)), trayNode());
      } else if (ticket) {
        mount(body, ticket.msgs.map(m => el('div', {
          class: `bmsg ${m.by === 'admin' ? 'bot admin' : m.by === 'bot' ? 'faq' : 'usr'}`,
        },
          m.by === 'admin' ? el('div.botmark', 'Admin team')
            : m.by === 'bot' ? el('div.botmark', 'FAQ bot') : null,
          m.text,
          (m.files ?? []).length ? el('div.fchips', m.files.map(fileChip)) : null)), trayNode());
      } else {
        mount(body, tickets.length
          ? tickets.map(t => el('button.tkrow', { onclick: () => openTicket(t.id) },
              el('span.tkdot', { style: { background: t.status === 'open' ? 'var(--danger,#b3261e)'
                : t.status === 'pending' ? 'var(--warn,#0b2545)' : 'var(--g600,#0b2545)' } }),
              el('span.tkmain',
                el('span.tkref', t.ref),
                el('span.tksub', t.subject),
                el('span.tkstat', t.status === 'open' ? 'With the admin team'
                  : t.status === 'pending' ? 'They have replied' : 'Resolved')),
              t.unread ? el('span.tkun', String(t.unread)) : null))
          : el('div.bmsg.bot', 'No tickets yet. Ask a question on the other tab — if the answer is not there, opening a ticket puts it in front of an administrator.'));
      }
      body.scrollTop = body.scrollHeight;

      input.placeholder = pane === 'chat' ? 'Type your question…'
        : ticket ? 'Reply to the admin team…' : 'Type your question…';

      mount(shell,
        el('div.cwh',
          icon('life', 18),
          el('div', { style: { flex: 1 } },
            el('div.t', 'ValWithProof Support'),
            el('div.s', pane === 'chat'
              ? 'Answers instantly · opens a real ticket'
              : 'Your tickets with the admin team')),
          el('button.x', { style: { background: 'rgba(255,255,255,.2)', color: '#fff' },
            onclick: closeAll }, '✕')),

        el('div.cwtabs',
          el('button', { class: pane === 'chat' ? 'on' : '', onclick: () => { pane = 'chat'; paint(); } }, 'Ask'),
          el('button', { class: pane !== 'chat' ? 'on' : '', onclick: () => { pane = 'list'; paint(); } },
            'My tickets',
            tickets.length ? el('span.cwcount', String(tickets.length)) : null,
            n > 0 ? el('span.cwcount.red', String(n)) : null)),

        ticket
          ? el('div.tkhead',
              el('button.tkback', { onclick: () => { pane = 'list'; paint(); } }, '← All tickets'),
              el('span.tkref', ticket.ref),
              el('span', { class: `tkbadge ${ticket.status}` }, ticket.status))
          : null,

        body,

        pane === 'chat'
          ? el('div.quick', QUICK.slice(0, 3).map(q => el('button', { onclick: () => ask(q) }, q)))
          : null,
        pane === 'chat'
          ? el('div.escrow',
              el('select.inp.sm', { onchange: e => { topic = e.target.value; } },
                TOPICS.map(t => el('option', { value: t, selected: t === topic }, t))),
              clipBtn(),
              el('button.btn.sm.blk', { disabled: sending, onclick: escalate },
                sending ? 'Opening…' : 'Open a ticket'))
          : null,

        ticket && ticket.status === 'resolved'
          ? el('div.cwnote', 'Marked resolved. Replying reopens it.') : null,

        el('div.cwf', ticket ? clipBtn() : null, input,
          el('button.btn.p.sm', { onclick: submit }, 'Send')));
    }

    mount(root, shell);
    paint();

    /* Drop and paste, over the whole window. */
    const a = A();
    if (a) { a.dropzone(shell, take); a.pasteZone(shell, take); }

    /* A reply arriving while the window is open should land in it. */
    loadTickets().then(paint);
    try {
      liveHere = new EventSource('/api/live');
      const on = () => loadTickets().then(paint);
      liveHere.addEventListener('support-message', on);
      liveHere.addEventListener('support-status', on);
    } catch { /* the outer poll covers it */ }
  }
}

/* ═══════════════════════════════════════════════════════════════════════════
   ValWithProof — app shell.

   Three jobs, and deliberately no more than three:

     1. Own the idea. It is entered once, in the hero, and the gateway holds it.
        Every feature receives it as ?idea= and none of them ask again.

     2. Route. "/app" is the landing page; "/app/:module" frames one feature.
        Both share the same chrome, which is why the sidebar is on the
        marketing page too. "/" is the sign-in door and belongs to a different
        document; the guard in index.html sends you back to it without a role.

     3. Tell the truth about what is running. Each feature is a real process
        being started by the gateway. Framing a Vite server that is still
        bundling shows a blank white rectangle and no explanation, so the
        shell waits, says what it is waiting for, and swaps the frame in the
        moment the feature actually answers.

   This file never reaches into a frame. It decides what URL a feature gets
   and when to show it; the feature does the rest.
   ═══════════════════════════════════════════════════════════════════════════ */

import { mountProfileChip, offerProfileOnce } from './profile.js';
import { mountJourney } from './journey.js';

const $ = (sel) => document.querySelector(sel);

const el = {
  whoami:     $('#whoami'),
  whoRole:    $('#whoRole'),
  signOut:    $('#signOut'),
  home:       $('#home'),
  wrap:       $('#frameWrap'),
  frame:      $('#frame'),
  state:      $('#frameState_'),
  stateInner: $('#frameStateInner'),
  title:      $('#frameTitle'),
  topnav:     $('#topnav'),
  topfeature: $('#topFeature'),
  nav:        $('#nav'),
  view:       $('#view'),
  form:       $('#ideaBox'),
  input:      $('#ideaInput'),
  go:         $('#ideaGo'),
  note:       $('#ideaNote'),
  history:    $('#ideaHistory'),
  ideaList:   $('#ideaList'),
};

let MODULES = [];
let health = null;
let idea = '';
let current = null;    // module id being framed, or null on home
let framedUrl = null;  // what the iframe is actually pointing at

const get = (path) => fetch(path, { cache: 'no-store' }).then((r) => r.json());
const escape = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

/* ── the session ─────────────────────────────────────────────────────────── */
/* The inline guard in the head has already proved a role exists — by the time
   this runs, the only open question is what to call it. */

const SESSION_KEY = 'vwp.session';
const ROLE_NAMES = { founder: 'Founder', mentor: 'Mentor', admin: 'Administrator' };

function readSession() {
  try { return JSON.parse(sessionStorage.getItem(SESSION_KEY)) ?? null; } catch { return null; }
}

/* The person's initials, for the disc on the account button. Two letters at
   most, and one when the name is a single word — "AB" out of "Abhishek" is a
   fragment, not initials. The rest of the product derives them the same way;
   see features/experts/public/js/portrait.js for why nobody is drawn a face. */
function initialsOf(name) {
  const words = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '·';
  const a = Array.from(words[0])[0] ?? '';
  const b = words.length > 1 ? (Array.from(words[words.length - 1])[0] ?? '') : '';
  return (a + b).toUpperCase();
}

function paintSession() {
  const s = readSession();
  if (!s) return;
  const role = ROLE_NAMES[s.role] ?? s.role;
  /* The session marker carries a role, not a name — the name arrives later
     from the profile, if this is a founder. Until then the role is the most
     specific true thing there is to show. */
  el.whoRole.textContent = role;
  $('#whoName').textContent = s.name || role;
  $('#whoNameFull').textContent = s.name || role;
  $('#whoIni').textContent = initialsOf(s.name || role);
  el.whoami.hidden = false;
}

/* Close on a click anywhere else. `details` handles Escape and its own
   summary; it knows nothing about the page behind it, and a menu left hanging
   over the product is covering whatever you opened it to get back to. */
document.addEventListener('click', (e) => {
  if (el.whoami?.open && !el.whoami.contains(e.target)) el.whoami.open = false;
});

el.signOut.addEventListener('click', () => {
  /* The idea is deliberately left alone. It lives in the gateway for the life
     of the process, belongs to the machine rather than to whoever is at it,
     and clearing it here would mean signing out costs you your work. */
  try { sessionStorage.removeItem(SESSION_KEY); } catch { /* nothing to undo */ }
  /* The cookie is the session; sessionStorage is only the role marker. Ending
     one without the other left a founder who had "signed out" still able to
     reach their own bookings by typing the URL. */
  fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' })
    .catch(() => { /* leaving anyway */ })
    .finally(() => location.replace('/'));
});

/* ── the idea ────────────────────────────────────────────────────────────── */

async function saveIdea(text) {
  const res = await fetch('/api/idea', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ idea: text }),
  });
  ({ idea } = await res.json());
  /* Anything already framed is now showing the wrong idea. Drop the pointer so
     the next paint re-frames with the new URL. */
  framedUrl = null;
  await poll();
  /* The row that was just written, or edited, is in the list below. */
  loadIdeas();
  /* And the validation panel above it is now about different words. It owns
     its own state and does its own fetch; this only says that something
     changed, the same way the profile panel is told about a navigation. */
  window.dispatchEvent(new CustomEvent('vwp:idea'));
  return idea;
}

/* ══════════════════════════════════════════════════════ the idea history ══
   What a founder has written, who has read it, and the one switch that
   decides whether a mentor may.

   The switch is per idea and starts off. That is the whole consent model, and
   it is deliberately not an account setting: somebody may want three mentors
   reading the marketplace idea they are stuck on and nobody at all reading
   the one they wrote at 2am.

   Views are people, not page loads — the server counts distinct mentors — so
   "read by 3 mentors" is three mentors and not one who refreshed twice. See
   gateway/ideas.js.                                                        */

let ideaRows = [];
let ideaOffers = [];
const expanded = new Set();
/* Comments under each idea: which threads are open, and what each one holds.
   Loaded when opened, refreshed when a comment arrives on the live stream. */
const talkOpen = new Set();
const talk = new Map();
const attr = (v) => escape(v).replace(/"/g, '&quot;');
const ago = (ms) => {
  const m = Math.floor((Date.now() - ms) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return m + 'm';
  const h = Math.floor(m / 60);
  if (h < 24) return h + 'h';
  return new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};
const initials = (n) => String(n || '·').trim().split(/\s+/).filter(Boolean)
  .map((w) => Array.from(w)[0]).slice(0, 2).join('').toUpperCase() || '·';

async function loadTalk(id) {
  try {
    const r = await fetch('/api/ideas/' + encodeURIComponent(id) + '/comments',
      { cache: 'no-store', credentials: 'same-origin' });
    const d = await r.json().catch(() => ({}));
    talk.set(id, r.ok ? (d.comments || []) : []);
    const row = ideaRows.find((x) => x.id === id);
    if (row && r.ok) row.comments = (d.comments || []).length;
  } catch { talk.set(id, []); }
  paintIdeas();
}

function talkBlock(r) {
  const list = talk.get(r.id);
  const body = list === undefined
    ? '<p class="cm-empty">Loading comments…</p>'
    : list.length === 0
      ? '<p class="cm-empty">' + (r.open
        ? 'No comments yet. Mentors who read this idea can comment here, and you can reply.'
        : 'Open this idea to mentors and those who read it can comment here.') + '</p>'
      : list.map((c) => '<div class="cm-row' + (c.authorRole === 'founder' ? ' f' : '') + '">'
        + (c.photo
          ? '<img class="cm-av" src="' + attr(c.photo) + '" alt="">'
          : '<span class="cm-av">' + escape(initials(c.authorName)) + '</span>')
        + '<div class="cm-b"><div class="cm-h"><b>' + escape(c.authorName) + '</b>'
        + '<span class="cm-role">' + (c.authorRole === 'founder' ? 'You' : 'Mentor') + '</span>'
        + '<span class="cm-t">' + escape(ago(c.createdAt)) + '</span>'
        + (c.mine ? '<button class="cm-del" data-act="cm-del" data-cid="' + attr(c.id) + '" type="button">Delete</button>' : '')
        + '</div><p>' + escape(c.text) + '</p></div></div>').join('');
  return '<div class="cm">' + body
    + '<div class="cm-new"><textarea class="cm-in" rows="2" maxlength="1000" placeholder="'
    + (list && list.some((c) => c.authorRole === 'mentor') ? 'Reply to the mentors…' : 'Add a comment…')
    + '"></textarea><button class="btn btn-primary cm-send" data-act="cm-send" type="button">Comment</button></div></div>';
}

const relative = (ms) => {
  const d = Math.floor((Date.now() - ms) / 86400000);
  if (d <= 0) return 'today';
  if (d === 1) return 'yesterday';
  if (d < 30) return d + ' days ago';
  return new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

async function loadIdeas() {
  let data;
  try { data = await get('/api/ideas'); } catch { return; }
  if (!data || !Array.isArray(data.ideas)) return;
  ideaRows = data.ideas;
  ideaOffers = data.offers ?? [];
  paintIdeas();
}

function offerRow(o, accepted) {
  if (accepted) {
    return '<div class="idea-offer done" data-offer="' + o.id + '">'
      + '<span class="who">You accepted <b>' + escape(o.mentorName) + '</b>&rsquo;s offer on this idea.</span>'
      + '<span class="acts">' + (o.meetingId
        ? '<a class="btn btn-ghost" href="/meeting?id=' + encodeURIComponent(o.meetingId)
          + '&role=founder&home=/app">Open the room</a>'
        : '') + '</span></div>';
  }
  return '<div class="idea-offer" data-offer="' + o.id + '">'
    + '<span class="who"><b>' + escape(o.mentorName) + '</b> offered ' + o.sessionMins
    + ' minutes on this idea &mdash; free.'
    + (o.note ? '<span class="note">' + escape(o.note) + '</span>' : '')
    + '</span><span class="acts">'
    + '<button class="btn btn-ghost" data-act="decline" type="button">No thanks</button>'
    + '<button class="btn btn-primary" data-act="accept" type="button">Accept</button>'
    + '</span></div>';
}

function paintIdeas() {
  if (!el.history) return;
  el.history.hidden = ideaRows.length === 0;
  if (!ideaRows.length) return;

  el.ideaList.innerHTML = ideaRows.map((r) => {
    const offers = ideaOffers.filter((o) => o.ideaId === r.id);
    const live = offers.filter((o) => o.status === 'open');
    const taken = offers.filter((o) => o.status === 'accepted');
    const views = r.open
      ? (r.views
        ? 'Read by <b>' + r.views + '</b> mentor' + (r.views === 1 ? '' : 's')
        : 'Not read yet')
      : 'Private to you';
    return '<article class="idea-row' + (r.open ? ' on' : '')
      + (expanded.has(r.id) ? ' open-text' : '') + '" data-id="' + r.id + '">'
      + '<div class="idea-row-top"><div style="flex:1;min-width:0">'
      + '<h3>' + escape(r.title) + '</h3>'
      + '<span class="idea-when">' + escape(relative(r.updatedAt)) + '</span>'
      + '</div></div>'
      + '<p class="idea-text">' + escape(r.text) + '</p>'
      + '<div class="idea-foot2">'
      + '<label class="idea-switch" title="Only you can turn this on, and only for this idea">'
      + '<input type="checkbox" data-act="open"' + (r.open ? ' checked' : '') + '>'
      + '<span class="track"></span><span class="lbl">Open to mentors</span></label>'
      + '<span class="idea-views">' + views + '</span>'
      /* What has been run over this one. The panel above says it for the
         idea being worked on; this is the only place two ideas can be
         compared, which is the whole reason the history exists. */
      + (r.ran ? '<span class="idea-ran">' + r.ran + ' of 2 run</span>' : '')
      + '<span class="idea-acts">'
      + '<button class="idea-mini" data-act="talk" type="button" aria-expanded="' + talkOpen.has(r.id) + '">'
      + (r.comments ? r.comments + ' comment' + (r.comments === 1 ? '' : 's') : 'Comments') + '</button>'
      + '<button class="idea-mini" data-act="expand" type="button">'
      + (expanded.has(r.id) ? 'Less' : 'Read it') + '</button>'
      + '<button class="idea-mini" data-act="use" type="button">Work on this</button>'
      + '<button class="idea-mini danger" data-act="del" type="button">Delete</button>'
      + '</span></div>'
      + live.map((o) => offerRow(o, false)).join('')
      + taken.map((o) => offerRow(o, true)).join('')
      + (talkOpen.has(r.id) ? talkBlock(r) : '')
      + '</article>';
  }).join('');
}

/* ── a mentor calling the founder into a SCHEDULED session ────────────────
   Lives in the shell, not in the Experts frame, so it rings on every page of
   the founder app. Same look as the instant-session card. */
function wireSessionRing() {
  const css = document.createElement('style');
  css.textContent = `
  .sr-wrap{position:fixed;inset:0;z-index:2000;display:grid;place-items:center;padding:16px;
    background:rgba(0,0,0,.55);backdrop-filter:blur(3px)}
  .sr-card{width:100%;max-width:392px;border-radius:16px;overflow:hidden;background:var(--card,#fff);
    color:var(--card-foreground,#0a0a0a);border:1px solid var(--border,#e5e5e5);box-shadow:0 24px 60px rgba(0,0,0,.3);
    animation:srpop .2s cubic-bezier(.2,.9,.3,1.2);font-family:inherit}
  @keyframes srpop{from{transform:translateY(10px) scale(.97);opacity:0}to{transform:none;opacity:1}}
  .sr-top{background:linear-gradient(140deg,#000 0%,#000 60%,#0f5f5b 100%);color:#fff;padding:16px 24px 24px}
  .sr-brand{display:flex;align-items:center;gap:8px;margin-bottom:16px;font-size:11px;letter-spacing:.1em;text-transform:uppercase}
  .sr-brand .mk{width:20px;height:20px;border-radius:6px;display:grid;place-items:center;background:rgba(255,255,255,.14);color:#16B8B0;font-weight:700;letter-spacing:0}
  .sr-brand b{font-weight:500}.sr-brand i{width:1px;height:11px;background:rgba(255,255,255,.3)}.sr-brand span{color:#16B8B0}
  .sr-who{display:flex;gap:12px;align-items:center}
  .sr-face{width:52px;height:52px;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:18px;
    background:#16B8B0;color:#000;flex:none;animation:srpulse 1.6s ease-in-out infinite}
  @keyframes srpulse{0%,100%{box-shadow:0 0 0 0 rgba(22,184,176,.5)}70%{box-shadow:0 0 0 12px rgba(22,184,176,0)}}
  .sr-name{font-size:18px;font-weight:600;letter-spacing:-.015em}
  .sr-what{font-size:14px;color:rgba(255,255,255,.74);margin-top:4px}
  .sr-body{padding:24px}
  .sr-goal{margin:0 0 14px;padding:12px;border-radius:10px;background:rgba(0,0,0,.045);border:1px solid var(--border,#e5e5e5);font-size:14px;line-height:1.5}
  :root[data-theme="dark"] .sr-goal{background:rgba(255,255,255,.06)}
  .sr-status{padding:10px 12px;border-radius:10px;background:#0a0a0a;color:#fff;font-size:14px;line-height:1.45}
  :root[data-theme="dark"] .sr-status{background:#fafafa;color:#0a0a0a}
  .sr-meta{display:flex;justify-content:space-between;align-items:flex-end;margin-top:16px;font-size:13px;color:var(--muted-foreground,#737373)}
  .sr-clock{font-size:24px;font-weight:700;color:var(--foreground,#0a0a0a);font-variant-numeric:tabular-nums;display:block;text-align:right}
  .sr-clock.urgent{color:#dc2626}.sr-meta small{display:block;text-align:right;font-size:11px}
  .sr-act{display:flex;gap:8px;margin-top:22px}
  .sr-act button{flex:1;height:44px;border-radius:10px;font:inherit;font-size:15px;font-weight:500;cursor:pointer;
    border:1px solid var(--border,#e5e5e5);background:var(--background,#fff);color:var(--foreground,#0a0a0a)}
  .sr-act .sr-yes{flex:1.5;background:#0a0a0a;color:#fff;border-color:#0a0a0a;box-shadow:0 0 0 3px rgba(22,184,176,.35)}
  :root[data-theme="dark"] .sr-act .sr-yes{background:#fafafa;color:#0a0a0a;border-color:#fafafa}
  .sr-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2001;max-width:calc(100vw - 32px);
    padding:10px 16px;border-radius:10px;background:#0a0a0a;color:#fff;font-size:14px;box-shadow:0 8px 24px rgba(0,0,0,.25)}
  @media (prefers-reduced-motion:reduce){.sr-card,.sr-face{animation:none}}`;
  document.head.append(css);

  let shown = null, timer = null;
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const mmss = (ms) => { const t = Math.max(0, Math.round(ms / 1000)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  const close = () => { clearInterval(timer); timer = null; shown?.node.remove(); shown = null; };
  const tell = (r, answer) => fetch('/api/session-ring/' + encodeURIComponent(r.bookingId) + '/answer', {
    method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ answer }),
  }).catch(() => {});
  const say = (msg) => {
    const t = document.createElement('div');
    t.className = 'sr-toast';
    t.setAttribute('role', 'status');
    t.textContent = msg;
    document.body.append(t);
    setTimeout(() => t.remove(), 5000);
  };

  function offer(r) {
    if (!r || r.from === 'founder' || r.status !== 'ringing' || r.ringUntil <= Date.now()) return;
    if (shown && shown.id === r.id) return;
    close();
    const who = r.mentorName || 'Your mentor';
    const first = who.split(' ')[0];
    const ini = who.trim().split(/\s+/).slice(0, 2).map((w) => [...w][0]).join('').toUpperCase();
    const node = document.createElement('div');
    node.className = 'sr-wrap';
    node.setAttribute('role', 'dialog');
    node.setAttribute('aria-modal', 'true');
    node.setAttribute('aria-label', who + ' is calling you into your session');
    node.innerHTML = '<div class="sr-card"><div class="sr-top">'
      + '<div class="sr-brand"><span class="mk">V</span><b>ValWithProof</b><i></i><span>Scheduled session</span></div>'
      + '<div class="sr-who"><span class="sr-face">' + esc(ini) + '</span><div><div class="sr-name">' + esc(who) + '</div>'
      + '<div class="sr-what">is calling you into your session</div></div></div></div>'
      + '<div class="sr-body">' + (r.topic ? '<div class="sr-goal">' + esc(r.topic) + '</div>' : '')
      + '<div class="sr-status" role="status"><b>Started</b> — ' + esc(first) + ' is waiting in Google Meet</div>'
      + '<div class="sr-meta"><span>' + (Number(r.sessionMins) || 45) + ' min · booked session</span>'
      + '<span><span class="sr-clock">' + mmss(r.ringUntil - Date.now()) + '</span><small>ringing</small></span></div>'
      + '<div class="sr-act"><button type="button" class="sr-no">Later</button><button type="button" class="sr-yes">Join meeting</button></div>'
      + '</div></div>';
    document.body.append(node);
    shown = { id: r.id, node };
    node.querySelector('.sr-yes').addEventListener('click', () => {
      /* Straight into Google Meet, inside the click. */
      const w = window.open(r.meetUrl, '_blank');
      if (w) { try { w.opener = null; } catch { /* fine */ } } else { window.location.href = r.meetUrl; }
      tell(r, 'joined');
      close();
    });
    node.querySelector('.sr-no').addEventListener('click', () => {
      tell(r, 'later');
      close();
      say(first + ' has been told you are on your way.');
    });
    node.querySelector('.sr-yes').focus();
    const clock = node.querySelector('.sr-clock');
    timer = setInterval(() => {
      const left = r.ringUntil - Date.now();
      clock.textContent = mmss(left);
      clock.classList.toggle('urgent', left < 30000);
      if (left <= 0) { close(); say('Missed the call from ' + first + ' — the Meet link is under Experts → Join meeting.'); }
    }, 500);
  }

  fetch('/api/session-ring/mine', { credentials: 'same-origin', cache: 'no-store' })
    .then((x) => (x.ok ? x.json() : null)).then((d) => d?.ring && offer(d.ring)).catch(() => {});
  let es;
  try { es = new EventSource('/api/live'); } catch { return; }
  es.addEventListener('session-ring', (ev) => {
    let r = null;
    try { r = JSON.parse(ev.data); } catch { return; }
    offer(r);
  });
}

/* A comment arriving while the founder is typing a reply must not wipe the
   draft, so live updates only reload a thread whose box is empty. */
function wireTalkLive() {
  let es;
  try { es = new EventSource('/api/live'); } catch { return; }
  es.addEventListener('idea-comment', (ev) => {
    let m = null;
    try { m = JSON.parse(ev.data); } catch { return; }
    const id = m?.ideaId;
    if (!id) return;
    const row = ideaRows.find((x) => x.id === id);
    if (!row) return;
    const draft = document.querySelector('.idea-row[data-id="' + CSS.escape(id) + '"] .cm-in')?.value;
    if (talkOpen.has(id) && !draft) loadTalk(id);
    else if (!talkOpen.has(id)) loadIdeas();
  });
}

/* One listener for the whole list. The rows are replaced on every repaint, so
   a listener per button would be re-attached every time. */
function wireIdeaList() {
  if (!el.ideaList) return;

  el.ideaList.addEventListener('click', async (ev) => {
    const btn = ev.target.closest('[data-act]');
    if (!btn || btn.tagName === 'INPUT') return;
    const id = btn.closest('.idea-row')?.dataset.id;
    if (!id) return;
    const act = btn.dataset.act;

    if (act === 'talk') {
      if (talkOpen.has(id)) talkOpen.delete(id);
      else { talkOpen.add(id); loadTalk(id); }
      paintIdeas();
      return;
    }
    if (act === 'cm-send') {
      const box = btn.closest('.cm')?.querySelector('.cm-in');
      const text = (box?.value || '').trim();
      if (!text) { box?.focus(); return; }
      btn.disabled = true;
      try {
        const r = await fetch('/api/ideas/' + encodeURIComponent(id) + '/comments', {
          method: 'POST', credentials: 'same-origin',
          headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }),
        });
        if (r.ok) { await loadTalk(id); return; }
      } catch { /* fall through */ }
      btn.disabled = false;
      return;
    }
    if (act === 'cm-del') {
      const cid = btn.dataset.cid;
      try {
        await fetch('/api/ideas/' + encodeURIComponent(id) + '/comments?id=' + encodeURIComponent(cid),
          { method: 'DELETE', credentials: 'same-origin' });
      } catch { /* the reload tells the truth */ }
      loadTalk(id);
      return;
    }
    if (act === 'expand') {
      if (expanded.has(id)) expanded.delete(id); else expanded.add(id);
      paintIdeas();
      return;
    }
    if (act === 'use') {
      const r = ideaRows.find((x) => x.id === id);
      if (!r) return;
      el.input.value = r.text;
      paintIdea();
      /* Copying the text into the box is not the same as working on it. The
         idea a founder is ON is the most recently touched row — it is what
         the framed features are handed and what the validation panel is
         about — so pressing this has to touch it, or the panel goes on
         showing a different idea's results. */
      try {
        await fetch('/api/ideas/' + encodeURIComponent(id) + '/work',
          { method: 'POST', credentials: 'same-origin' });
      } catch { /* the panel stays on the old idea; nothing is lost */ }
      window.dispatchEvent(new CustomEvent('vwp:idea'));
      loadIdeas();
      el.input.focus();
      el.input.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    if (act === 'del') {
      /* No dialog. The row leaves the list, the button said what it does, and
         a paragraph you can retype is not worth a modal. */
      ideaRows = ideaRows.filter((x) => x.id !== id);
      paintIdeas();
      try { await fetch('/api/ideas/' + encodeURIComponent(id), { method: 'DELETE', credentials: 'same-origin' }); }
      catch { loadIdeas(); }
      /* Its score and its API plan went with it — see the DELETE route. */
      window.dispatchEvent(new CustomEvent('vwp:idea'));
      return;
    }
    if (act === 'accept' || act === 'decline') {
      const offerId = btn.closest('[data-offer]')?.dataset.offer;
      if (!offerId) return;
      btn.disabled = true;
      try {
        const res = await fetch('/api/offers/' + encodeURIComponent(offerId) + '/' + act,
          { method: 'POST', credentials: 'same-origin' });
        const out = await res.json().catch(() => ({}));
        if (res.ok && act === 'accept' && out.meetingId) {
          location.href = '/meeting?id=' + encodeURIComponent(out.meetingId) + '&role=founder&home=/app';
          return;
        }
      } catch { /* the reload below tells the truth either way */ }
      loadIdeas();
    }
  });

  /* The switch is a change, not a click. */
  el.ideaList.addEventListener('change', async (ev) => {
    const input = ev.target.closest('input[data-act="open"]');
    if (!input) return;
    const id = input.closest('.idea-row')?.dataset.id;
    if (!id) return;
    const open = input.checked;
    /* Painted first: a switch that waits for the network before it moves
       reads as broken, and the reload below corrects it if the write failed. */
    const r = ideaRows.find((x) => x.id === id);
    if (r) { r.open = open; paintIdeas(); }
    try {
      await fetch('/api/ideas/' + encodeURIComponent(id), {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ open }),
      });
    } catch { /* fall through */ }
    loadIdeas();
  });
}

function paintIdea() {
  el.go.disabled = el.input.value.trim().length < 12;
  if (!idea) { el.note.hidden = true; return; }
  el.note.hidden = false;
  /* This used to say "pick one from the sidebar", which was the product
     telling a founder to go and organise themselves across four tools. The
     panel below now says what has been run and what is worth doing next, so
     the line points at it instead of at a list of names. */
  el.note.innerHTML =
    `Saved. Your validation is below — every step runs on these words, and none of them will ask again.`;
}

el.input.addEventListener('input', paintIdea);

el.input.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') el.form.requestSubmit();
});

el.form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = el.input.value.trim();
  if (text.length < 12) return;
  el.go.disabled = true;
  await saveIdea(text);
  /* It used to jump straight into Reports, which is one of four steps and
     not always one this deployment ships. Pressing Validate now starts the
     whole validation and leaves the founder looking at it — the panel is
     what the button was always promising. */
  window.dispatchEvent(new CustomEvent('vwp:idea', { detail: { run: true } }));
  $('#journey')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
});

/* ── the landing page moved out ──────────────────────────────────────────
   The feature cards, their icon set and the team grid used to be
   rendered into this document, because this document was the landing page as
   well as the app. It is not any more: everything that describes the product
   is at /, in shell/portals/home.html, where somebody who has not signed in
   can read it. The rail is how a signed-in founder gets to a feature, and it
   was always the faster route anyway.
   ───────────────────────────────────────────────────────────────────────── */

/* ── the rail, described ─────────────────────────────────────────────────
   A list of four names tells you what exists and nothing about what any of
   them does. The gateway already carries a one-line tagline per module and the
   shell was only using it as a page title, so the rail says it out loud. Short
   enough to read at a glance, and it comes from /api/modules rather than being
   typed here twice. */

function describeRail() {
  document.querySelectorAll('.nav-item[data-route]').forEach((a) => {
    /* The one-line captions under each section were removed (30 Sept 2026):
       the names carry the rail on their own. The row structure below stays,
       because the collapsed rail folds on `.nav-body`. */
    if (a.querySelector('.nav-body')) return;

    /* The label, the price mark and the dot were direct children. They move
       into a row of their own so the description can sit under them rather
       than beside.

       THE ICON STAYS OUT OF IT, and that is not cosmetic. The collapsed rail
       hides `.nav-body` to fold five rows down to five icons; when the icon
       lived inside that element it was hidden along with everything else and
       collapsing the sidebar left five blank boxes with no way to tell them
       apart. Leaving it a direct child of the row also aligns the
       description with the label instead of indenting it under the glyph. */
    const icon = a.querySelector(':scope > .nav-ico, :scope > svg');

    const top = document.createElement('span');
    top.className = 'nav-top';
    while (a.firstChild) {
      if (a.firstChild === icon) { a.removeChild(icon); continue; }
      top.appendChild(a.firstChild);
    }

    const body = document.createElement('span');
    body.className = 'nav-body';
    body.appendChild(top);

    if (icon) a.appendChild(icon);
    a.appendChild(body);
  });
}

/* ── status ──────────────────────────────────────────────────────────────── */

const WORDS = {
  running:  'running',
  starting: 'starting…',
  failed:   'not running',
  blocked:  'setup needed',
  stopped:  'stopped',
  off:      'not deployed',
};

/** One module rolls up several processes; the weakest one wins. */
function rollUp(services) {
  if (!services.length) return 'stopped';
  /* A feature this image does not ship reports every service as `off`. It is
     neither starting nor broken, and must not be painted as either — nothing
     here will ever bring it up. See the VWP_SERVICES note in the Dockerfile. */
  if (services.every((s) => s.status === 'off')) return 'off';
  if (services.some((s) => s.status === 'blocked')) return 'blocked';
  if (services.some((s) => s.status === 'failed')) return 'failed';
  if (services.every((s) => s.ready)) return 'running';
  return 'starting';
}

async function poll() {
  try {
    const r = await fetch('/api/health', { cache: 'no-store' });
    if (!r.ok) throw new Error(String(r.status));
    health = await r.json();
  } catch {
    /* Keep the last good answer. One failed poll — a cold start, a deploy, a
       proxy hiccup — used to null this out, which painted every feature as
       "starting", hid the frame, and then re-pointed it on the next good poll:
       a full reload of whatever the founder was looking at. Not knowing for a
       moment is not news; the next poll will tell. */
    if (health) return;
  }
  paint();
}

function moduleState(id) {
  const m = health?.modules.find((x) => x.id === id);
  if (!m) return { state: 'starting', services: [] };
  return { state: rollUp(m.services), services: m.services, url: m.url,
           openUrl: m.openUrl, origin: m.origin };
}

function paint() {
  for (const m of MODULES) {
    const { state } = moduleState(m.id);
    document.querySelectorAll(`.dot[data-feature="${m.id}"]`).forEach((d) => {
      d.dataset.state = state;
      d.title = WORDS[state];
    });
    const label = document.querySelector(`[data-status="${m.id}"]`);
    if (label) label.textContent = WORDS[state];
  }

  paintIdea();
  if (current) paintFrame();
}

/* ── framing a feature ───────────────────────────────────────────────────── */

function paintFrame() {
  const mod = MODULES.find((m) => m.id === current);
  if (!mod) return;
  const { state, services, url } = moduleState(current);
  const target = (url || mod.origin) + (currentView?.hash ?? '');

  /* The header used to carry a state pill and a New tab link off `state`
     and `openUrl`. Both are gone; the state still decides what this function
     does with the pane below, which is where it always mattered. */
  /* A frame that is already showing this feature stays up through a passing
     "starting" — the gateway restarting a process, or a deploy. Swapping it
     for a spinner and back reloads the page inside it and throws away the
     form, scroll and state the founder had. Only a feature that was never
     framed shows the starting panel. */
  if (state !== 'running' && state !== 'off' && framedUrl === target && !el.frame.hidden) return;

  if (state === 'running') {
    /* Point the frame only once per URL, so polling never reloads a form the
       user is halfway through. Changing the idea changes the URL, which is
       exactly when a reload is wanted. */
    if (framedUrl !== target) {
      framedUrl = target;
      el.frame.src = target;
      el.frame.addEventListener('load', seeThrough, { once: true });
    }
    el.frame.hidden = false;
    el.state.hidden = true;
    return;
  }

  el.frame.hidden = true;
  el.state.hidden = false;
  framedUrl = null;

  if (state === 'starting') {
    /* A spinner that never resolves is worse than an error. After twenty
       seconds, stop reassuring and start showing what the process is saying —
       that is where the answer always is. */
    const slow = services.filter((s) => !s.ready && s.startingMs > 20000);
    el.stateInner.innerHTML = `
      <div class="spinner"></div>
      <h3>Starting ${mod.name}…</h3>
      <p>${mod.blurb}</p>
      ${slow.length ? slow.map((s) => `
        <p style="margin-top:18px">
          Still waiting on <b>${s.label}</b> on port ${s.port}, ${Math.round(s.startingMs / 1000)}s in.
        </p>
        ${s.tail?.length ? `<code>${escape(s.tail.join('\n'))}</code>` : ''}`).join('')
      : `<p style="color:var(--text-3);font-size:13.5px">
          First boot takes a moment — dev servers bundle, and the Reports engine loads its index before it answers.
        </p>`}`;
    return;
  }

  if (state === 'off') {
    el.stateInner.innerHTML = `
      <h3>${mod.name} is not part of this deployment</h3>
      <p>${mod.blurb}</p>
      <p style="margin-top:18px;color:var(--text-3);font-size:13.5px">
        This image ships the meeting system and Experts; ${mod.name} is switched
        off through VWP_SERVICES. Nothing here will start it — it runs in full on
        a local install, or on an image built to include it.
      </p>`;
    return;
  }

  const broken = services.filter((s) => s.status === 'failed' || s.status === 'blocked');
  const hint = broken.find((s) => s.hint)?.hint;
  el.stateInner.innerHTML = `
    <h3>${mod.name} is not running</h3>
    ${broken.map((s) => `<p><b>${s.id}</b> — ${s.detail || s.status}</p>`).join('') || '<p>The process is not responding.</p>'}
    ${hint ? `<code>${escape(hint)}</code>` : ''}
    <p style="margin-top:18px;color:var(--text-3);font-size:13.5px">
      Install its dependencies and it will pick itself up on the next poll — no restart needed.
    </p>`;
}

/* ── routing ─────────────────────────────────────────────────────────────── */

/* Sidebar entries that are a view INSIDE a module rather than a module of
   their own. /app/mentors frames Experts at its #/catalog route (the catalog alone), under its own
   name, and lights its own row in the rail. */
const VIEWS = {
  mentors: { module: 'experts', hash: '#/catalog', name: 'Browse mentors' },
};
let currentView = null;

/* A framed feature paints its own page colour over the backdrop (shell.css). The frames
   are same-origin, so the shell can ask each one — once per load — to let the
   backdrop show through behind its cards. A feature that cannot be reached
   (cross-origin, still loading) simply keeps its own background. */
const SEE_THROUGH = `
  html, body, #root, #app { background: transparent !important; background-image: none !important; }
`;
function seeThrough() {
  try {
    const doc = el.frame.contentDocument;
    if (!doc || doc.getElementById('vwp-see-through')) return;
    const st = doc.createElement('style');
    st.id = 'vwp-see-through';
    st.textContent = SEE_THROUGH;
    (doc.head || doc.documentElement).appendChild(st);
  } catch { /* not ours to touch */ }
}

/* Play the page's entrance once (motion.css) — on navigation only. */
function enter(node) {
  if (!node) return;
  node.classList.remove('vw-enter', 'vw-settled');
  void node.offsetWidth;
  node.classList.add('vw-enter');
  clearTimeout(enter.t);
  /* Swap to .vw-settled rather than just dropping .vw-enter — see motion.css:
     dropping it re-ran a different fade and blinked the pane. */
  enter.t = setTimeout(() => node.classList.replace('vw-enter', 'vw-settled'), 900);
}

function route(path, { push = true } = {}) {
  const match = /^\/app\/([\w-]+)/.exec(path);
  const view = match ? VIEWS[match[1]] ?? null : null;
  const id = view && MODULES.some((m) => m.id === view.module) ? view.module
    : match && MODULES.some((m) => m.id === match[1]) ? match[1] : null;
  currentView = view && id ? view : null;
  const railId = currentView ? match[1] : id;

  if (push && location.pathname + location.hash !== path) history.pushState({}, '', path);

  current = id;
  document.body.classList.remove('rail-open');

  el.nav.querySelectorAll('.nav-item').forEach((a) => {
    const active = a.dataset.route === (railId || 'home');
    if (active) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });

  /* The one header, told which of its two faces to wear. */
  el.topnav.hidden = Boolean(id);
  el.topfeature.hidden = !id;
  document.body.classList.toggle('framed', Boolean(id));

  enter(id ? el.wrap : el.home);
  if (!id) {
    el.home.hidden = false;
    el.wrap.hidden = true;
    el.frame.removeAttribute('src');
    framedUrl = null;
    document.title = 'Idea dashboard — ValWithProof';
    const hash = path.includes('#') ? path.slice(path.indexOf('#')) : '';
    /* By id, not querySelector: a fragment is whatever the link said, and
       `#/browse` or `#access_token=…` is not a valid selector — querySelector
       threw, and because this runs during boot it stopped everything after
       it (the profile chip, the validation panel, the health poll). */
    let target = null;
    if (hash.length > 1) {
      try { target = document.getElementById(decodeURIComponent(hash.slice(1))); } catch { target = null; }
    }
    if (target) target.scrollIntoView();
    else el.view.scrollTop = 0;
    el.input.focus({ preventScroll: true });
    return;
  }

  const mod = MODULES.find((m) => m.id === id);
  el.home.hidden = true;
  el.wrap.hidden = false;
  const name = currentView ? currentView.name : mod.name;
  el.title.textContent = name;
  el.frame.title = name;
  document.title = `${name} — ValWithProof`;
  paintFrame();
}

/* Intercept in-app links so the shell never does a full page load.

   Only the shell's own routes. The sign-in page and the two portals are
   separate documents on the same origin, and routing to one of them here
   would swallow the navigation and leave the address bar lying. */
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href]');
  if (!a || a.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey) return;
  const href = a.getAttribute('href');
  if (!href || !/^\/app(\/|#|$)/.test(href)) return;
  e.preventDefault();
  route(href);
});

window.addEventListener('popstate', () => route(location.pathname + location.hash, { push: false }));

$('#railToggle').addEventListener('click', () => document.body.classList.toggle('rail-open'));

/* ── collapsing the rail ─────────────────────────────────────────────────
   The founder portal always opens with the sidebar OPEN (Oct 2026). Collapsing
   it with the button or Ctrl+B lasts until the page is reloaded; the width is
   no longer remembered across visits, so nobody lands on a strip of icons
   they folded weeks ago. */

const RAIL_KEY = 'vwp.rail.collapsed';

function setRailCollapsed(on) {
  document.body.classList.toggle('rail-collapsed', on);
  const btn = $('#railCollapse');
  if (btn) {
    btn.setAttribute('aria-expanded', String(!on));
    btn.title = on ? 'Expand sidebar (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)';
    btn.setAttribute('aria-label', btn.title);
  }
}

/* Open by default: start expanded and drop the old remembered-collapse flag. */
setRailCollapsed(false);
try { localStorage.removeItem(RAIL_KEY); } catch { /* private mode */ }

/* The slide (shell.css, body.rail-anim) runs only for a toggle somebody made —
   never on page load, where restoring the saved width must be instant. The
   class is dropped again once the slide has finished. */
function animateRail() {
  document.body.classList.add('rail-anim');
  clearTimeout(animateRail.t);
  animateRail.t = setTimeout(() => document.body.classList.remove('rail-anim'), 700);
}

$('#railCollapse')?.addEventListener('click', () => {
  animateRail();
  setRailCollapsed(!document.body.classList.contains('rail-collapsed'));
});

/* The rail scrolls up and down only. It is overflow-x: hidden, but a hidden
   axis can still be scrolled by the browser — focus landing on a link, a
   font arriving late and widening a row for a frame — and once it moved it
   stayed moved, cutting the left edge off the logo, the icons and the
   footer card. Pinned to zero whatever moved it. */
{
  const rail = document.querySelector('.rail');
  rail?.addEventListener('scroll', () => { if (rail.scrollLeft) rail.scrollLeft = 0; }, { passive: true });
}

window.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'b' || e.altKey || e.shiftKey) return;
  /* Not while somebody is typing their idea — Ctrl+B is bold in every text
     field anybody has ever used. */
  const t = e.target;
  if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.isContentEditable)) return;
  e.preventDefault();
  animateRail();
  setRailCollapsed(!document.body.classList.contains('rail-collapsed'));
});

/* ── boot ────────────────────────────────────────────────────────────────── */

(async function boot() {
  paintSession();
  try {
    const [mods, held] = await Promise.all([get('/api/modules'), get('/api/idea')]);
    MODULES = mods.modules;
    idea = held.idea || '';
    /* The box opens empty on every sign-in (30 Sept 2026). The idea being
       worked on is still `idea` — the journey panel and the engines keep
       reading it — and "Use this idea" in the history below puts any past
       idea back in the box. Set explicitly, rather than left alone, so a
       browser that restores form fields on reload cannot refill it either. */
    el.input.value = '';
  } catch {
    /* This used to go into a line in the landing page's footer, which is not
       in this document any more. It goes where the person is looking instead:
       under the one input on the page, which is the thing that has just
       stopped working. */
    el.note.hidden = false;
    el.note.textContent = 'Gateway not reachable — reload in a moment.';
    return;
  }
  describeRail();
  wireIdeaList();
  wireTalkLive();
  wireSessionRing();
  /* Ctrl/Cmd+Enter posts a comment, as it runs an idea in the box above. */
  el.ideaList?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.classList?.contains('cm-in')) {
      e.preventDefault();
      e.target.closest('.cm')?.querySelector('[data-act="cm-send"]')?.click();
    }
  });
  loadIdeas();
  route(location.pathname + location.hash, { push: false });

  /* The founder's profile. The chip in the topbar is the way back to it; the
     one-time offer below is the way into it, on the first visit after signing
     up. Both are no-ops for a mentor or an administrator looking at the
     shell — they have no founder profile and are not offered one. */
  mountProfileChip();
  offerProfileOnce();

  /* The validation panel. Its own fetch, its own state, its own polling —
     this file's three jobs do not include drawing a feature's results.

     Founders only. The route is founders-only too, so mounting it for an
     administrator trying the shell would buy a 403 on every page load and
     nothing else. */
  if (readSession()?.role === 'founder') mountJourney();

  /* Fast while a feature is still coming up, so its dot turns green the
     moment it can; slow once everything has settled, and not at all while
     the tab is in the background. This was a flat 2.5 s for every open tab,
     forever — each one a round trip to the gateway across an ocean on a
     0.15-CPU instance, competing with the requests a founder was waiting on. */
  /* Only "starting" is worth polling fast for. A feature that failed, needs
     setup or is not deployed will not change in the next 2.5 s, and counting
     it as unsettled kept every open tab polling at the fast rate forever. */
  const settled = () => MODULES.every((m) => moduleState(m.id).state !== 'starting');
  let pollTimer = null;
  const schedule = () => {
    clearTimeout(pollTimer);
    if (document.hidden) return;
    pollTimer = setTimeout(async () => { await poll(); schedule(); }, settled() ? 30000 : 2500);
  };
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) { clearTimeout(pollTimer); return; }
    await poll();
    schedule();
  });
  await poll();
  schedule();
})();

/* The profile panel finishing with "Find my mentors" is a navigation, and
   navigations are this file's. Dispatched as an event rather than reaching
   into `route` from there, so the panel stays a panel and does not become a
   second router. */
window.addEventListener('vwp:go', (e) => {
  const to = e.detail?.path;
  if (typeof to === 'string' && /^\/app(\/|#|$)/.test(to)) route(to);
});

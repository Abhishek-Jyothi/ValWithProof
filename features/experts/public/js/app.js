/* Bootstrap: load state, wire the router and tab bar, render. */

import { el, mount, $, $$ } from './dom.js';
import { state, refresh, subscribe, unreadCount, liveBookings } from './store.js';
import { defineRoutes, resolve, navigate, currentPath } from './router.js';
import { errorBar, spinner } from './format.js';
import { mountSupport } from './support.js';
import { mountBell } from './bell.js';
import { matchView } from './views/match.js';
import { mentorView } from './views/mentor.js';
import { meetingsView } from './views/meetings.js';
import { messagesView } from './views/messages.js';
import { browseView } from './views/browse.js';
import { pitchView } from './views/pitch.js';
import { sessionView } from './views/session.js';

const view = $('#view');

/* Held so the router can ask it to refresh after an action that changes what
   is in it — answering a booking, reading a thread — rather than waiting for
   the next poll. */
let bell = null;

/* Investor Pitch is reachable here but is deliberately NOT one of these tabs.
   It is its own entry in the product sidebar, below Experts, and listing it in
   both places would be the same destination twice — the duplicate navigation
   this layout pass exists to remove. The route below still resolves, so the
   sidebar link, a bookmark and a deep link all land on it. */
const TABS = [
  /* Find a mentor is the ranked shortlist only. The whole directory lives in
     the product sidebar as "Browse mentors" (the /catalog route below), so it
     is no longer offered a second time here. /browse still resolves — to the
     same catalog — so old links keep working. */
  ['match', 'Find a mentor', '/match'],
  /* Beside Find a mentor because it is the next step after it: sessions the
     founder has asked for that no mentor has confirmed yet. Confirmed ones
     live in My meetings. See views/meetings.js. */
  ['requests', 'Requests', '/requests'],
  ['meetings', 'My meetings', '/meetings'],
  /* Accepted sessions with the mentor's Meet link, beside My meetings. */
  ['join', 'Join meeting', '/join'],
  ['messages', 'Messages', '/messages'],
  /* Last, and a section rather than a settings page, because it is the one
     thing here that decides whether a mentor can reach you at all — see
     views/session.js. A founder who has not done it is told so on the tab
     itself; the dot comes off the moment there is a link. */
  ['session', 'Session setup', '/session']
];

/* `embed=1` means the product shell is already drawing a header above this
   document. Ours would be the second one on screen, so it stands down. The
   tab row below it stays: those are this app's own sections, not chrome, and
   hiding them would take Meetings and Messages with them. */
if (new URLSearchParams(window.location.search).get('embed') === '1') {
  document.body.classList.add('embed');
}

boot();

async function boot() {
  try {
    await refresh();
  } catch (err) {
    /* The gateway answers 401 to a signed-out visitor now — the engine's
       data is every founder's bookings, and it no longer goes to strangers
       (gateway/security.js). That is a session to restore, not an error to
       retry, so it says so and offers the door. */
    if (err?.status === 401) {
      return mount(view, el('div.card.pad', { style: { maxWidth: '460px', margin: '40px auto', textAlign: 'center' } },
        el('h2', 'Sign in to continue'),
        el('p.help', { style: { margin: '8px 0 16px' } },
          'Your session has ended. Sign in again to see your mentors, meetings and messages.'),
        el('button.btn.p', {
          onclick: () => { try { top.location.assign('/founder'); } catch { window.location.assign('/founder'); } },
        }, 'Sign in')));
    }
    return mount(view, errorBar(err, boot));
  }

  paintChrome();
  mountSupport();
  subscribe(paintChrome);

  /* The bell is mounted ONCE, outside paintChrome. It owns a live connection,
     a poll and an open/closed state of its own, and paintChrome runs on every
     route change — rebuilding it there would drop the founder's open panel
     every time they clicked a tab, and leak an EventSource each time.
     `href` comes back as one of this app's own routes, so a notification
     lands the founder on the page it is about rather than reloading. */
  bell = mountBell($('#bell'), {
    onNavigate: (href) => {
      const local = href.replace(/^\/app\b/, '') || '/meetings';
      if (local.startsWith('/')) navigate(local); else window.location.href = href;
    },
  });

  $('#logo').onclick = () => navigate('/match');
  $$('[data-nav]').forEach(b => { b.onclick = () => navigate(`/${b.dataset.nav}`); });

  defineRoutes({
    '/match': 'match',
    '/mentor/:id': 'mentor',
    '/meetings': 'meetings',
    '/requests': 'requests',
    '/join': 'join',
    '/browse': 'browse',
    /* The product sidebar's "Browse mentors": the catalog and nothing else —
       no mode switch, no tab row. See catalog-only in app.css. */
    '/catalog': 'catalog',
    '/messages/:mentorId?': 'messages',
    '/session': 'session',
    '/pitch': 'pitch'
  }, render);

  resolve();
}

function render(name, params) {
  window.scrollTo(0, 0);
  document.body.classList.toggle('catalog-only', name === 'catalog' || name === 'browse');
  paintChrome();
  try {
    switch (name) {
      case 'mentor':   return void mentorView(view, params.id);
      case 'browse':
      case 'catalog':  return void browseView(view);
      case 'meetings': return void meetingsView(view, { mode: 'meetings' });
      case 'requests': return void meetingsView(view, { mode: 'requests' });
      case 'join':     return void meetingsView(view, { mode: 'join' });
      case 'messages': return void messagesView(view, params.mentorId);
      case 'session':  return void sessionView(view);
      case 'pitch':    return void pitchView(view);
      default:         return void matchView(view);
    }
  } catch (err) {
    console.error(err);
    mount(view, errorBar({ message: err.message, status: 500 }, () => resolve()));
  }
}

/* ── the account menu ──────────────────────────────────────────────────────
   The top-right corner used to be a label: the founder's name and company,
   printed, doing nothing. Everything belonging to "you" lived somewhere else
   or nowhere — the profile was reachable only through an "Edit profile" link
   buried inside the brief form, and there was no way to sign out of the
   founder app at all. You closed the tab.

   One button now, holding the three things an account menu is for. It is a
   `<details>` rather than hand-rolled open/closed state because the browser
   already knows how to toggle one, close it on Escape and put it in the tab
   order; the only behaviour worth writing is closing it when you click
   somewhere else.

   The profile itself lives in the product shell, one frame up. This app also
   runs at its own root on a laptop, where there is no shell and no account, so
   the profile items are drawn only when there is a parent to ask — see
   `framed`. A menu item that silently does nothing is worse than one that was
   never offered.
   ────────────────────────────────────────────────────────────────────────── */

const framed = () => window.parent !== window;

function askShell(type) {
  if (!framed()) return;
  window.parent.postMessage({ type }, window.location.origin);
}

async function signOut() {
  try {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
  } catch { /* the redirect below still ends the session on this device */ }
  /* The TOP window moves, not this one. Replacing this document's location
     would sign the founder out inside a shell that still believes they are
     signed in — a header naming somebody who no longer has a session. */
  const top = framed() ? window.parent : window;
  try { top.location.replace('/'); } catch { window.location.replace('/'); }
}

/* The same initials the rest of the product shows — see js/portrait.js for why
   nobody in this product is drawn a face. Written out here rather than
   imported because this one is a fixed size in the chrome and has no person
   record behind it, only a name. */
function acctInitials(name) {
  const words = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  const ini = words.length
    ? ((Array.from(words[0])[0] ?? '')
       + (words.length > 1 ? (Array.from(words[words.length - 1])[0] ?? '') : '')).toUpperCase()
    : '·';
  return el('span.acct-ini', ini);
}

function accountMenu() {
  const account = state.account ?? {};
  const item = (label, hint, onclick) => el('button.acct-item', { onclick },
    el('span.acct-item-l', label),
    hint ? el('span.acct-item-h', hint) : null);

  const menu = el('details.acct-menu',
    el('summary.acct-btn', { title: 'Account and settings' },
      acctInitials(account.name),
      el('span.acct-who',
        el('b', account.name || 'Your account'),
        el('span', account.company || account.email || '')),
      el('span.acct-caret', '▾')),
    el('div.acct-pop',
      el('div.acct-head',
        el('b', account.name || 'Your account'),
        account.email ? el('span', account.email) : null),
      framed() ? item('Profile', 'What a mentor reads before you meet',
        () => { menu.open = false; askShell('vwp:open-profile'); }) : null,
      framed() ? item('Edit profile', 'Idea, stage, market, working hours',
        () => { menu.open = false; askShell('vwp:open-profile'); }) : null,
      el('div.acct-sep'),
      item('Sign out', null, () => { menu.open = false; signOut(); })));

  /* Click-away. `details` closes on Escape and on a second click of its own
     summary, but not on a click into the page behind it — and a menu that
     stays open while you work is a menu covering the thing you are working
     on. Registered per render and harmless: `paintChrome` replaces the node,
     so the stale listener's `menu` is detached and its `open` is false. */
  document.addEventListener('click', (e) => {
    if (menu.open && !menu.contains(e.target)) menu.open = false;
  });
  return menu;
}

/* Top bar + tabs reflect live meetings and unread messages. */
function paintChrome() {
  if (!state.ready) return;

  mount($('#acct'), accountMenu());

  const path = currentPath();
  const seg = `/${path.split('/')[1]}`;
  const active = (path.startsWith('/mentor') || seg === '/browse' || seg === '/catalog') ? '/match' : seg;
  const live = state.bookings.filter(b => b.status === 'confirmed').length;
  const waiting = state.bookings.filter(b => b.status === 'pending' || b.status === 'rescheduled').length;
  /* A session inside its join window (10 min before start → end). */
  const joinNow = state.bookings.some((b) => {
    if (b.status !== 'confirmed' || !b.meetUrl || !/^\d{4}-\d{2}-\d{2}$/.test(b.date ?? '')) return false;
    const start = Date.parse(`${b.date}T00:00:00Z`) + Number(b.utcHour) * 3600_000;
    const now = Date.now();
    return now >= start - 10 * 60_000 && now <= start + 60 * 60_000;
  });
  const unread = unreadCount();

  mount($('#tabs'), TABS.map(([key, label, href]) => {
    const badge =
      key === 'requests' && waiting ? el('span.count', { title: `${waiting} waiting on a mentor` }, waiting)
      : key === 'meetings' && live ? el('span.count', live)
      : key === 'join' && joinNow ? el('span.count', { title: 'A session is starting or live' }, 'Live')
      : key === 'messages' && unread ? el('span.count', unread)
      /* Not a count — there is nothing to count. A dot, because an unfinished
         setup is one fact and "1" beside it would read as one notification. */
      : key === 'session' && !state.meetLink ? el('span.count.dot', { title: 'No meeting room set yet' }, '!')
      : null;
    return el('button', {
      class: active === href ? 'on' : '',
      onclick: () => navigate(href)
    }, label, badge);
  }));
  /* On a phone the tab row scrolls sideways; keep the current tab in view. */
  const onTab = $('#tabs button.on');
  if (onTab && onTab.parentElement.scrollWidth > onTab.parentElement.clientWidth) {
    onTab.parentElement.scrollLeft = onTab.offsetLeft - (onTab.parentElement.clientWidth - onTab.offsetWidth) / 2;
  }
}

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
  chip:       $('#frameState'),
  topnav:     $('#topnav'),
  topfeature: $('#topFeature'),
  reload:     $('#frameReload'),
  open:       $('#frameOpen'),
  nav:        $('#nav'),
  view:       $('#view'),
  form:       $('#ideaBox'),
  input:      $('#ideaInput'),
  go:         $('#ideaGo'),
  note:       $('#ideaNote'),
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
  return idea;
}

function paintIdea() {
  el.go.disabled = el.input.value.trim().length < 12;
  if (!idea) { el.note.hidden = true; return; }
  el.note.hidden = false;
  el.note.innerHTML =
    `Running across all four features. Pick one from the sidebar — none of them will ask for the idea again.`;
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
  route('/app/reports');
});

/* ── the landing page moved out ──────────────────────────────────────────
   The four feature cards, their icon set and the team grid used to be
   rendered into this document, because this document was the landing page as
   well as the app. It is not any more: everything that describes the product
   is at /, in shell/portals/home.html, where somebody who has not signed in
   can read it. The rail is how a signed-in founder gets to a feature, and it
   was always the faster route anyway.
   ───────────────────────────────────────────────────────────────────────── */

/* ── the rail, described ─────────────────────────────────────────────────
   A list of five names tells you what exists and nothing about what any of
   them does. The gateway already carries a one-line tagline per module and the
   shell was only using it as a page title, so the rail says it out loud. Short
   enough to read at a glance, and it comes from /api/modules rather than being
   typed here twice. */

const RAIL_LINES = {
  home: 'Write it once, run all four',
};

function describeRail() {
  document.querySelectorAll('.nav-item[data-route]').forEach((a) => {
    if (a.querySelector('.nav-sub')) return;
    const route = a.dataset.route;
    const mod = MODULES.find((m) => m.id === route);
    const line = RAIL_LINES[route] ?? mod?.tagline;
    if (!line) return;

    /* The label, the price mark and the dot were direct children. They move
       into a row of their own so the description can sit under them rather
       than beside.

       THE ICON STAYS OUT OF IT, and that is not cosmetic. The collapsed rail
       hides `.nav-body` to fold five rows down to five icons; when the icon
       lived inside that element it was hidden along with everything else and
       collapsing the sidebar left five blank boxes with no way to tell them
       apart. Leaving it a direct child of the row also aligns the
       description with the label instead of indenting it under the glyph. */
    const icon = a.querySelector(':scope > svg');

    const top = document.createElement('span');
    top.className = 'nav-top';
    while (a.firstChild) {
      if (a.firstChild === icon) { a.removeChild(icon); continue; }
      top.appendChild(a.firstChild);
    }

    const body = document.createElement('span');
    body.className = 'nav-body';
    body.appendChild(top);

    const sub = document.createElement('span');
    sub.className = 'nav-sub';
    sub.textContent = line;
    body.appendChild(sub);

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
    health = await get('/api/health');
  } catch {
    health = null;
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
  const { state, services, url, openUrl } = moduleState(current);
  const target = url || mod.origin;

  el.chip.innerHTML = `<span class="dot" data-state="${state}" style="margin-left:0"></span>${WORDS[state]}`;
  /* New tab opens the feature WITHOUT embed=1 — on its own it is a whole
     application again, header and all, exactly as it was built. */
  el.open.href = openUrl || target;

  if (state === 'running') {
    /* Point the frame only once per URL, so polling never reloads a form the
       user is halfway through. Changing the idea changes the URL, which is
       exactly when a reload is wanted. */
    if (framedUrl !== target) {
      framedUrl = target;
      el.frame.src = target;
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

function route(path, { push = true } = {}) {
  const match = /^\/app\/([\w-]+)/.exec(path);
  const id = match && MODULES.some((m) => m.id === match[1]) ? match[1] : null;

  if (push && location.pathname + location.hash !== path) history.pushState({}, '', path);

  current = id;
  document.body.classList.remove('rail-open');

  el.nav.querySelectorAll('.nav-item').forEach((a) => {
    const active = a.dataset.route === (id || 'home');
    if (active) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });

  /* The one header, told which of its two faces to wear. */
  el.topnav.hidden = Boolean(id);
  el.topfeature.hidden = !id;
  document.body.classList.toggle('framed', Boolean(id));

  if (!id) {
    el.home.hidden = false;
    el.wrap.hidden = true;
    el.frame.removeAttribute('src');
    framedUrl = null;
    document.title = 'ValWithProof — validate your startup idea with proof, not opinions';
    const hash = path.includes('#') ? path.slice(path.indexOf('#')) : '';
    if (hash && hash.length > 1) document.querySelector(hash)?.scrollIntoView();
    else el.view.scrollTop = 0;
    el.input.focus({ preventScroll: true });
    return;
  }

  const mod = MODULES.find((m) => m.id === id);
  el.home.hidden = true;
  el.wrap.hidden = false;
  el.title.textContent = mod.name;
  el.frame.title = mod.name;
  document.title = `${mod.name} — ValWithProof`;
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

el.reload.addEventListener('click', () => {
  if (!framedUrl) return;
  const url = framedUrl;
  framedUrl = null;
  el.frame.src = `${url}${url.includes('?') ? '&' : '?'}t=${Date.now()}`;
  framedUrl = url;
});

$('#railToggle').addEventListener('click', () => document.body.classList.toggle('rail-open'));

/* ── collapsing the rail ─────────────────────────────────────────────────
   Remembered in localStorage rather than sessionStorage: how wide you like
   your sidebar is a preference, not part of a signed-in session, and having it
   reset every time the tab closes is the thing that makes people stop using
   the control. */

const RAIL_KEY = 'vwp.rail.collapsed';

function setRailCollapsed(on) {
  document.body.classList.toggle('rail-collapsed', on);
  const btn = $('#railCollapse');
  if (btn) {
    btn.setAttribute('aria-expanded', String(!on));
    btn.title = on ? 'Expand sidebar (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)';
    btn.setAttribute('aria-label', btn.title);
  }
  try { localStorage.setItem(RAIL_KEY, on ? '1' : '0'); } catch { /* private mode */ }
}

try { if (localStorage.getItem(RAIL_KEY) === '1') setRailCollapsed(true); } catch { /* ignore */ }

$('#railCollapse')?.addEventListener('click', () =>
  setRailCollapsed(!document.body.classList.contains('rail-collapsed')));

window.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'b' || e.altKey || e.shiftKey) return;
  /* Not while somebody is typing their idea — Ctrl+B is bold in every text
     field anybody has ever used. */
  const t = e.target;
  if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.isContentEditable)) return;
  e.preventDefault();
  setRailCollapsed(!document.body.classList.contains('rail-collapsed'));
});

/* ── boot ────────────────────────────────────────────────────────────────── */

(async function boot() {
  paintSession();
  try {
    const [mods, held] = await Promise.all([get('/api/modules'), get('/api/idea')]);
    MODULES = mods.modules;
    idea = held.idea || '';
    el.input.value = idea;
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
  route(location.pathname + location.hash, { push: false });

  /* The founder's profile. The chip in the topbar is the way back to it; the
     one-time offer below is the way into it, on the first visit after signing
     up. Both are no-ops for a mentor or an administrator looking at the
     shell — they have no founder profile and are not offered one. */
  mountProfileChip();
  offerProfileOnce();

  await poll();
  setInterval(poll, 2500);
})();

/* The profile panel finishing with "Find my mentors" is a navigation, and
   navigations are this file's. Dispatched as an event rather than reaching
   into `route` from there, so the panel stays a panel and does not become a
   second router. */
window.addEventListener('vwp:go', (e) => {
  const to = e.detail?.path;
  if (typeof to === 'string' && /^\/app(\/|#|$)/.test(to)) route(to);
});

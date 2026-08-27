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
  cards:      $('#featureCards'),
  team:       $('#teamGrid'),
  foot:       $('#footStatus'),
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

/* ── landing cards ───────────────────────────────────────────────────────── */

const ICONS = {
  reports:    '<path d="M14 2.5H7a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7.5Z"/><path d="M14 2.5v5h5"/><path d="M8.5 13h7M8.5 17h4.5"/>',
  prototypes: '<path d="m14.6 5.4 4 4"/><path d="M17.9 2.1a2.9 2.9 0 0 1 4.1 4.1L8.4 19.8l-5.4 1.6 1.6-5.4Z"/>',
  apis:       '<path d="M9.8 14.2a4.4 4.4 0 0 0 6.6.5l2.7-2.7a4.4 4.4 0 0 0-6.2-6.2l-1.6 1.5"/><path d="M14.2 9.8a4.4 4.4 0 0 0-6.6-.5l-2.7 2.7a4.4 4.4 0 0 0 6.2 6.2l1.5-1.5"/>',
  experts:    '<path d="M16.5 20.5v-2a3.9 3.9 0 0 0-3.9-3.9H6.4a3.9 3.9 0 0 0-3.9 3.9v2"/><circle cx="9.5" cy="7.3" r="3.8"/><path d="M21.5 20.5v-2a3.9 3.9 0 0 0-2.9-3.8"/><path d="M15.6 3.7a3.9 3.9 0 0 1 0 7.2"/>',
  pitch:      '<path d="M3.5 20.5V13M3.5 13V4.2c3.4-1.9 6.8 1.9 10.2 0s6.8 1.9 6.8 1.9v8.4s-3.4-1.9-6.8 0-6.8-1.9-10.2 0Z"/>',
};

/* ── the team ────────────────────────────────────────────────────────────
   Moved out of the Reports feature, where it used to render at the foot of a
   report. One list, one renderer; a missing photo degrades to initials on a
   coloured disc rather than to a broken-image icon. */

const TEAM = [
  { name: 'Abhishek Jyothi', role: 'Founder & CEO', initials: 'AJ',
    photo: '/assets/team/abhishek-jyothi.jpg', tint: 'linear-gradient(135deg,#2DD4BF,#0E7C70)',
    bio: 'Sets the product vision and leads how ValWithProof turns raw ideas into evidence founders can act on.',
    linkedin: 'https://www.linkedin.com/in/abhishek-jyothi-624ab4293/' },
  { name: 'Jeshwanth Sampath', role: 'Co-Founder', initials: 'JS',
    photo: null, tint: 'linear-gradient(135deg,#5EE7D5,#11685D)',
    bio: 'Works across product and platform, shaping how validation signals are captured and scored.',
    linkedin: 'https://www.linkedin.com/in/jeshwanth-sampath-400281362/' },
  { name: 'Bhanu Prasad Mangalapally', role: 'Co-Founder', initials: 'BM',
    photo: '/assets/team/bhanu-prasad.jpg', tint: 'linear-gradient(135deg,#7FE3D6,#124C46)',
    bio: 'Focused on the mentor network — how operators are sourced, matched, and kept engaged.',
    linkedin: 'https://www.linkedin.com/in/bhanu-prasad-mangalapally-514282362/' },
  { name: 'Harish Arabaka', role: 'Co-Founder', initials: 'HA',
    photo: '/assets/team/harish-arabaka.jpg', tint: 'linear-gradient(135deg,#4FD1C5,#14535F)',
    bio: 'Builds the systems behind real-time signal collection and keeps the pipeline fast and reliable.',
    linkedin: 'https://www.linkedin.com/in/arabaka-harish888/' },
  { name: 'Chandra Reddy Gangasaani', role: 'Co-Founder', initials: 'CG',
    photo: '/assets/team/chandra-reddy.jpg', tint: 'linear-gradient(135deg,#2DD4BF,#275E6B)',
    bio: 'Drives go-to-market and founder growth, getting ValWithProof in front of early teams.',
    linkedin: 'https://www.linkedin.com/in/chandrareddygangasaani/' },
  { name: 'Lokesh Yadav', role: 'Co-Founder', initials: 'LY',
    photo: '/assets/team/lokesh-yadav.jpg', tint: 'linear-gradient(135deg,#69DFD0,#1B6B5E)',
    bio: 'Owns design and the founder experience, from first click to reading the final report.',
    linkedin: 'https://www.linkedin.com/in/lokesh-yadav-1266a241b/' },
  { name: 'Pradeepreddy Kankanala', role: 'Co-Founder & Data Analyst', initials: 'PK',
    photo: '/assets/team/pradeep-kankanala.jpg', tint: 'linear-gradient(135deg,#8FEDE2,#0F2137)',
    bio: 'Turns raw market and demand signals into the numbers behind every validation score.',
    linkedin: 'https://www.linkedin.com/in/pradeepreddy-kankanala-a0b467337/' },
];

const LINKEDIN_MARK =
  '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">'
  + '<path d="M4.98 3.5a2.5 2.5 0 11-.02 5 2.5 2.5 0 01.02-5zM3 9h4v12H3zM10 9h3.8v1.7h.05c.53-.95 1.83-1.95 3.76-1.95C21.4 8.75 22 11.1 22 14.2V21h-4v-6c0-1.43-.03-3.27-2-3.27-2 0-2.3 1.56-2.3 3.17V21h-4z"/></svg>';

function renderTeam() {
  const disc = (m) => `<div class="team-initials" style="background:${m.tint}" aria-hidden="true">${m.initials}</div>`;
  el.team.innerHTML = TEAM.map((m) => `
    <article class="team-card">
      ${m.photo
        ? `<img class="team-avatar" src="${m.photo}" alt="${escape(m.name)}" loading="lazy" data-initials="${m.initials}" data-tint="${m.tint}">`
        : disc(m)}
      <h3>${escape(m.name)}</h3>
      <p class="team-role">${escape(m.role)}</p>
      <p class="team-bio">${escape(m.bio)}</p>
      <a class="team-li" href="${m.linkedin}" target="_blank" rel="noopener noreferrer"
         aria-label="${escape(m.name)} on LinkedIn">${LINKEDIN_MARK} LinkedIn</a>
    </article>`).join('');

  /* A photo that 404s is replaced by the same disc a missing photo gets, so
     the grid never shows a broken-image glyph. */
  el.team.querySelectorAll('img.team-avatar').forEach((img) => {
    img.addEventListener('error', () => {
      const d = document.createElement('div');
      d.className = 'team-initials';
      d.style.background = img.dataset.tint;
      d.textContent = img.dataset.initials;
      img.replaceWith(d);
    }, { once: true });
  });
}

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

function renderCards() {
  el.cards.innerHTML = MODULES.map((m) => `
    <a class="card" href="/app/${m.id}">
      <span class="card-ico">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
             stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${ICONS[m.id] || ''}</svg>
      </span>
      <h3>${m.name}</h3>
      <p>${m.blurb}</p>
      <span class="meta"><span class="dot" data-feature="${m.id}"></span><span data-status="${m.id}">checking…</span></span>
    </a>`).join('');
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

  if (health) {
    const up = health.modules.filter((m) => rollUp(m.services) === 'running').length;
    el.foot.textContent = `${up} of ${health.modules.length} features running`;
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
    el.foot.textContent = 'Gateway not reachable.';
    return;
  }
  renderCards();
  renderTeam();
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

/* ═══════════════════════════════════════════════════════════════════════════
   ValWithProof — the founder's profile wizard.

   A mentor answers three screens of questions before they may be listed. A
   founder answered two — name and email — and was then pointed at somebody's
   calendar. This closes that asymmetry, and it is deliberately built out of
   the mentor application's own parts: three steps, a dot strip, chips drawn
   from the same taxonomy the matcher uses.

   ── why a panel in the shell and not a page ──────────────────────────────

   Because filling this in is something a founder does in the middle of doing
   something else. A page navigates away from whatever they were looking at
   and has to find its way back; a panel closes. It also means the profile is
   reachable from the topbar on every screen in the product rather than from
   one link on one page.

   ── what it saves, and when ──────────────────────────────────────────────

   Each step, on the way forward. A founder who fills in one screen and closes
   the laptop has saved one screen — not nothing. The server merges (see
   gateway/founders.js), so a partial body is a partial update rather than a
   wipe of the other two thirds.
   ═══════════════════════════════════════════════════════════════════════════ */

const $ = (sel, root = document) => root.querySelector(sel);

let panel = null;
let data = null;      // { account, profile, completeness, taxonomy }
let step = 1;
let dirty = false;
let saving = false;

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const initials = (name) => String(name ?? '')
  .split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';

async function api(method, body) {
  const res = await fetch('/api/founder/profile', {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let out = null;
  if (text) { try { out = JSON.parse(text); } catch { /* not JSON */ } }
  if (!res.ok) {
    const err = new Error(out?.detail || out?.error || `The server answered ${res.status}.`);
    err.status = res.status;
    throw err;
  }
  return out ?? {};
}

/** Load once per session and keep it — the topbar chip reads the same copy. */
export async function loadProfile({ force = false } = {}) {
  if (data && !force) return data;
  data = await api('GET');
  return data;
}

/* ── the topbar chip ─────────────────────────────────────────────────────
   The entry point, and on a fresh account also the nudge. It says the number
   rather than "complete your profile", because a founder who is 60% done is
   being told something different from one who has not started. */

/**
 * Wire the profile into the shell's account menu.
 *
 * This used to insert a separate "Profile 60%" pill next to the role label and
 * the Sign out button — three controls in a row, none of which said they were
 * related. The two profile items live inside the one account menu now (see the
 * topbar in index.html); this fills them in and turns them on.
 *
 * The name kept its old one because shell.js calls it at boot and the job is
 * the same: make the profile reachable from the corner.
 */
export async function mountProfileChip() {
  const open = $('#acctProfile');
  const edit = $('#acctEdit');
  if (!open || !edit) return;

  const shut = () => { const d = $('#whoami'); if (d) d.open = false; };
  open.addEventListener('click', () => { shut(); openProfile(); });
  edit.addEventListener('click', () => { shut(); openProfile(); });

  try {
    const d = await loadProfile();
    paintChip(d.completeness, d.account);
  } catch {
    /* Not a founder, or not signed in. The two items stay hidden — a mentor or
       an administrator looking at the shell has no founder profile and should
       not be offered one. Sign out is outside this block and always there. */
  }
}

/**
 * Show the profile items, and say how finished it is.
 *
 * The completion percentage was the whole content of the old chip and it is
 * worth keeping: it is the one number that tells a founder their shortlist is
 * about to get better if they spend two minutes here. It is the hint under
 * "Profile" now rather than a control of its own.
 */
function paintChip(c, account) {
  const open = $('#acctProfile');
  const edit = $('#acctEdit');
  const hint = $('#acctProfileHint');
  if (!open || !edit || !c) return;
  open.hidden = false;
  edit.hidden = false;
  if (hint) {
    hint.textContent = c.done
      ? 'What a mentor reads before you meet'
      : `${c.pct}% done — finishing it improves your shortlist`;
  }
  /* The account menu shows a role until something knows the person's name.
     The profile is the first thing that does. */
  if (account?.name) {
    const ini = (n) => {
      const w = String(n).trim().split(/\s+/).filter(Boolean);
      const a = Array.from(w[0] ?? '')[0] ?? '';
      const b = w.length > 1 ? (Array.from(w[w.length - 1])[0] ?? '') : '';
      return (a + b).toUpperCase();
    };
    const set = (sel, v) => { const n = $(sel); if (n) n.textContent = v; };
    set('#whoName', account.name);
    set('#whoNameFull', account.name);
    set('#whoIni', ini(account.name));
    set('#whoEmail', account.email || '');
  }
}

/* ── the wizard ──────────────────────────────────────────────────────────── */

const STEPS = [
  { n: 1, title: 'You and what you are building',
    help: 'The first thing a mentor reads. Two sentences here is worth more than a full page anywhere else.' },
  { n: 2, title: 'Where the company actually is',
    help: 'Stage, market and size. This is what decides whether a mentor is the right one — not the pitch.' },
  { n: 3, title: 'What you want out of a meeting',
    help: 'The most useful thing on the whole profile. Be specific: “what should we charge” beats “growth advice”.' },
];

export async function openProfile({ atStep = 1 } = {}) {
  closeProfile();
  try {
    await loadProfile({ force: true });
  } catch (err) {
    if (err.status === 401 || err.status === 403) return;   // not a founder
    throw err;
  }

  step = atStep;
  dirty = false;

  panel = document.createElement('div');
  panel.className = 'fp-scrim';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', 'Your founder profile');
  panel.innerHTML = '<div class="fp-panel"></div>';

  panel.addEventListener('mousedown', (e) => { if (e.target === panel) closeProfile(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(panel);
  render();
}

function onKey(e) { if (e.key === 'Escape' && !saving) closeProfile(); }

/* ── the two links on a founder's card ────────────────────────────────────
   This card is described to the founder as "what a mentor reads before they
   accept your meeting", and the form collects a website and a LinkedIn — but
   the card never showed either, so two of the fields a founder filled in went
   nowhere they could see. Somebody who cannot see their own answer has no
   reason to believe anyone else will.

   `href` is built rather than trusted. A bare host in an href is a RELATIVE
   path, so `<a href="petcarelabs.com">` navigates inside the product; and this
   string came from a text input, so `javascript:` and `data:` are refused
   after parsing rather than by a prefix test that "java\tscript:" walks past.
   Same rule as toHref() in features/experts/public/js/format.js. */
const LINKEDIN_BARE = /^(?:in|company|pub)\/[\w\-%.]+/i;

function toHref(raw) {
  let s = String(raw ?? '').trim();
  if (!s) return null;
  if (LINKEDIN_BARE.test(s)) s = `linkedin.com/${s}`;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = `https://${s}`;
  let u;
  try { u = new URL(s); } catch { return null; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
  if (!u.hostname.includes('.')) return null;
  return u.href;
}

const linkLabel = (raw) => String(raw ?? '')
  .replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');

function linkRow(prof) {
  const links = [['Website', prof.website], ['LinkedIn', prof.linkedin]]
    .map(([label, v]) => [label, toHref(v), v])
    .filter(([, href]) => href);
  if (!links.length) return '';
  return `<div class="fp-links">${links.map(([label, href, v]) =>
    `<a class="fp-link" href="${esc(href)}" target="_blank" rel="noopener noreferrer">
       <span class="fp-link-k">${label}</span>${esc(linkLabel(v))}<span aria-hidden="true"> ↗</span></a>`
  ).join('')}</div>`;
}

export function closeProfile() {
  if (!panel) return;
  panel.remove();
  panel = null;
  saving = false;
  document.removeEventListener('keydown', onKey);
}

/* ── field helpers ───────────────────────────────────────────────────────── */

const p = () => data.profile;

function text(key, label, placeholder, { long = false, max = null } = {}) {
  const id = `fp-${key}`;
  const value = esc(p()[key] ?? '');
  const control = long
    ? `<textarea class="fp-in" id="${id}" placeholder="${esc(placeholder)}">${value}</textarea>`
    : `<input class="fp-in" id="${id}" value="${value}" placeholder="${esc(placeholder)}">`;
  return `<div class="fp-field">
    <label for="${id}">${esc(label)}</label>
    ${control}
    ${max ? `<p class="fp-count" data-count-for="${id}" data-max="${max}"></p>` : ''}
  </div>`;
}

function select(key, label, options, blank) {
  const id = `fp-${key}`;
  const chosen = p()[key] ?? '';
  return `<div class="fp-field">
    <label for="${id}">${esc(label)}</label>
    <select class="fp-in" id="${id}">
      <option value="">${esc(blank)}</option>
      ${options.map((o) => `<option${o === chosen ? ' selected' : ''}>${esc(o)}</option>`).join('')}
    </select>
  </div>`;
}

function chips(key, label, options, max) {
  const chosen = p()[key] ?? [];
  return `<div class="fp-field">
    <label>${esc(label)}</label>
    <div class="fp-chips" data-chips="${key}" data-max="${max}">
      ${options.map((o) => `<button type="button" class="fp-chip${chosen.includes(o) ? ' on' : ''}" data-value="${esc(o)}">${esc(o)}</button>`).join('')}
    </div>
  </div>`;
}

/* ── render ──────────────────────────────────────────────────────────────── */

function render() {
  if (!panel) return;
  const box = $('.fp-panel', panel);
  const t = data.taxonomy;
  const s = STEPS[step - 1];
  const c = data.completeness;

  box.innerHTML = `
    <div class="fp-head">
      <button class="fp-x" type="button" aria-label="Close">✕</button>
      <span class="fp-eyebrow">◆ Founder profile</span>
      <h2>${esc(s.title)}</h2>
      <p>${esc(s.help)}</p>
      <div class="fp-steps">${[1, 2, 3].map((i) => `<i class="${step >= i ? 'on' : ''}"></i>`).join('')}</div>
    </div>

    <div class="fp-body">${body(t)}</div>

    <div class="fp-slot"></div>

    <div class="fp-foot">
      ${step > 1 ? '<button class="fp-btn" type="button" data-act="back">Back</button>' : ''}
      <div class="fp-meter">
        <span>Profile ${c.pct}% complete</span>
        <span class="fp-bar"><i style="transform:scaleX(${c.pct / 100})"></i></span>
      </div>
      <button class="fp-btn primary" type="button" data-act="next">
        ${step < 3 ? 'Save & continue' : 'Save profile'}
      </button>
    </div>`;

  wire(box);
}

function body(t) {
  if (step === 1) {
    return `
      <div class="fp-row">
        ${nameField()}
        ${text('company', 'Company or project', 'PetCare Labs')}
      </div>
      <div class="fp-row">
        ${text('role', 'Your role', 'Founder & CEO')}
        ${text('location', 'Where you are', 'Bengaluru, India')}
      </div>
      ${text('oneLiner', 'One line on what you are building', 'Online vet consultations for Indian pet owners.', { max: 180 })}
      <div class="fp-row">
        ${text('website', 'Website', 'petcarelabs.com')}
        ${text('linkedin', 'LinkedIn', 'linkedin.com/in/…')}
      </div>`;
  }

  if (step === 2) {
    return `
      <div class="fp-row">
        ${select('stage', 'Stage', t.stages, 'Pick one')}
        ${select('market', 'Primary market', t.markets, 'Pick one')}
      </div>
      <div class="fp-row three">
        ${select('teamSize', 'Team size', t.teamSizes, 'Pick one')}
        ${select('funding', 'Funding', t.funding, 'Pick one')}
        ${select('revenue', 'Revenue', t.revenue, 'Pick one')}
      </div>
      ${chips('domains', 'Your domain — up to 4', t.domains, 4)}
      ${text('about', 'The company in a paragraph', 'What you sell, who buys it, and how it reaches them. What you have proved so far, and what you have not.', { long: true, max: 1200 })}`;
  }

  return `
    ${chips('challenges', 'What you are stuck on — up to 5', t.challenges, 5)}
    ${text('askingFor', 'What you want from a mentor', 'We are pre-revenue with 40 pilot users and no idea what to charge. I want somebody who has priced a marketplace in India to tell me what we are getting wrong.', { long: true, max: 400 })}
    ${chips('languages', 'Languages you are comfortable meeting in', t.languages, 5)}
    <div class="fp-note">
      <b>Who sees this.</b> The mentors you book or message, and nobody else. It is not
      public, it is not on a search engine, and none of it is verified — it is context for
      a human being about to give you an hour, so it is worth writing as though they will
      read it, because they will.
    </div>`;
}

function nameField() {
  const value = esc(data.account?.name ?? '');
  return `<div class="fp-field">
    <label for="fp-name">Your name</label>
    <input class="fp-in" id="fp-name" value="${value}" placeholder="Abhishek Jyothi">
  </div>`;
}

/* ── wiring ──────────────────────────────────────────────────────────────── */

function wire(box) {
  $('.fp-x', box).addEventListener('click', closeProfile);

  box.querySelectorAll('.fp-in').forEach((input) => {
    input.addEventListener('input', () => {
      dirty = true;
      const counter = box.querySelector(`[data-count-for="${input.id}"]`);
      if (counter) {
        const max = Number(counter.dataset.max);
        const n = input.value.length;
        counter.textContent = `${n} / ${max}`;
        counter.classList.toggle('over', n > max);
      }
    });
    input.dispatchEvent(new Event('input'));
  });
  /* dispatchEvent above also set `dirty`; the founder has not typed yet. */
  dirty = false;

  box.querySelectorAll('[data-chips]').forEach((group) => {
    const key = group.dataset.chips;
    const max = Number(group.dataset.max);
    group.addEventListener('click', (e) => {
      const chip = e.target.closest('.fp-chip');
      if (!chip) return;
      const value = chip.dataset.value;
      const chosen = p()[key] ?? [];
      const at = chosen.indexOf(value);
      if (at >= 0) chosen.splice(at, 1);
      else if (chosen.length >= max) return;   // the cap is the cap
      else chosen.push(value);
      p()[key] = chosen;
      dirty = true;
      chip.classList.toggle('on');
      /* Grey out what is now unreachable, rather than letting somebody click
         a chip that silently does nothing. */
      group.querySelectorAll('.fp-chip').forEach((c) => {
        c.disabled = chosen.length >= max && !c.classList.contains('on');
      });
    });
    group.querySelectorAll('.fp-chip').forEach((c) => {
      c.disabled = (p()[key] ?? []).length >= max && !c.classList.contains('on');
    });
  });

  const back = box.querySelector('[data-act="back"]');
  if (back) back.addEventListener('click', () => { collect(box); step -= 1; render(); });

  box.querySelector('[data-act="next"]').addEventListener('click', () => advance(box));
}

/** Read every control on the current step back onto the profile. */
function collect(box) {
  box.querySelectorAll('.fp-in').forEach((input) => {
    const key = input.id.replace(/^fp-/, '');
    if (key === 'name') { data.account.name = input.value.trim(); return; }
    data.profile[key] = input.value;
  });
  /* Chips wrote themselves as they were clicked. */
}

async function advance(box) {
  if (saving) return;
  collect(box);
  saving = true;

  const btn = box.querySelector('[data-act="next"]');
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Saving…';

  try {
    const payload = { ...data.profile };
    if (step === 1 && data.account?.name) payload.name = data.account.name;
    const out = await api('PATCH', payload);
    data.profile = out.profile;
    data.completeness = out.completeness;
    paintChip(out.completeness, data.account);
    dirty = false;

    if (step < 3) { step += 1; saving = false; return render(); }
    saving = false;
    finish();
  } catch (err) {
    saving = false;
    btn.disabled = false;
    btn.textContent = label;
    $('.fp-slot', box).innerHTML =
      `<div class="fp-note bad" style="margin:0 26px"><b>Not saved.</b>${esc(err.message)}</div>`;
  }
}

/* ── the end of it ───────────────────────────────────────────────────────── */

function finish() {
  const box = $('.fp-panel', panel);
  const prof = data.profile;
  const c = data.completeness;
  const name = data.account?.name || 'You';

  const tags = [prof.stage, prof.market, ...(prof.domains ?? []).slice(0, 2), ...(prof.challenges ?? []).slice(0, 2)]
    .filter(Boolean);

  box.innerHTML = `
    <div class="fp-done">
      <div class="fp-tick" aria-hidden="true">✓</div>
      <h2>${c.done ? 'Your profile is ready' : `Saved — ${c.pct}% done`}</h2>
      <p>${c.done
        ? 'This is what a mentor reads before they accept your meeting. Now go and find the right one.'
        : 'Everything you filled in is saved. Come back to it any time from the topbar — the more of it there is, the better your shortlist gets.'}</p>
    </div>

    <div class="fp-card">
      <div class="fp-who">
        <span class="fp-av" aria-hidden="true">${esc(initials(name))}</span>
        <div>
          <div class="fp-name">${esc(name)}</div>
          <div class="fp-role">${esc([prof.role, prof.company].filter(Boolean).join(' · ') || 'Founder')}</div>
        </div>
      </div>
      ${prof.oneLiner ? `<p>${esc(prof.oneLiner)}</p>` : ''}
      ${prof.askingFor ? `<p><b>Wants:</b> ${esc(prof.askingFor)}</p>` : ''}
      <div class="fp-tags">${tags.map((t) => `<span class="fp-tag">${esc(t)}</span>`).join('')}</div>
      ${linkRow(prof)}
    </div>

    <div class="fp-done" style="padding-top:18px">
      <div class="fp-actions">
        <button class="fp-btn" type="button" data-act="edit">Keep editing</button>
        <button class="fp-btn primary" type="button" data-act="experts">Find my mentors →</button>
      </div>
    </div>`;

  box.querySelector('[data-act="edit"]').addEventListener('click', () => { step = 1; render(); });
  box.querySelector('[data-act="experts"]').addEventListener('click', () => {
    closeProfile();
    /* The whole reason the questions were asked. A founder who has just
       described what they are stuck on should be looking at people who have
       done it, not back at the page they were on. */
    window.dispatchEvent(new CustomEvent('vwp:go', { detail: { path: '/app/experts' } }));
  });
}

/* ── first run ───────────────────────────────────────────────────────────
   Offered once per account, on the first visit after signing up, and never
   again on its own — a modal that reappears is a modal people learn to
   dismiss without reading. After that it is the topbar chip and nothing
   else. */

const SEEN_KEY = 'vwp.profile.offered';

export async function offerProfileOnce() {
  try {
    const d = await loadProfile();
    if (d.completeness.pct > 0) return;          // already started; not a new account
    if (localStorage.getItem(SEEN_KEY)) return;
    localStorage.setItem(SEEN_KEY, '1');
    await openProfile();
  } catch { /* not a founder, or storage is closed — either way, no prompt */ }
}

/* A framed feature asking for the profile panel.

   Experts prefills its brief from the profile and offers an "Edit profile"
   button beside the note that says so. That button is in a document on
   another port; the panel is here. Same origin only — every feature is
   proxied through this origin, so anything else is not a feature. */
window.addEventListener('message', (e) => {
  if (e.origin !== window.location.origin) return;
  if (e.data?.type !== 'vwp:open-profile') return;
  openProfile();
});

window.VWPProfile = { open: openProfile, close: closeProfile, load: loadProfile };

/* ═══════════════════════════════════════════════════════════════════════════
   ValWithProof — Founder Success Tracker, the founder's page (/app/tracker).

   Three months, six stages. Each stage: meet a mentor for that stage's kind
   of help, then upload a proof — the proof is what opens the next stage.
   Everything here is read from and written to /api/tracker; the gateway
   decides what counts (see gateway/tracker.js). Navigation is a `vwp:go`
   event, which shell.js owns.
   ═══════════════════════════════════════════════════════════════════════════ */

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = (t) => (t ? new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const MAX_FILES = 3;
const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPT = 'image/png,image/jpeg,image/webp,application/pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.txt';

let root = null;
let state = null;
let staged = [];        // files chosen for the current stage's proof
let busy = false;
let err = '';
let editing = false;   // the details form reopened on a running tracker

async function api(method, path, body) {
  const r = await fetch(path, {
    method, credentials: 'same-origin', cache: 'no-store',
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.detail || d.error || `the server answered ${r.status}`);
  return d;
}

const readAsDataUrl = (f) => new Promise((res, rej) => {
  const fr = new FileReader();
  fr.onload = () => res(fr.result);
  fr.onerror = () => rej(new Error('could not read ' + f.name));
  fr.readAsDataURL(f);
});

const opts = (list, cur, ph) => `<option value="">${esc(ph)}</option>`
  + [...new Set([...(cur && !list.includes(cur) ? [cur] : []), ...list])]
    .map((v) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(v)}</option>`).join('');

/* Step one, always: who you are and what you are building. The stages open
   once the starred fields are filled in (the gateway checks the same list). */
function detailsForm() {
  const d = state.details ?? {};
  const tx = state.taxonomy ?? { stages: [], sectors: [], teamSizes: [] };
  const fresh = !state.tracker;
  const f = (id, label, val, { req = false, ph = '', max = 120, area = false } = {}) => `
    <div class="tk-f"><label class="tk-lbl" for="tkd-${id}">${esc(label)}${req ? ' <em>*</em>' : ''}</label>
    ${area ? `<textarea id="tkd-${id}" class="tk-in" data-d="${id}" maxlength="${max}" placeholder="${esc(ph)}">${esc(val)}</textarea>`
      : `<input id="tkd-${id}" class="tk-in" data-d="${id}" maxlength="${max}" placeholder="${esc(ph)}" value="${esc(val)}">`}</div>`;
  const sel = (id, label, list, val, ph, req = false) => `
    <div class="tk-f"><label class="tk-lbl" for="tkd-${id}">${esc(label)}${req ? ' <em>*</em>' : ''}</label>
    <select id="tkd-${id}" class="tk-in tk-sel" data-d="${id}">${opts(list, val, ph)}</select></div>`;
  return `
  <div class="tk-card tk-form">
    <div class="tk-form-hd">
      <span class="tk-eyebrow">${fresh ? 'Step 1 of 2 · Founder details' : 'Founder details'}</span>
      <h2>${fresh ? 'Tell us about you and your startup' : 'Edit your founder details'}</h2>
      <p>${fresh ? 'Your six stages open as soon as this is saved. Mentors you meet for a stage see these details.'
        : 'Changes show wherever mentors read your profile.'}</p>
    </div>
    <div class="tk-grid">
      ${f('name', 'Your name', d.name, { req: true, ph: 'Enter your name', max: 80 })}
      ${f('company', 'Startup name', d.company, { req: true, ph: 'e.g. KiranaOS', max: 80 })}
      ${f('role', 'Your role', d.role, { ph: 'e.g. Founder & CEO', max: 80 })}
      ${f('location', 'City', d.location, { req: true, ph: 'e.g. Hyderabad', max: 80 })}
      ${sel('stage', 'Current stage', tx.stages, d.stage, 'Choose a stage', true)}
      ${sel('sector', 'Sector', tx.sectors, d.sector, 'Choose a sector', true)}
      ${sel('teamSize', 'Team size', tx.teamSizes, d.teamSize, 'Choose team size')}
      ${f('linkedin', 'LinkedIn', d.linkedin, { ph: 'linkedin.com/in/…', max: 200 })}
    </div>
    ${f('oneLiner', 'What you are building (one line)', d.oneLiner, { req: true, ph: 'e.g. Inventory and credit for neighbourhood stores', max: 180 })}
    ${f('about', 'The problem and your solution', d.about, { ph: 'Who has the problem, how you solve it, and why now', max: 1200, area: true })}
    ${f('website', 'Website', d.website, { ph: 'https://…', max: 200 })}
    <div class="tk-row" style="margin-top:16px">
      <button class="btn btn-primary" data-act="save-details" ${busy ? 'disabled' : ''}>${busy ? 'Saving…' : fresh ? 'Save & open my stages' : 'Save details'}</button>
      ${!fresh && editing ? '<button class="btn btn-ghost" data-act="cancel-details">Cancel</button>' : ''}
      <span class="tk-help" style="margin:0"><em>*</em> required</span>
    </div>
  </div>
  ${fresh ? intro() : ''}`;
}

function detailsCard() {
  const d = state.details ?? {};
  const ini = (d.name || 'F').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const chip = (v) => (v ? `<span class="tk-pill">${esc(v)}</span>` : '');
  const link = (u) => (u ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(u.replace(/^https?:\/\//, '').replace(/\/$/, ''))} ↗</a>` : '');
  return `
  <div class="tk-card tk-me">
    ${d.photo ? `<img class="tk-av" src="${esc(d.photo)}" alt="">` : `<span class="tk-av">${esc(ini)}</span>`}
    <div class="tk-me-b">
      <div class="tk-me-hd"><b>${esc(d.name)}</b><span>${esc([d.role, d.company].filter(Boolean).join(' · '))}</span></div>
      ${d.oneLiner ? `<p>${esc(d.oneLiner)}</p>` : ''}
      <div class="tk-chips">${chip(d.stage)}${chip(d.sector)}${chip(d.location)}${chip(d.teamSize ? 'Team ' + d.teamSize : '')}</div>
      ${(d.linkedin || d.website) ? `<div class="tk-links">${link(d.linkedin)}${link(d.website)}</div>` : ''}
    </div>
    <button class="btn btn-ghost" data-act="edit-details">Edit details</button>
  </div>`;
}

function intro() {
  const rows = (state?.stages ?? []).map((s) =>
    `<div>${s.n}. ${esc(s.milestone)}</div><div>${esc(s.mentorRole)}</div>`).join('');
  return `
  <div class="tk-card tk-intro">
    <span class="tk-eyebrow">Step 2 · Your six stages</span>
    <div class="tk-map">
      <div class="tk-mh">Founder milestone</div><div class="tk-mh">Mentor's role</div>
      ${rows}
    </div>
    <ul class="tk-rules">
      <li>At every stage you meet a mentor online for that stage — the same mentor as before or a different one.</li>
      <li>After the meeting, upload a proof of the milestone. The proof moves you to the next stage.</li>
      <li>Only the mentor you met for a stage can see that stage's proof.</li>
    </ul>
  </div>`;
}

function summary(t) {
  const pct = Math.round((t.done / 6) * 100);
  const cur = state.stages.find((s) => s.status === 'current');
  return `
  <div class="tk-card tk-sum">
    <div><b>${t.done}/6</b><span>stages complete</span><div class="tk-bar"><i style="width:${pct}%"></i></div></div>
    <div><b>${t.finished ? '—' : esc(cur ? 'Stage ' + cur.n : '—')}</b><span>${t.finished ? 'all stages done' : esc(cur?.milestone ?? '')}</span></div>
    <div><b>${t.daysLeft}</b><span>days left of 90</span></div>
    <div><b style="font-size:16px;padding-top:5px">${fmtDate(t.endsAt)}</b><span>started ${fmtDate(t.startedAt)}</span></div>
  </div>`;
}

function pill(s) {
  if (s.status === 'completed') return '<span class="tk-pill ok">Completed</span>';
  if (s.status === 'current') return s.overdue ? '<span class="tk-pill late">Current · overdue</span>' : '<span class="tk-pill now">Current</span>';
  return '<span class="tk-pill">Locked</span>';
}

function proofView(p, { mine = true } = {}) {
  if (!p) return '';
  const files = (p.files ?? []).map((f) =>
    `<a class="tk-file" href="/api/tracker/proof/${encodeURIComponent(f.id)}${/^image\//.test(f.type) ? '?inline=1' : ''}" target="_blank" rel="noopener">📎 ${esc(f.name)}</a>`).join('');
  return `
    ${p.note ? `<p class="tk-note">${esc(p.note)}</p>` : ''}
    ${p.link ? `<p class="tk-done-line">Link: <a href="${esc(p.link)}" target="_blank" rel="noopener noreferrer">${esc(p.link.replace(/^https?:\/\//, ''))} ↗</a></p>` : ''}
    ${files ? `<div class="tk-files">${files}</div>` : ''}`;
}

function currentBody(s) {
  const meetings = state.eligibleMeetings ?? [];
  const m = s.meeting;
  const step1 = m
    ? `<div class="tk-step done"><h4><i>✓</i>Meeting with ${esc(m.mentorName)}</h4>
         <p>${esc(fmtDate(m.at))}${m.topic ? ' · ' + esc(m.topic) : ''}</p></div>`
    : `<div class="tk-step"><h4><i>1</i>Meet a mentor for ${esc(s.mentorRole.toLowerCase())}</h4>
         <p>Have an online meeting with a mentor about this stage — the same mentor as before or a new one. Once it is over, attach it here.</p>
         ${meetings.length ? `
           <div class="tk-row">
             <select class="tk-in" data-f="meeting" aria-label="Choose the meeting for this stage">
               ${meetings.map((x) => `<option value="${esc(x.id)}">${esc(x.mentorName)} — ${esc(fmtDate(x.at))}${x.topic ? ' · ' + esc(x.topic.slice(0, 40)) : ''}</option>`).join('')}
             </select>
             <button class="btn btn-primary" data-act="attach" ${busy ? 'disabled' : ''}>Attach meeting</button>
           </div>`
         : `<p class="tk-help">No finished meeting to attach yet. Book a session, meet, then come back here.</p>`}
         <div class="tk-row"><button class="btn btn-ghost" data-act="book">Find a mentor for ${esc(s.mentorRole.toLowerCase())}</button></div>
       </div>`;

  const chips = staged.map((f, i) =>
    `<span class="tk-file">📎 ${esc(f.name)}<button data-act="unstage" data-i="${i}" aria-label="Remove ${esc(f.name)}">✕</button></span>`).join('');
  const step2 = `
    <div class="tk-step${m ? '' : ' locked'}"><h4><i>2</i>Upload your proof</h4>
      <p>${esc(s.proofHint)}</p>
      ${m ? `
        <label class="tk-lbl" for="tkNote">What you achieved</label>
        <textarea id="tkNote" class="tk-in" data-f="note" maxlength="2000" placeholder="A few lines on what this proves"></textarea>
        <label class="tk-lbl" for="tkLink">Link (optional)</label>
        <input id="tkLink" class="tk-in" data-f="link" maxlength="500" placeholder="https://…">
        <label class="tk-lbl">Files (up to ${MAX_FILES}, 5 MB each)</label>
        <div class="tk-row" style="margin-top:0">
          <label class="btn btn-ghost" style="cursor:pointer">Choose files
            <input type="file" data-f="files" multiple accept="${ACCEPT}" hidden></label>
        </div>
        ${chips ? `<div class="tk-files">${chips}</div>` : ''}
        <div class="tk-row"><button class="btn btn-primary" data-act="proof" ${busy ? 'disabled' : ''}>${busy ? 'Uploading…' : 'Submit proof & complete stage ' + s.n}</button></div>
        <p class="tk-help">Only ${esc(m.mentorName)}, your mentor for this stage, can see this proof.</p>`
      : '<p class="tk-help">Attach this stage\'s meeting first.</p>'}
    </div>`;
  return `<div class="tk-body">${step1}${step2}</div>`;
}

function stageCard(s) {
  const body = s.status === 'current' ? currentBody(s)
    : s.status === 'completed' ? `<div class="tk-body"><div class="tk-step done">
        <h4><i>✓</i>Completed ${esc(fmtDate(s.completedAt))}${s.meeting ? ' · met ' + esc(s.meeting.mentorName) : ''}</h4>
        ${proofView(s.proof)}</div></div>`
      : '';
  return `
  <div class="tk-card tk-st ${s.status}" id="tk-${s.key}">
    <div class="tk-n">${s.status === 'completed' ? '✓' : s.n}</div>
    <div>
      <div class="tk-hd">
        <h3>Stage ${s.n} · ${esc(s.milestone)}</h3>
        ${pill(s)}
      </div>
      <p class="tk-role">Mentor's role: <b>${esc(s.mentorRole)}</b> <span class="tk-due">· target ${esc(fmtDate(s.targetAt))}</span></p>
      ${body}
    </div>
  </div>`;
}

function paint() {
  if (!root) return;
  const note = root.querySelector('[data-f="note"]')?.value ?? '';
  const link = root.querySelector('[data-f="link"]')?.value ?? '';
  const draft = readDetails();
  const t = state?.tracker;
  const showForm = state && (!t || editing || (state.missingDetails ?? []).length > 0);
  root.innerHTML = `
  <div class="tk">
    <h1>Founder Success Tracker</h1>
    <p class="tk-sub">Three months, six stages — from a defined idea to a scaled business. Meet a mentor at each
      stage, upload your proof, and move on to the next.</p>
    ${err ? `<div class="tk-card" style="padding:12px 16px;margin:0 0 16px"><span class="tk-err" style="margin:0">${esc(err)}</span></div>` : ''}
    ${state === null ? '<div class="tk-card" style="padding:18px">Loading…</div>'
      : showForm ? detailsForm()
      : `${detailsCard()}${t.finished ? `<div class="tk-card tk-win"><span style="font-size:22px">🏁</span><div><b>All six stages complete.</b>
            <div class="tk-due">Finished ${esc(fmtDate(t.finishedAt))} — from a defined idea to a scaled business.</div></div></div>` : ''}
         ${summary(t)}
         <div class="tk-stages">${state.stages.map(stageCard).join('')}</div>`}
  </div>`;
  const n = root.querySelector('[data-f="note"]'); if (n) n.value = note;
  const l = root.querySelector('[data-f="link"]'); if (l) l.value = link;
  /* A re-render (an error, a busy state) must not throw away what was typed. */
  if (draft) for (const [k, v] of Object.entries(draft)) {
    const x = root.querySelector(`[data-d="${k}"]`); if (x) x.value = v;
  }
}

function readDetails() {
  const fields = root?.querySelectorAll('[data-d]');
  if (!fields || !fields.length) return null;
  const out = {};
  fields.forEach((x) => { out[x.dataset.d] = x.value; });
  return out;
}

async function load() {
  try { state = await api('GET', '/api/tracker'); err = ''; }
  catch (e) { err = e.message; state = state ?? { tracker: null, stages: [], eligibleMeetings: [] }; }
  paint();
}

async function act(e) {
  const b = e.target.closest('[data-act]');
  if (!b || busy) return;
  const what = b.dataset.act;
  const cur = state?.stages?.find((s) => s.status === 'current');
  if (what === 'book') {
    window.dispatchEvent(new CustomEvent('vwp:go', { detail: { path: '/app/mentors' } }));
    return;
  }
  if (what === 'unstage') { staged.splice(Number(b.dataset.i), 1); paint(); return; }
  if (what === 'edit-details') { editing = true; err = ''; paint(); root.querySelector('.tk-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  if (what === 'cancel-details') { editing = false; err = ''; paint(); return; }
  busy = true; err = ''; paint();
  try {
    if (what === 'save-details') {
      const d = readDetails() ?? {};
      const need = [['name', 'your name'], ['company', 'your startup name'], ['oneLiner', 'what you are building'],
        ['stage', 'your current stage'], ['sector', 'your sector'], ['location', 'your city']]
        .filter(([k]) => !String(d[k] ?? '').trim()).map(([, w]) => w);
      if (need.length) throw new Error('Please fill in ' + need.join(', ') + '.');
      const prev = state.details?.domains ?? [];
      await api('PATCH', '/api/founder/profile', {
        name: d.name.trim(), company: d.company, role: d.role, location: d.location, stage: d.stage,
        teamSize: d.teamSize, linkedin: d.linkedin, website: d.website, oneLiner: d.oneLiner, about: d.about,
        domains: [d.sector, ...prev.filter((x) => x !== d.sector)].slice(0, 4),
      });
      state = state.tracker ? await api('GET', '/api/tracker') : await api('POST', '/api/tracker/start');
      editing = false;
      root.querySelectorAll('[data-d]').forEach((x) => x.remove());   // saved: do not restore the draft over the new values
    }
    if (what === 'attach' && cur) {
      const meetingId = root.querySelector('[data-f="meeting"]')?.value;
      state = await api('POST', `/api/tracker/stage/${cur.key}/meeting`, { meetingId });
    }
    if (what === 'proof' && cur) {
      const note = root.querySelector('[data-f="note"]')?.value ?? '';
      const link = root.querySelector('[data-f="link"]')?.value ?? '';
      if (!staged.length && !link.trim()) throw new Error('Add a file or a link as your proof.');
      const files = await Promise.all(staged.map(async (f) => ({ name: f.name, dataUrl: await readAsDataUrl(f) })));
      state = await api('POST', `/api/tracker/stage/${cur.key}/proof`, { note, link, files });
      staged = [];
      const nt = root.querySelector('[data-f="note"]'); if (nt) nt.value = '';
      const lk = root.querySelector('[data-f="link"]'); if (lk) lk.value = '';
    }
  } catch (x) { err = x.message; }
  busy = false;
  paint();
  if (what === 'proof' && !err) {
    const next = state?.stages?.find((s) => s.status === 'current');
    if (next) document.getElementById('tk-' + next.key)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

function pick(e) {
  const input = e.target.closest('[data-f="files"]');
  if (!input) return;
  err = '';
  for (const f of input.files ?? []) {
    if (staged.length >= MAX_FILES) { err = `Up to ${MAX_FILES} files per proof.`; break; }
    if (f.size > MAX_BYTES) { err = `${f.name} is over 5 MB.`; continue; }
    staged.push(f);
  }
  paint();
}

/** Called by shell.js every time /app/tracker is shown. */
export function showTracker(el) {
  if (!root) {
    root = el;
    root.addEventListener('click', act);
    root.addEventListener('change', pick);
  }
  load();
}

/* ── the dashboard card ─────────────────────────────────────────────────
   The tracker at a glance on the Idea dashboard, and the one next thing to
   do on it — above all, a finished meeting waiting to be attached, which is
   the moment right after a session ends when a founder is most likely to
   forget. */
export async function mountTrackerCard(el) {
  if (!el) return;
  let d;
  try { d = await api('GET', '/api/tracker'); } catch { el.hidden = true; return; }
  const t = d.tracker;
  const go = '<a class="btn btn-primary" href="/app/tracker">';
  let body;
  if (!t) {
    body = `<div class="tkc-l"><b>Founder Success Tracker</b>
        <span>Six stages in three months — a mentor meeting and a proof at each one.</span></div>
      ${go}Start the tracker</a>`;
  } else {
    const cur = d.stages.find((s) => s.status === 'current');
    const pct = Math.round((t.done / 6) * 100);
    let next = '';
    if (t.finished) next = 'All six stages complete.';
    else if (cur && !cur.meeting && d.eligibleMeetings?.length) {
      const m = d.eligibleMeetings[0];
      next = `Your meeting with <b>${esc(m.mentorName)}</b> is over — attach it to Stage ${cur.n}.`;
    } else if (cur && cur.meeting) next = `Upload your proof for Stage ${cur.n} to move on.`;
    else if (cur) next = `Next: meet a mentor for ${esc(cur.mentorRole.toLowerCase())}.`;
    body = `<div class="tkc-l">
        <b>Success tracker · ${t.finished ? 'complete' : `Stage ${cur?.n} of 6 — ${esc(cur?.milestone ?? '')}`}</b>
        <span>${next} ${cur?.overdue ? '<em class="tkc-late">Behind target</em>' : ''}</span>
        <div class="tkc-bar"><i style="width:${pct}%"></i></div>
      </div>
      <div class="tkc-r"><b>${t.done}/6</b><span>${t.daysLeft} days left</span></div>
      ${go}${t.finished ? 'View' : 'Open tracker'}</a>`;
  }
  el.innerHTML = `<div class="tkc-in">${body}</div>`;
  el.hidden = false;
}

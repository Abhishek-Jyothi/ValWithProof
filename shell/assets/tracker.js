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

function intro() {
  const rows = (state?.stages ?? []).map((s) =>
    `<div>${s.n}. ${esc(s.milestone)}</div><div>${esc(s.mentorRole)}</div>`).join('');
  return `
  <div class="tk-card tk-intro">
    <div class="tk-map">
      <div class="tk-mh">Founder milestone</div><div class="tk-mh">Mentor's role</div>
      ${rows}
    </div>
    <ul class="tk-rules">
      <li>At every stage you meet a mentor online for that stage — the same mentor as before or a different one.</li>
      <li>After the meeting, upload a proof of the milestone. The proof moves you to the next stage.</li>
      <li>Only the mentor you met for a stage can see that stage's proof.</li>
    </ul>
    <button class="btn btn-primary" data-act="start" ${busy ? 'disabled' : ''}>Start my 90 days</button>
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
  const t = state?.tracker;
  root.innerHTML = `
  <div class="tk">
    <h1>Founder Success Tracker</h1>
    <p class="tk-sub">Three months, six stages — from a defined idea to a scaled business. Meet a mentor at each
      stage, upload your proof, and move on to the next.</p>
    ${err ? `<div class="tk-card" style="padding:12px 16px;margin:0 0 16px"><span class="tk-err" style="margin:0">${esc(err)}</span></div>` : ''}
    ${state === null ? '<div class="tk-card" style="padding:18px">Loading…</div>'
      : !t ? intro()
      : `${t.finished ? `<div class="tk-card tk-win"><span style="font-size:22px">🏁</span><div><b>All six stages complete.</b>
            <div class="tk-due">Finished ${esc(fmtDate(t.finishedAt))} — from a defined idea to a scaled business.</div></div></div>` : ''}
         ${summary(t)}
         <div class="tk-stages">${state.stages.map(stageCard).join('')}</div>`}
  </div>`;
  const n = root.querySelector('[data-f="note"]'); if (n) n.value = note;
  const l = root.querySelector('[data-f="link"]'); if (l) l.value = link;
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
  busy = true; err = ''; paint();
  try {
    if (what === 'start') state = await api('POST', '/api/tracker/start');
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

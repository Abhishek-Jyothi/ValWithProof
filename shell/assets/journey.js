/* ═══════════════════════════════════════════════════════════════════════════
   ValWithProof — the validation journey, drawn.

   The founder app was four tools behind one input box. You wrote an idea, the
   shell handed it to each feature as `?idea=`, and that was the entire
   connection: nothing knew whether any of them had been run, so a score did
   not survive a reload and no part of the product could tell you what you had
   already learned about your own idea.

   This panel is the product's answer to "what have I actually got". One idea,
   five steps, what each one found, and the single next thing worth doing. It
   reads /api/journey and it writes nothing except by asking the gateway to
   run a step — the results live in gateway/journey.js, which is what makes
   them survive the tab.

   THREE RULES THIS FILE KEEPS.

     It never invents a number. Everything rendered here came out of an engine
     that produced it deterministically; there is no "estimated", no "roughly"
     and no rounding that changes a claim. A panel that summarised would be
     the one place in this product where a figure had no evidence behind it.

     It never reaches into a frame, and it does not route. Navigation is a
     `vwp:go` event, which shell.js owns — the same contract profile.js uses,
     and the reason the shell can stay the only router.

     It polls only while something is running. A panel that fetched every two
     seconds forever would be a background load on every idle tab for a page
     that changes when a person presses a button.
   ═══════════════════════════════════════════════════════════════════════════ */

const $ = (sel) => document.querySelector(sel);

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* The word on the pill. Deliberately lowercase and deliberately plain — a
   founder should not have to learn what "unavailable" means in this product
   as distinct from "off". */
const WORDS = {
  todo:        'not run yet',
  running:     'running',
  done:        'done',
  stale:       'idea changed',
  off:         'not deployed',
  unavailable: 'not answering',
  failed:      'failed',
};

/* Where each step lives, for the link that opens it in full. `pitch` is a
   hash route inside the Experts app and has a module id of its own — see
   MODULES in gateway/config.js. */
const ROUTE = {
  score: '/app/reports',
  prototype: '/app/prototypes',
  apis: '/app/apis',
  mentor: '/app/experts',
  pitch: '/app/pitch',
};

const OPEN = {
  score: 'Open Reports',
  prototype: 'Open Prototypes',
  apis: 'Open the API planner',
  mentor: 'Find mentors',
  pitch: 'Open Investor Pitch',
};

let view = null;
let timer = null;
let el = null;
let busy = false;

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? String(v) : '—');

const when = (ms) => {
  if (!ms) return '';
  const mins = Math.round((Date.now() - ms) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

const fact = (value, label) => `<div class="jy-fact"><b>${esc(value)}</b><span>${esc(label)}</span></div>`;
const chips = (list) => (list?.length
  ? `<div class="jy-chips">${list.map((c) => `<span class="jy-chip">${esc(c)}</span>`).join('')}</div>`
  : '');

/* ── what each step found ───────────────────────────────────────────────
   One function per step, and each one renders only fields the engine
   actually returned. A missing field is left out rather than shown as a
   zero: "0 comparables" and "we did not get that back" are different facts
   and the product must not say the first when it means the second. */

function bodyScore(s) {
  if (!s) return '';
  const out = [];
  out.push(`<div class="jy-facts">
    ${s.total != null ? fact(`${s.total}/100`, s.band ? String(s.band) : 'score') : ''}
    ${s.confidence != null ? fact(`${Math.round(s.confidence * (s.confidence <= 1 ? 100 : 1))}%`, 'confidence') : ''}
    ${s.comparables ? fact(String(s.comparables), 'comparables found') : ''}
    ${s.records ? fact(Number(s.records).toLocaleString('en-IN'), 'records searched') : ''}
  </div>`);
  if (s.recommendation) out.push(`<p class="jy-said">${esc(s.recommendation)}</p>`);
  if (s.examples?.length) {
    out.push(`<ul class="jy-list">${s.examples.map((e) => `<li><b>${esc(e.name)}</b>${
      e.industry ? ` — ${esc(e.industry)}` : ''}${e.country ? `, ${esc(e.country)}` : ''}${
      e.status ? ` · ${esc(e.status)}` : ''}</li>`).join('')}</ul>`);
  }
  if (s.risks?.length) out.push(`<ul class="jy-list"><li><b>Biggest risk</b> — ${esc(s.risks[0])}</li></ul>`);
  if (s.tooVague) {
    out.push('<p class="jy-said">The engine judged the idea too vague to score confidently. '
      + 'Say who the customer is, what it does for them and how it reaches them, then run it again.</p>');
  }
  return out.join('');
}

function bodyPrototype(s) {
  if (!s) return '';
  const out = [];
  out.push(`<div class="jy-facts">
    ${s.screens != null ? fact(num(s.screens), 'screens') : ''}
    ${s.flows != null ? fact(num(s.flows), 'user flows') : ''}
    ${s.features != null ? fact(num(s.features), 'features read') : ''}
    ${s.entities != null ? fact(num(s.entities), 'data entities') : ''}
  </div>`);
  const said = [s.productName, s.template, s.industry, s.theme].filter(Boolean);
  if (said.length) out.push(`<p class="jy-said">${esc(said.join(' · '))}</p>`);
  out.push(chips(s.screenTitles));
  return out.join('');
}

function bodyApis(s) {
  if (!s) return '';
  const out = [];
  out.push(`<div class="jy-facts">
    ${s.total != null ? fact(num(s.total), 'capabilities matched') : ''}
    ${s.monthly != null ? fact(`${s.currency === 'INR' ? '₹' : '$'}${s.monthly}`, 'estimated monthly') : ''}
    ${s.catalogue != null ? fact(Number(s.catalogue).toLocaleString('en-IN'), 'APIs in the catalogue') : ''}
  </div>`);
  if (s.picks?.length) {
    out.push(`<ul class="jy-list">${s.picks.slice(0, 4).map((p) => `<li><b>${esc(p.name)}</b> — ${
      esc(p.feature)}${p.freeTier ? ' · free tier' : ''}</li>`).join('')}</ul>`);
  }
  out.push(chips((s.features ?? []).slice(0, 8)));
  return out.join('');
}

function bodyMentor(s) {
  if (!s) return '';
  const out = [];
  out.push(`<div class="jy-facts">
    ${fact(num(s.total), 'sessions booked')}
    ${s.upcoming ? fact(num(s.upcoming), 'coming up') : ''}
    ${s.completed ? fact(num(s.completed), 'completed') : ''}
  </div>`);
  if (s.mentor) {
    out.push(`<p class="jy-said">With <b>${esc(s.mentor)}</b>${
      s.state ? ` — ${esc(s.state)}` : ''}${s.topic ? `. ${esc(s.topic)}` : ''}</p>`);
  }
  return out.join('');
}

function bodyPitch(s) {
  if (!s) return '';
  return `<p class="jy-said">${esc(s.company ? `${s.company} is registered` : 'Registered')}${
    s.state ? ` — ${esc(s.state)}` : ''}${s.total > 1 ? ` · ${s.total} in total` : ''}.</p>`;
}

const BODY = {
  score: bodyScore, prototype: bodyPrototype, apis: bodyApis, mentor: bodyMentor, pitch: bodyPitch,
};

/* ── one card ───────────────────────────────────────────────────────────── */

function card(step, index) {
  const state = step.status ?? 'todo';
  const shows = state === 'done' || state === 'stale';
  const body = shows ? (BODY[step.id]?.(step.summary) ?? '') : '';

  const notes = [];
  if (state === 'stale') {
    notes.push('<p class="jy-said">You have edited the idea since this was run, '
      + 'so this answer is about the older wording.</p>');
  }
  if (state === 'off') {
    /* Not an error, and it must not be drawn as one. Red here told founders
       something had gone wrong with their idea when the truth is that this
       image does not carry that engine — a fact about the deployment, which
       they can do nothing about and should not be alarmed by. */
    notes.push('<p class="jy-note">This deployment does not carry that engine. '
      + 'Nothing here will start it — it runs in full on a local install, or on an image built to include it.</p>');
  } else if (step.error && !shows) {
    notes.push(`<p class="jy-err">${esc(step.error)}</p>`);
  }

  /* What the button says, and whether there is one. A step whose engine is
     not in this deployment gets no button at all — an action that can only
     fail is worse than an honest absence. */
  const acts = [];
  if (step.runnable && state !== 'off') {
    const label = state === 'running' ? 'Running…'
      : state === 'done' ? 'Run it again'
      : state === 'stale' ? 'Run it on the new wording'
      : state === 'todo' ? step.verb
      : 'Try again';
    acts.push(`<button class="jy-mini${state === 'todo' || state === 'stale' ? ' go' : ''}"
      data-run="${esc(step.id)}"${state === 'running' ? ' disabled' : ''}>${esc(label)}</button>`);
  }
  if (state !== 'off') {
    acts.push(`<a class="jy-link" href="${esc(ROUTE[step.id] ?? '/app')}">${esc(OPEN[step.id] ?? 'Open')} →</a>`);
  }
  if (shows && step.id === 'score' && step.summary?.pdfUrl) {
    acts.push(`<a class="jy-link" href="${esc(step.summary.pdfUrl)}" target="_blank" rel="noopener">Download the PDF →</a>`);
  }
  if (shows && step.at) acts.push(`<span class="jy-when">${esc(when(step.at))}</span>`);

  return `<li class="jy-card" data-state="${esc(state)}" data-step="${esc(step.id)}">
    <div class="jy-top">
      <span class="jy-num">${state === 'done' ? '✓' : index + 1}</span>
      <div class="jy-hd-txt">
        <h3>${esc(step.name)}</h3>
        <p>${esc(step.line)}</p>
      </div>
      <span class="jy-state">${esc(WORDS[state] ?? state)}</span>
    </div>
    ${body || notes.length ? `<div class="jy-body">${notes.join('')}${body}</div>` : ''}
    ${acts.length ? `<div class="jy-acts">${acts.join('')}</div>` : ''}
  </li>`;
}

/* ── the headline ───────────────────────────────────────────────────────── */

function proof(steps) {
  const score = steps.find((s) => s.id === 'score');
  if (!score || !(score.status === 'done' || score.status === 'stale') || score.summary?.total == null) return '';
  const s = score.summary;
  const conf = s.confidence == null ? null
    : Math.round(s.confidence * (s.confidence <= 1 ? 100 : 1));
  return `<div class="jy-proof">
    <div class="jy-score"><b>${esc(String(s.total))}</b><span>/100</span></div>
    <div class="jy-proof-said">
      <b>${esc(s.band ?? 'Scored')}${score.status === 'stale' ? ' — on the older wording' : ''}</b>
      <p>${esc(s.recommendation ?? '')}</p>
    </div>
    <div class="jy-proof-meta">${s.comparables ? `${s.comparables} comparables` : ''}${
      s.records ? ` · ${Number(s.records).toLocaleString('en-IN')} records` : ''}${
      conf != null ? ` · ${conf}% confidence` : ''}</div>
  </div>`;
}

/* ── the whole panel ────────────────────────────────────────────────────── */

function paint() {
  if (!el) return;
  if (!view || !view.idea) { el.hidden = true; return; }
  el.hidden = false;

  const steps = view.steps ?? [];
  const done = steps.filter((s) => s.status === 'done').length;
  const anyRunnable = steps.some((s) => s.runnable && s.status !== 'running' && s.status !== 'done');
  const running = (view.running ?? []).length > 0;

  el.innerHTML = `
    <div class="jy-hd">
      <div class="jy-hd-l">
        <h2>Your validation</h2>
        <p>${esc(view.idea.title ?? '')}</p>
      </div>
      <div class="jy-hd-r">
        <div class="jy-bar" role="progressbar" aria-valuenow="${done}" aria-valuemin="0"
             aria-valuemax="${steps.length}" aria-label="Steps completed">
          <i style="width:${steps.length ? Math.round((done / steps.length) * 100) : 0}%"></i>
        </div>
        <span class="jy-count">${done} of ${steps.length}</span>
        ${anyRunnable ? `<button class="jy-mini go" id="jyRunAll"${running || busy ? ' disabled' : ''}>${
          running ? 'Running…' : 'Run every step'}</button>` : ''}
      </div>
    </div>
    ${proof(steps)}
    ${view.next?.id && view.next.id !== 'idea' ? `<div class="jy-next">
      <div class="jy-next-t"><b>Next — ${esc(view.next.label)}</b><span>${esc(view.next.why ?? '')}</span></div>
      <button class="jy-mini go" data-next="${esc(view.next.id)}">Do it</button>
    </div>` : ''}
    <ol class="jy-steps">${steps.map(card).join('')}</ol>`;
}

/* ── talking to the gateway ─────────────────────────────────────────────── */

async function load() {
  try {
    const r = await fetch('/api/journey', { cache: 'no-store', credentials: 'same-origin' });
    if (!r.ok) { view = null; paint(); return; }
    view = await r.json();
  } catch {
    /* Leave the last good view on screen. A panel that empties itself because
       one poll failed is worse than a panel that is a few seconds behind. */
    return;
  }
  paint();
  schedule();
}

/* Poll only while the gateway says something is running, and stop the moment
   it is not. Two seconds is the shell's own cadence for /api/health. */
function schedule() {
  clearTimeout(timer);
  if ((view?.running ?? []).length) timer = setTimeout(load, 2000);
}

async function run(steps) {
  if (busy) return;
  busy = true;
  /* Painted before the request lands. Pressing a button and watching nothing
     happen for a second is how somebody presses it twice. */
  for (const s of (view?.steps ?? [])) {
    if ((!steps || steps.includes(s.id)) && s.runnable) s.status = 'running';
  }
  paint();
  try {
    const r = await fetch('/api/journey/run', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(steps ? { steps } : {}),
    });
    if (r.ok) view = await r.json();
  } catch { /* the poll below tells the truth either way */ }
  busy = false;
  paint();
  clearTimeout(timer);
  timer = setTimeout(load, 700);
}

/* ── wiring ─────────────────────────────────────────────────────────────── */

function wire() {
  el.addEventListener('click', (ev) => {
    const runOne = ev.target.closest('[data-run]');
    if (runOne) { run([runOne.dataset.run]); return; }
    if (ev.target.closest('#jyRunAll')) { run(null); return; }

    const next = ev.target.closest('[data-next]');
    if (next) {
      const id = next.dataset.next;
      const step = (view?.steps ?? []).find((s) => s.id === id);
      /* The two derived steps are not run here — they are done somewhere
         else, by booking a mentor or registering a pitch — so "Do it" for
         those means "take me there". */
      if (step?.runnable) run([id]);
      else window.dispatchEvent(new CustomEvent('vwp:go', { detail: { path: ROUTE[id] ?? '/app' } }));
    }
  });

  /* The idea changed under us — saved, switched to another one, or deleted.
     shell.js owns the idea and says so; this panel does not guess.

     `run: true` is the Validate button. A founder who has just written their
     idea and pressed the one button on the page has asked for the whole
     thing, and making them press a second button here to start it would be
     the product asking twice. */
  window.addEventListener('vwp:idea', async (ev) => {
    clearTimeout(timer);
    await load();
    if (ev?.detail?.run && view?.idea) await run(null);
  });
}

export function mountJourney() {
  el = $('#journey');
  if (!el) return;
  wire();
  load();
}

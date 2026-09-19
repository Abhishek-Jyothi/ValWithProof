/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — the validation journey.

   The product had four engines and no memory of them.

   A founder wrote an idea, the shell handed it to each feature as `?idea=`,
   and that was the whole of the connection: four iframes, four answers, and
   nothing anywhere that knew whether any of them had been run. Close the tab
   and the score was gone. Open Experts and it could not tell you that the
   idea you were about to spend an hour of a mentor's time on had scored 41.
   The engines were connected by a query string and by nothing else.

   A VALIDATION is a record now. One idea, the steps that have been run over
   it, and what each one found — kept, so that "validate your startup idea
   with proof" survives a page reload and reads as one thing rather than as
   four tools with the same input box.

   ── what is stored, and what is not ──────────────────────────────────────

   Three steps are RUN and their answers are kept here: the score, the
   prototype and the API plan. Each one is a single call to an engine the
   gateway is already proxying, made from the server rather than from a frame,
   so the answer lands somewhere the product can read it afterwards.

   Two more steps are DERIVED and nothing about them is stored here: whether
   a mentor has been booked, and whether the idea has been put in front of
   investors. Both of those already have a record of their own — a booking, a
   pitch — and a second copy of a fact that lives somewhere else is a second
   copy that can disagree with it. `derive()` in server.js reads them live.

   What is kept per step is a SUMMARY, not the engine's answer. A validation
   response carries eighty comparables and a prototype carries every screen;
   storing them would put megabytes into a JSON document that is rewritten on
   every save, to show a headline number and three examples. The engine is
   still there, one click away, for the whole thing.

   ── staleness ────────────────────────────────────────────────────────────

   A score belongs to the words that produced it. Editing the idea and leaving
   yesterday's 68 on screen is the product telling a founder something it does
   not know any more, so every step records the text it was run against and
   `stale` is a first-class status. Nothing is silently recomputed: the
   founder is told the results are behind and asked, because re-running is
   seconds of somebody else's CPU and the choice is theirs.

   ── no language model ────────────────────────────────────────────────────

   Nothing here generates prose. Every number and every sentence this module
   stores came out of an engine that produced it deterministically, and the
   next-step guidance is a lookup over statuses. The product's constraint
   holds through the layer that joins the engines together, which is where it
   would have been easiest to break.
   ───────────────────────────────────────────────────────────────────────── */

import { mutate, readJson } from './money/store.js';
import { snapshot } from './supervisor.js';

const FILE = 'journeys';
const FALLBACK = { journeys: [] };

/* Same cap as ideas.js, for the same reason: one row per idea, and a founder
   cannot have more ideas than that. */
const KEEP_PER_FOUNDER = 60;

/* ══════════════════════════════════════════════════════════════════ steps ══

   The three that are run here. `service` is the supervisor id that has to be
   up for the step to be possible — which is how a deployment that ships
   Experts and not Reports says "not part of this deployment" instead of
   spinning forever. */

export const STEPS = [
  {
    id: 'score',
    module: 'reports',
    service: 'reports-api',
    name: 'Score the idea',
    verb: 'Score it',
    line: 'Against 278,288 real market records — comparables, personas, pricing and a PDF.',
    /* The Reports engine holds a ~190 MB index and may be its own service on
       a free plan, where the first request of the day wakes the machine. Two
       minutes is not generous, it is honest about a cold start. */
    timeoutMs: 120_000,
  },
  {
    id: 'prototype',
    module: 'prototypes',
    service: 'prototypes',
    name: 'Build the screens',
    verb: 'Build it',
    line: 'A themed, navigable prototype generated from the same words — no design brief, no model.',
    timeoutMs: 45_000,
  },
  {
    id: 'apis',
    module: 'apis',
    service: 'apis-server',
    name: 'Plan the build',
    verb: 'Plan it',
    line: 'The capabilities the idea implies, matched against a catalogue of real APIs with costs.',
    timeoutMs: 45_000,
  },
];

export const STEP_IDS = STEPS.map((s) => s.id);
const stepById = (id) => STEPS.find((s) => s.id === id) ?? null;

/* ══════════════════════════════════════════════════ which words produced it ══

   FNV-1a over the idea text. Not a security hash and not trying to be — the
   question it answers is "is this the same paragraph the score was run
   against", and for that a fast 32-bit fingerprint in eight characters is
   exactly right. A collision would show a founder a stale score as current;
   at one in four billion per edit, against the cost of carrying a full copy
   of the text on every step, that is the correct trade. */
export function textKey(text) {
  const s = String(text ?? '');
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

const blank = () => ({ status: 'todo', at: null, ms: null, key: null, summary: null, error: null });

function emptyRow(founderId, ideaId, key) {
  const now = Date.now();
  const steps = {};
  for (const s of STEPS) steps[s.id] = blank();
  return { ideaId, founderId, key, createdAt: now, updatedAt: now, steps };
}

/** Every step, with `stale` resolved against the idea as it reads today. */
function withStaleness(row, key) {
  const steps = {};
  for (const s of STEPS) {
    const cur = row.steps?.[s.id] ?? blank();
    const stale = cur.status === 'done' && cur.key && key && cur.key !== key;
    steps[s.id] = stale ? { ...cur, status: 'stale' } : cur;
  }
  return { ...row, steps };
}

/* ══════════════════════════════════════════════════════════════════ reads ══ */

/** The journey for one idea, or a blank one. Never null — an idea with
 *  nothing run against it is a journey at step zero, not an absence. */
export async function forIdea(founderId, ideaId, text) {
  const store = await readJson(FILE, FALLBACK);
  const key = textKey(text);
  const row = store.journeys.find((r) => r.ideaId === ideaId && r.founderId === founderId);
  return withStaleness(row ?? emptyRow(founderId, ideaId, key), key);
}

/**
 * The journeys for a list of ideas, in ONE read of the document.
 *
 * For the mentor's browse list, which draws up to sixty ideas at a time:
 * calling forIdea() per row would read the same document sixty times. Each
 * entry is keyed by idea id and has its staleness already resolved against
 * the text as it reads today, because that is the only version of the text
 * anybody else is going to see.
 *
 * Returns the STORED shape. What a mentor may be shown of it is decided in
 * server.js, next to the rest of the redaction, and not here.
 */
export async function manyFor(rows) {
  const store = await readJson(FILE, FALLBACK);
  const out = new Map();
  for (const r of rows) {
    if (!r?.ideaId) continue;
    const key = textKey(r.text);
    const found = store.journeys.find((x) => x.ideaId === r.ideaId && x.founderId === r.founderId);
    out.set(r.ideaId, withStaleness(found ?? emptyRow(r.founderId, r.ideaId, key), key));
  }
  return out;
}

/** Every journey this founder has, keyed by idea — for the history list,
 *  which shows how far each idea got without loading five of them. */
export async function progressFor(founderId) {
  const store = await readJson(FILE, FALLBACK);
  const out = {};
  for (const r of store.journeys) {
    if (r.founderId !== founderId) continue;
    out[r.ideaId] = STEP_IDS.filter((id) => r.steps?.[id]?.status === 'done').length;
  }
  return out;
}

/**
 * How the validation layer is doing, across everybody.
 *
 * For the administrator's System screen. Counts only — no idea text, no
 * founder, no summary: the question this answers is whether the engines are
 * producing anything, and the answer must not require reading a single
 * person's private paragraph.
 */
export async function stats() {
  const store = await readJson(FILE, FALLBACK);
  const byStep = {};
  for (const id of STEP_IDS) byStep[id] = { done: 0, failed: 0, unavailable: 0, off: 0, running: 0, todo: 0 };
  let ideas = 0;
  let complete = 0;
  let lastAt = 0;
  for (const row of store.journeys) {
    ideas += 1;
    let done = 0;
    for (const id of STEP_IDS) {
      const st = row.steps?.[id];
      const word = st?.status ?? 'todo';
      if (byStep[id][word] != null) byStep[id][word] += 1;
      if (word === 'done') { done += 1; lastAt = Math.max(lastAt, st.at ?? 0); }
    }
    if (done === STEP_IDS.length) complete += 1;
  }
  return {
    ideas,
    complete,
    lastAt,
    steps: byStep,
    /* Anything that ended badly, across every step. The number an operator
       actually wants: "is something broken". */
    failing: STEP_IDS.reduce((t, id) => t + byStep[id].failed + byStep[id].unavailable, 0),
  };
}

/* ══════════════════════════════════════════════════════════════════ writes ══ */

async function patchStep(founderId, ideaId, stepId, patch, key) {
  return mutate(FILE, FALLBACK, (store) => {
    const rows = store.journeys.filter((r) => r.founderId === founderId);
    const found = store.journeys.find((r) => r.ideaId === ideaId && r.founderId === founderId);
    const base = found ?? emptyRow(founderId, ideaId, key);
    const next = {
      ...base,
      key: key ?? base.key,
      updatedAt: Date.now(),
      steps: { ...base.steps, [stepId]: { ...(base.steps?.[stepId] ?? blank()), ...patch } },
    };

    let journeys;
    if (found) {
      journeys = store.journeys.map((r) => (r === found ? next : r));
    } else {
      /* Trim this founder's oldest and nobody else's, exactly as ideas.js
         does — a busy founder must not be able to evict a quiet one's row. */
      const theirs = [next, ...rows].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, KEEP_PER_FOUNDER);
      const keep = new Set(theirs.map((r) => r.ideaId));
      journeys = [...store.journeys.filter((r) => r.founderId !== founderId || keep.has(r.ideaId)), next];
    }
    return { value: { ...store, journeys }, out: next };
  });
}

/** An idea that has been deleted has no journey. Called from the delete
 *  route, so a founder who removes an idea does not leave its score behind in
 *  a second file nobody thinks about. */
export async function removeForIdea(founderId, ideaId) {
  return mutate(FILE, FALLBACK, (store) => ({
    value: { ...store, journeys: store.journeys.filter((r) => !(r.ideaId === ideaId && r.founderId === founderId)) },
    out: true,
  }));
}

/* ═══════════════════════════════════════════════════════ reaching an engine ══

   Server-side, over loopback or to whatever origin the rule names, with the
   supervisor's own view of whether the process is up. Three failure modes and
   they are deliberately different words to a founder:

     off          this image does not ship that engine. Nothing will fix it
                  here and the card says so rather than offering a button.
     unavailable  the engine exists and is not answering — starting, crashed,
                  or asleep. Worth trying again.
     failed       the engine answered and refused, or the answer made no
                  sense. Its own message is shown.                          */

function service(serviceId) {
  return snapshot().find((s) => s.id === serviceId) ?? null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Wait for an engine that exists but is not answering yet.
 *
 * Not politeness. The three engines are separate processes and one of them
 * may be a separate SERVICE on a plan that puts it to sleep, so "up" is a
 * thing that becomes true some seconds after the gateway is ready to take
 * requests. Without this, a founder who signs in and presses the button in
 * the first half-minute of a deploy is told the engine is not answering —
 * which is true for another four seconds and then stops being true, leaving
 * a failed card and nothing to explain it.
 *
 * Bounded by the step's own timeout, so waiting can never cost more than the
 * call was already allowed to take.
 */
async function waitReady(serviceId, deadline) {
  for (;;) {
    const svc = service(serviceId);
    if (!svc || svc.status === 'off' || svc.ready) return svc;
    if (Date.now() >= deadline) return svc;
    await sleep(400);
  }
}

/**
 * Whether each engine could answer right now: `off`, `waking` or `ready`.
 *
 * Read before anything is run, so a deployment that does not ship an engine
 * says so on the card instead of offering a button that can only fail. The
 * three words are the supervisor's own, not a guess from a failed request.
 */
export function availability() {
  const snap = snapshot();
  const out = {};
  for (const s of STEPS) {
    const svc = snap.find((x) => x.id === s.service);
    out[s.id] = (!svc || svc.status === 'off') ? 'off' : (svc.ready ? 'ready' : 'waking');
  }
  return out;
}

async function callEngine(step, body) {
  let svc = service(step.service);
  if (!svc || svc.status === 'off') {
    return { ok: false, status: 'off', error: 'Not part of this deployment.' };
  }
  /* Half the step's budget at most: waiting then working is still inside what
     the caller allowed, and a founder polling a card marked "running" is
     being told the truth throughout. */
  if (!svc.ready) svc = await waitReady(step.service, Date.now() + Math.min(step.timeoutMs / 2, 60_000));
  if (!svc || svc.status === 'off') {
    return { ok: false, status: 'off', error: 'Not part of this deployment.' };
  }

  const origin = svc.origin || (svc.port ? `http://127.0.0.1:${svc.port}` : null);
  if (!origin) return { ok: false, status: 'unavailable', error: 'The engine has no address.' };

  /* One retry, and only for a connection that never landed. An engine that
     ANSWERED — with a 400, a 500, anything — has been asked, and asking twice
     is a second load on a small instance for an answer that will not change.
     A socket refused in the second after a process binds its port is the case
     this is for, and it is common enough to be worth the lines. */
  let res;
  let err = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (attempt) await sleep(1200);
    try {
      res = await fetch(`${origin}${step.path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(step.timeoutMs),
      });
      err = null;
      break;
    } catch (e) {
      err = e;
      /* A timeout is not a connection that never landed — the engine has the
         request and is working on it. Retrying doubles the load on the thing
         that is already too slow. */
      if (e?.name === 'TimeoutError' || e?.name === 'AbortError') break;
    }
  }
  if (err) {
    const timedOut = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    return {
      ok: false,
      status: 'unavailable',
      error: timedOut
        ? 'The engine did not answer in time. It may still be waking up — try again in a moment.'
        : 'The engine is not answering yet. Give it a moment and run it again.',
    };
  }

  let data = null;
  try { data = await res.json(); } catch { data = null; }

  if (!res.ok) {
    /* FastAPI says `detail`, Express says `error` or `message`, the
       prototype engine says `error`. Take whichever is there and keep it
       short — this goes on a card, not into a log. */
    const said = data?.detail ?? data?.error?.message ?? data?.error ?? data?.message ?? null;
    return { ok: false, status: 'failed', error: String(said ?? `The engine answered ${res.status}.`).slice(0, 300) };
  }
  if (!data || typeof data !== 'object') {
    return { ok: false, status: 'failed', error: 'The engine answered with something that was not a result.' };
  }
  return { ok: true, data };
}

/* ═══════════════════════════════════════════════════════════════ summaries ══

   What is kept out of each engine's answer. Small, flat and already true —
   no derivation beyond rounding and taking the first few of a list, because
   a number this module invented would be a number with no evidence behind
   it, in a product whose whole claim is the opposite. */

const str = (v, n = 220) => (v == null ? null : String(v).slice(0, n));
const few = (v, n = 3, len = 220) => (Array.isArray(v) ? v.slice(0, n).map((x) => str(x, len)).filter(Boolean) : []);
const round1 = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 10) / 10 : null);

function summariseScore(d) {
  const sc = d.score ?? {};
  return {
    reportId: str(d.report_id, 40),
    total: round1(sc.total),
    band: str(sc.band, 40),
    recommendation: str(sc.recommendation, 300),
    confidence: round1(sc.confidence),
    tooVague: sc.idea_too_vague === true,
    components: (Array.isArray(sc.components) ? sc.components : []).slice(0, 8).map((c) => ({
      label: str(c.label ?? c.name, 60),
      score: round1(c.score ?? c.value),
    })).filter((c) => c.label),
    comparables: Array.isArray(d.comparables) ? d.comparables.length : 0,
    /* Three names a founder can go and look up. The point of the score is
       that somebody else already did this; these are who. */
    examples: (Array.isArray(d.comparables) ? d.comparables : []).slice(0, 3).map((r) => ({
      name: str(r.startup_name, 80),
      industry: str(r.sub_industry ?? r.industry, 60),
      country: str(r.country, 60),
      year: r.founded_year ?? null,
      status: str(r.status, 40),
    })).filter((r) => r.name),
    risks: few(d.risks, 3, 300),
    nextSteps: few(d.next_steps, 3, 300),
    records: d.index?.n_records ?? d.stats?.corpus_size ?? null,
    /* The path the Reports engine names, which the gateway already proxies —
       see the `/api/report` rule in config.js. */
    pdfUrl: d.report_id ? `/api/report/${d.report_id}.pdf` : null,
  };
}

function summarisePrototype(d) {
  const c = d.counts ?? {};
  return {
    buildId: str(d.buildId, 60),
    previewId: str(d.previewId, 60),
    productName: str(d.productName, 80),
    template: str(d.template?.label ?? d.template?.id, 60),
    industry: str(d.industry, 60),
    theme: str(d.theme?.label ?? d.theme?.name ?? d.theme?.id, 60),
    screens: c.screens ?? null,
    flows: c.flows ?? null,
    features: c.features ?? null,
    entities: c.entities ?? null,
    rules: c.rules ?? null,
    /* Six titles is enough to recognise your own product in a list and short
       enough to sit on a card. */
    screenTitles: (Array.isArray(d.screens) ? d.screens : []).slice(0, 6).map((s) => str(s.title, 60)).filter(Boolean),
  };
}

function summariseApis(d) {
  const recs = Array.isArray(d.recommendations) ? d.recommendations : [];
  return {
    features: few(d.features, 8, 60),
    picks: recs.slice(0, 6).map((r) => ({
      feature: str(r.feature, 60),
      name: str(r.recommended?.name, 60),
      category: str(r.recommended?.category, 60),
      freeTier: r.recommended?.hasFreeTier === true || r.recommended?.freeTier === true,
    })).filter((p) => p.name),
    total: recs.length,
    monthly: round1(d.costEstimate?.monthlyTotal ?? d.costEstimate?.total ?? null),
    currency: str(d.costEstimate?.currency, 8) ?? 'USD',
    catalogue: d.meta?.catalogueSize ?? null,
    warnings: few(d.meta?.warnings, 2, 200),
  };
}

/* The request each engine wants, and what to keep from what it says back. */
const CALLS = {
  score:     { path: '/api/validate',  body: (idea) => ({ idea: idea.slice(0, 2000) }), keep: summariseScore },
  prototype: { path: '/api/prototype', body: (idea) => ({ idea }),                      keep: summarisePrototype },
  apis:      { path: '/api/recommend', body: (idea) => ({ idea }),                      keep: summariseApis },
};

/* ════════════════════════════════════════════════════════════════ running ══

   One run per founder at a time. Not a queue and not a worker pool: a founder
   pressing the button twice must not put two full validations through three
   engines, and the honest answer to "run it again while it is running" is
   "it is already running".

   The run itself is deliberately NOT awaited by the route that starts it. The
   Reports engine can take a minute from cold and a founder should not be
   watching a hung POST for it — the steps go to `running` in the store, the
   route answers immediately, and the shell polls. Every path out of here
   writes a terminal status, including the ones that throw, because a step
   stuck on `running` forever is the one failure this design could produce
   that a reload would not clear. */

const inFlight = new Map();   // founderId -> Set(stepId)

export const running = (founderId) => [...(inFlight.get(founderId) ?? [])];
export const isRunning = (founderId) => (inFlight.get(founderId)?.size ?? 0) > 0;

function mark(founderId, stepId, on) {
  const set = inFlight.get(founderId) ?? new Set();
  if (on) set.add(stepId); else set.delete(stepId);
  if (set.size) inFlight.set(founderId, set); else inFlight.delete(founderId);
}

async function runStep(founderId, ideaId, text, key, stepId) {
  const step = stepById(stepId);
  const call = CALLS[stepId];
  if (!step || !call) return;

  mark(founderId, stepId, true);
  const started = Date.now();
  try {
    await patchStep(founderId, ideaId, stepId, { status: 'running', error: null }, key);
    const out = await callEngine({ ...step, path: call.path }, call.body(text));
    if (!out.ok) {
      await patchStep(founderId, ideaId, stepId,
        { status: out.status, at: Date.now(), ms: Date.now() - started, error: out.error }, key);
      return;
    }
    let summary = null;
    try { summary = call.keep(out.data); } catch { summary = null; }
    if (!summary) {
      await patchStep(founderId, ideaId, stepId,
        { status: 'failed', at: Date.now(), ms: Date.now() - started, error: 'The answer could not be read.' }, key);
      return;
    }
    await patchStep(founderId, ideaId, stepId,
      { status: 'done', at: Date.now(), ms: Date.now() - started, key, summary, error: null }, key);
  } catch (err) {
    /* Anything at all. A step that throws must still land somewhere a founder
       can see, and this process must not go down over one engine. */
    try {
      await patchStep(founderId, ideaId, stepId,
        { status: 'failed', at: Date.now(), ms: Date.now() - started, error: String(err?.message ?? err).slice(0, 300) }, key);
    } catch { /* the store is the thing that is broken; nothing to add */ }
  } finally {
    mark(founderId, stepId, false);
  }
}

/**
 * Run some or all of the three steps over one idea, in the background.
 *
 * Returns the step ids that were actually started. Sequential rather than
 * parallel, and in STEPS order, because the score is the headline a founder
 * is waiting for and three engines starting at once on a small instance makes
 * all three slower than the one that matters.
 */
export function run(founderId, ideaId, text, which = STEP_IDS) {
  const wanted = STEP_IDS.filter((id) => which.includes(id) && !inFlight.get(founderId)?.has(id));
  if (!wanted.length) return [];
  const key = textKey(text);

  /* Not awaited. The catch is not decoration: an unhandled rejection here
     would be a founder pressing a button and taking the gateway with them. */
  (async () => {
    for (const id of wanted) await runStep(founderId, ideaId, text, key, id);
  })().catch(() => { /* runStep records its own failures */ });

  return wanted;
}

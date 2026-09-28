/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — the Founder Success Tracker.

   Three months, six stages. Each stage is a founder milestone paired with
   the kind of help a mentor gives at that point:

     1  Idea defined             — idea evaluation
     2  Market validated         — market research
     3  MVP developed            — product guidance
     4  First customer acquired  — go-to-market strategy
     5  Revenue generated        — business growth
     6  Business scaled          — expansion strategy

   The rules, as the founders-and-mentors sketch set them:

     • every stage needs an online meeting with a mentor — the same mentor as
       the stage before or a different one;
     • once that meeting has happened, the founder uploads a proof, and the
       proof is what moves them to the next stage;
     • a mentor sees recent updates from the founders they have mentored;
     • ONLY the stage's mentor may open the proof uploaded for that stage.

   "A meeting happened" is a fact the gateway already records, not a claim the
   founder makes: a meeting room (data/meetings.json) with this founder on it
   that somebody actually entered and that has ended. The route is handed the
   founder's rooms by server.js; this file never reads another module's state.

   Proof files live in the durable store (one collection per file), not in
   data/uploads, because data/uploads does not survive a redeploy on a host
   without a disk and a proof that vanishes is a stage that un-happens.
   ───────────────────────────────────────────────────────────────────────── */

import { mutate, readJson, invalidate, id as mkid } from './money/store.js';
import * as files from './files.js';

const FILE = 'founder_tracker';
const FALLBACK = { trackers: {} };

export const DAYS = 90;
const DAY = 24 * 3600 * 1000;
export const PROOF_MAX_FILES = 3;
export const PROOF_MAX_BYTES = 5 * 1024 * 1024;

export const STAGES = [
  { key: 'idea',      n: 1, milestone: 'Idea defined',            mentorRole: 'Idea evaluation',
    proofHint: 'A one-page problem / solution statement, customer persona, or the validation report.' },
  { key: 'market',    n: 2, milestone: 'Market validated',        mentorRole: 'Market research',
    proofHint: 'Survey results, customer interview notes, waitlist sign-ups, or competitor analysis.' },
  { key: 'mvp',       n: 3, milestone: 'MVP developed',           mentorRole: 'Product guidance',
    proofHint: 'A link to the working MVP, a demo video, or screenshots of the product.' },
  { key: 'customer',  n: 4, milestone: 'First customer acquired', mentorRole: 'Go-to-market strategy',
    proofHint: 'A signed LOI, an invoice, an order confirmation or a customer testimonial.' },
  { key: 'revenue',   n: 5, milestone: 'Revenue generated',       mentorRole: 'Business growth',
    proofHint: 'A payment-gateway dashboard screenshot, invoices, or a revenue statement.' },
  { key: 'scale',     n: 6, milestone: 'Business scaled',         mentorRole: 'Expansion strategy',
    proofHint: 'Growth metrics, new-market launch, hiring, or a funding announcement.' },
];
const KEYS = STAGES.map((s) => s.key);
export const stageOf = (key) => STAGES.find((s) => s.key === key) ?? null;

/* ── founder details ──────────────────────────────────────────────────
   The tracker opens on the founder's details, and the stages only appear once
   they are filled in. They are the founder's PROFILE fields (founders.js) —
   one record, so the mentor reading a profile and the mentor reading a
   tracker read the same thing — and these are the ones the tracker needs. */
export const REQUIRED_DETAILS = [
  ['name', 'your name'],
  ['company', 'your startup name'],
  ['oneLiner', 'what you are building'],
  ['stage', 'your current stage'],
  ['sector', 'your sector'],
  ['location', 'your city'],
];

/** The tracker's view of a founder's details, from their account + profile. */
export function detailsOf(name, profile) {
  const p = profile ?? {};
  return {
    name: String(name ?? '').trim(),
    company: p.company ?? '',
    role: p.role ?? '',
    oneLiner: p.oneLiner ?? '',
    about: p.about ?? '',
    stage: p.stage ?? '',
    sector: (p.domains ?? [])[0] ?? '',
    domains: p.domains ?? [],
    teamSize: p.teamSize ?? '',
    location: p.location ?? '',
    website: p.website ?? '',
    linkedin: p.linkedin ?? '',
    photo: p.photo ?? '',
  };
}

/** Which required details are still missing, as words for a sentence. */
export function missingDetails(details) {
  return REQUIRED_DETAILS.filter(([k]) => !String(details?.[k] ?? '').trim()).map(([, w]) => w);
}

/* Two weeks and a bit per stage, so the six add up to the ninety days. */
const targetFor = (startedAt, i) => startedAt + Math.round(((i + 1) * DAYS) / STAGES.length) * DAY;

const clip = (s, n) => String(s ?? '').trim().slice(0, n);

/* ── meetings ─────────────────────────────────────────────────────────── */

/** When a meeting room ended (or was due to end), or 0 if it cannot be told. */
function endOf(m) {
  if (m.endedAt) return Number(m.endedAt);
  const mins = Number(m.durationMin) || 45;
  if (m.startedAt) return Number(m.startedAt) + mins * 60000;
  if (m.date) return Date.parse(`${m.date}T00:00:00Z`) + (Number(m.utcHour) || 0) * 3600000 + mins * 60000;
  return 0;
}

/**
 * A meeting counts for a stage when it took place: somebody entered the room,
 * it was not cancelled, and it is over.
 */
export function attended(m, now = Date.now()) {
  if (!m || m.status === 'cancelled') return false;
  if (!m.startedAt) return false;
  if (m.status === 'done') return true;
  const end = endOf(m);
  return end > 0 && end <= now;
}

const meetingView = (m) => ({
  id: m.id,
  mentorId: m.mentorId,
  mentorName: m.mentorName || 'Mentor',
  topic: m.topic || '',
  at: Number(m.startedAt) || endOf(m) || Number(m.createdAt) || 0,
});

/* ── reading ──────────────────────────────────────────────────────────── */

export async function get(founderId) {
  const store = await readJson(FILE, FALLBACK);
  return store.trackers?.[founderId] ?? null;
}

export async function all() {
  return (await readJson(FILE, FALLBACK)).trackers ?? {};
}

/** Which stage is open: the first one not completed, or null when all six are. */
export function currentKey(t) {
  if (!t) return null;
  return KEYS.find((k) => t.stages?.[k]?.status !== 'completed') ?? null;
}

/**
 * The tracker as its founder sees it: every stage with its target date and
 * state, plus the meetings they could still attach to the open stage.
 */
export function founderView(t, rooms, now = Date.now()) {
  const used = new Set(Object.values(t?.stages ?? {}).map((s) => s?.meeting?.id).filter(Boolean));
  const eligible = (rooms ?? [])
    .filter((m) => attended(m, now) && !used.has(m.id))
    .map(meetingView)
    .sort((a, b) => b.at - a.at);
  if (!t) return { tracker: null, stages: STAGES, eligibleMeetings: eligible, now };

  const cur = currentKey(t);
  const stages = STAGES.map((s, i) => {
    const st = t.stages?.[s.key] ?? {};
    const status = st.status === 'completed' ? 'completed' : s.key === cur ? 'current' : 'locked';
    return {
      ...s,
      status,
      targetAt: targetFor(t.startedAt, i),
      overdue: status !== 'completed' && targetFor(t.startedAt, i) < now,
      meeting: st.meeting ?? null,
      proof: st.proof ?? null,
      completedAt: st.completedAt ?? null,
    };
  });
  const done = stages.filter((s) => s.status === 'completed').length;
  return {
    tracker: {
      startedAt: t.startedAt,
      endsAt: t.startedAt + DAYS * DAY,
      daysLeft: Math.max(0, Math.ceil((t.startedAt + DAYS * DAY - now) / DAY)),
      current: cur,
      done,
      finished: done === STAGES.length,
      finishedAt: t.finishedAt ?? null,
    },
    stages,
    eligibleMeetings: eligible,
    now,
  };
}

/* ── writing ──────────────────────────────────────────────────────────── */

const fail = (code, message, status = 409) => Object.assign(new Error(message), { code, status });

export async function start(founderId, now = Date.now()) {
  return mutate(FILE, FALLBACK, (store) => {
    const have = store.trackers?.[founderId];
    if (have) return { value: undefined, out: have };
    const t = { founderId, startedAt: now, stages: {}, events: [] };
    t.events.push({ at: now, kind: 'started' });
    return { value: { ...store, trackers: { ...(store.trackers ?? {}), [founderId]: t } }, out: t };
  });
}

/**
 * Attach a meeting the founder attended to the stage they are on.
 * `room` is the gateway's own record of that meeting — the caller looked it
 * up by id among THIS founder's rooms, so a founder cannot name someone
 * else's meeting.
 */
export async function linkMeeting(founderId, stageKey, room, now = Date.now()) {
  if (!stageOf(stageKey)) throw fail('bad_stage', 'no such stage', 404);
  if (!room) throw fail('bad_meeting', 'that meeting is not one of yours', 404);
  if (!attended(room, now)) throw fail('not_attended', 'That meeting has not taken place yet — attach it once it is over.');
  return mutate(FILE, FALLBACK, (store) => {
    const t = store.trackers?.[founderId];
    if (!t) throw fail('not_started', 'Start your tracker first.');
    if (currentKey(t) !== stageKey) throw fail('not_current', 'You can only work on the stage you are on.');
    const other = Object.entries(t.stages ?? {}).find(([k, s]) => k !== stageKey && s?.meeting?.id === room.id);
    if (other) throw fail('meeting_used', `That meeting is already the meeting for stage ${stageOf(other[0]).n}.`);
    const st = t.stages?.[stageKey] ?? {};
    if (st.proof) throw fail('has_proof', 'This stage already has its proof.');
    const meeting = { ...meetingView(room), linkedAt: now };
    const next = {
      ...t,
      stages: { ...t.stages, [stageKey]: { ...st, status: 'current', meeting } },
      events: [...(t.events ?? []), { at: now, kind: 'meeting', stage: stageKey, mentorId: meeting.mentorId, mentorName: meeting.mentorName }].slice(-200),
    };
    return { value: { ...store, trackers: { ...store.trackers, [founderId]: next } }, out: next };
  });
}

/**
 * The proof. Validated file by file (type allowlist, leading bytes, size),
 * stored in the durable store, and — this is the rule — completing the stage.
 */
export async function submitProof(founderId, stageKey, { note = '', link = '', files: incoming = [] } = {}, now = Date.now()) {
  if (!stageOf(stageKey)) throw fail('bad_stage', 'no such stage', 404);
  const cleanNote = clip(note, 2000);
  let cleanLink = clip(link, 500);
  if (cleanLink && !/^https?:\/\//i.test(cleanLink)) cleanLink = 'https://' + cleanLink;
  if (cleanLink) {
    try { const u = new URL(cleanLink); if (!/^https?:$/.test(u.protocol)) throw 0; }
    catch { throw fail('bad_link', 'That link is not a web address.', 400); }
  }
  const list = Array.isArray(incoming) ? incoming : [];
  if (list.length > PROOF_MAX_FILES) throw fail('too_many', `Up to ${PROOF_MAX_FILES} files per proof.`, 400);
  if (!list.length && !cleanLink) throw fail('empty_proof', 'Add a file or a link as your proof.', 400);

  const checked = list.map((f) => files.inspect({ dataUrl: f?.dataUrl, name: f?.name, maxBytes: PROOF_MAX_BYTES }));
  const bad = checked.find((c) => !c.ok);
  if (bad) throw fail('bad_file', bad.error, 400);

  /* Check the stage before writing any bytes, so a refused proof leaves
     nothing behind. The same checks run again inside the critical section. */
  const pre = await get(founderId);
  if (!pre) throw fail('not_started', 'Start your tracker first.');
  if (currentKey(pre) !== stageKey) throw fail('not_current', 'You can only work on the stage you are on.');
  if (!pre.stages?.[stageKey]?.meeting) throw fail('no_meeting', 'Attach the mentor meeting for this stage before uploading its proof.');

  const stored = [];
  for (const c of checked) {
    const fid = mkid('tpf');
    await mutate(`tproof_${fid}`, {}, () => ({
      value: { id: fid, founderId, stage: stageKey, name: c.name, type: c.type, size: c.size, at: now, b64: c.buf.toString('base64') },
      out: null,
    }));
    invalidate(`tproof_${fid}`);
    stored.push({ id: fid, name: c.name, type: c.type, size: c.size });
  }

  return mutate(FILE, FALLBACK, (store) => {
    const t = store.trackers?.[founderId];
    if (!t) throw fail('not_started', 'Start your tracker first.');
    if (currentKey(t) !== stageKey) throw fail('not_current', 'You can only work on the stage you are on.');
    const st = t.stages?.[stageKey] ?? {};
    if (!st.meeting) throw fail('no_meeting', 'Attach the mentor meeting for this stage before uploading its proof.');
    const proof = { note: cleanNote, link: cleanLink, files: stored, at: now };
    const stages = { ...t.stages, [stageKey]: { ...st, status: 'completed', proof, completedAt: now } };
    const finished = KEYS.every((k) => stages[k]?.status === 'completed');
    const next = {
      ...t,
      stages,
      ...(finished ? { finishedAt: now } : {}),
      events: [...(t.events ?? []), { at: now, kind: 'proof', stage: stageKey, mentorId: st.meeting.mentorId, files: stored.length, link: Boolean(cleanLink) },
        ...(finished ? [{ at: now, kind: 'finished' }] : [])].slice(-200),
    };
    return { value: { ...store, trackers: { ...store.trackers, [founderId]: next } }, out: { tracker: next, stage: stages[stageKey], finished } };
  });
}

/* ── proofs: who may open one ─────────────────────────────────────────── */

/**
 * Where a proof file belongs — which founder, which stage — found from the
 * tracker records rather than by reading the file's own collection, so an id
 * nobody uploaded never touches the store (the Supabase driver would create
 * a row for it).
 */
export async function locateProof(fileId) {
  if (!/^tpf_[a-z0-9]+$/.test(String(fileId))) return null;
  for (const [founderId, t] of Object.entries(await all())) {
    for (const [stage, st] of Object.entries(t.stages ?? {})) {
      const f = (st?.proof?.files ?? []).find((x) => x.id === fileId);
      if (f) return { founderId, stage, file: f, mentorId: st.meeting?.mentorId ?? null };
    }
  }
  return null;
}

/** The stored bytes of a located proof. Read and dropped from the cache again. */
export async function proofBytes(fileId) {
  const rec = await readJson(`tproof_${fileId}`, {});
  invalidate(`tproof_${fileId}`);
  return rec && rec.id === fileId && rec.b64 ? rec : null;
}

/**
 * The founder who uploaded it, an administrator, or the mentor whose meeting
 * is the meeting of the stage it proves. Nobody else — not the founder's
 * other mentors, and not the mentor of a different stage.
 */
export function mayOpenProof(session, loc) {
  if (!session || !loc) return false;
  if (session.role === 'admin') return true;
  if (session.role === 'founder') return session.sub === loc.founderId;
  if (session.role === 'mentor') return Boolean(loc.mentorId) && loc.mentorId === session.sub;
  return false;
}

/* ── the mentor's side ────────────────────────────────────────────────── */

/**
 * Every founder who has attached a meeting with this mentor to a stage, with
 * their progress, and the recent updates across all of them. Each stage says
 * whether this mentor is its mentor; only those stages carry the proof.
 */
export async function mentorView(mentorId, { nameOf = () => null } = {}) {
  const trackers = await all();
  const founders = [];
  const updates = [];
  for (const [fid, t] of Object.entries(trackers)) {
    const mine = Object.values(t.stages ?? {}).some((s) => s?.meeting?.mentorId === mentorId);
    if (!mine) continue;
    const view = founderView(t, []);
    const who = (await nameOf(fid)) ?? {};
    founders.push({
      founderId: fid,
      name: who.name ?? 'A founder',
      company: who.company ?? '',
      photo: who.photo ?? '',
      oneLiner: who.oneLiner ?? '',
      sector: who.sector ?? '',
      location: who.location ?? '',
      ...view.tracker,
      stages: view.stages.map((s) => {
        const isMine = s.meeting?.mentorId === mentorId;
        return {
          key: s.key, n: s.n, milestone: s.milestone, mentorRole: s.mentorRole,
          status: s.status, targetAt: s.targetAt, overdue: s.overdue, completedAt: s.completedAt,
          mentorName: s.meeting?.mentorName ?? null,
          isMine,
          hasProof: Boolean(s.proof),
          proof: isMine ? s.proof : null,
        };
      }),
    });
    for (const e of t.events ?? []) {
      if (e.kind === 'started') continue;
      const st = e.stage ? stageOf(e.stage) : null;
      updates.push({
        founderId: fid,
        founderName: who.name ?? 'A founder',
        at: e.at,
        kind: e.kind,
        stage: e.stage ?? null,
        stageN: st?.n ?? null,
        milestone: st?.milestone ?? null,
        withYou: e.mentorId === mentorId,
        mentorName: e.mentorName ?? null,
      });
    }
  }
  founders.sort((a, b) => b.done - a.done || b.startedAt - a.startedAt);
  updates.sort((a, b) => b.at - a.at);
  return { founders, updates: updates.slice(0, 60) };
}

/* ── one line of progress, for every place outside the tracker page ─────
   The founder's dashboard card, a mentor looking at a founder's profile, and
   the admin console all want the same five facts and nothing else. */
export function summary(t, now = Date.now()) {
  if (!t) return { started: false };
  const v = founderView(t, [], now);
  const cur = v.stages.find((s) => s.status === 'current') ?? null;
  return {
    started: true,
    startedAt: t.startedAt,
    done: v.tracker.done,
    finished: v.tracker.finished,
    daysLeft: v.tracker.daysLeft,
    stageN: cur?.n ?? null,
    milestone: cur?.milestone ?? null,
    overdue: Boolean(cur?.overdue),
  };
}

/** Every tracker, for the admin console: progress, stage mentors, proofs. */
export async function adminList(nameOf, now = Date.now()) {
  const out = [];
  for (const [fid, t] of Object.entries(await all())) {
    const v = founderView(t, [], now);
    const who = (await nameOf(fid)) ?? {};
    out.push({
      founderId: fid,
      name: who.name || 'A founder',
      company: who.company || '',
      oneLiner: who.oneLiner || '',
      ...summary(t, now),
      endsAt: v.tracker.endsAt,
      lastActivity: Math.max(t.startedAt, ...(t.events ?? []).map((e) => e.at)),
      stages: v.stages.map((s) => ({
        key: s.key, n: s.n, milestone: s.milestone, mentorRole: s.mentorRole, status: s.status,
        overdue: s.overdue, targetAt: s.targetAt, completedAt: s.completedAt,
        mentorName: s.meeting?.mentorName ?? null, mentorId: s.meeting?.mentorId ?? null,
        proof: s.proof ?? null,
      })),
    });
  }
  return out.sort((a, b) => (b.overdue - a.overdue) || (b.lastActivity - a.lastActivity));
}

/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — investors.

   The third person in the room, and the last one to arrive.

   A founder validates an idea here, builds a prototype from it and takes it
   to a mentor. What happened next was that they left. The product's own
   README records that an Investor Pitch feature existed once and was removed,
   and removing it was right at the time — it was a form that went nowhere.

   This is the other version. An investor is an ACCOUNT, on the same terms a
   mentor is, and the thing they can do is ask one founder for one
   introduction.

   ── why an investor is shaped like a mentor and not like a founder ────────

   A founder signs up and is instantly a founder. Nothing they can do to
   anybody else depends on a claim about themselves being true.

   An investor's entire position is a claim — a firm, a fund, a cheque size,
   a track record — and a founder who takes the call, sends the deck and
   answers the diligence questions is spending time and disclosure they cannot
   get back. So an investor applies, lands `pending`, and is invisible to
   every founder until an administrator says otherwise. Exactly the mentor
   rule, for exactly the mentor reason.

   ── and why the founder has to say yes ────────────────────────────────────

   A verified investor still cannot message a founder. They can ask, once, per
   founder, and the founder decides. An inbox a stranger can write to
   unprompted is not a marketplace, it is a mailing list — and the person who
   pays for that is the founder this product exists for.

   An intro carries its own conversation rather than opening a thread in
   `threads.js`. That module is founder↔mentor by construction, keyed on the
   pair, and bending it into a third shape to save writing thirty lines here
   would put the mentor inbox — which works — at risk for a feature that does
   not exist yet.

   ── what is NOT here ──────────────────────────────────────────────────────

   No scoring, no ranking, no "hot" list, no paid placement. An investor sees
   founders who chose to be visible, in the order they last updated their
   profile. A marketplace that sells position sells the one thing anybody came
   here to trust — the same sentence the mentor side has in its own file, and
   the same reason.
   ───────────────────────────────────────────────────────────────────────── */

import { mutate, readJson, id as mkid } from './money/store.js';

const REGISTRY = 'investors';
const INTROS = 'investor_intros';
const REG_FALLBACK = { items: [] };
const INTRO_FALLBACK = { items: [] };

export const STATUSES = ['pending', 'active', 'rejected'];
export const INTRO_STATES = ['requested', 'accepted', 'declined', 'withdrawn'];

const MAX_INVESTORS = 2000;
const MAX_INTROS_PER_INVESTOR = 400;
const MAX_MESSAGES = 200;

/* Control characters stripped rather than escaped — nothing in a profile
   needs them, and they are what turns a firm name into a rendering bug. */
const str = (v, max = 200) =>
  String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max);
const text = (v, max = 2000) =>
  String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]+/g, '').trim().slice(0, max);
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const bool = (v) => v === true || v === 'true';
const arr = (v, max = 8, each = 48) => (Array.isArray(v) ? v : [])
  .map((x) => str(x, each)).filter(Boolean).slice(0, max);

/* ── one vocabulary, again ───────────────────────────────────────────────
   The stages, domains and markets an investor selects are the SAME strings a
   founder's profile uses, copied from `founders.js` for the same reason that
   file copies them from the Experts matcher: a translation layer between two
   lists that are meant to mean the same thing is where terms fall on the
   floor, and a term on the floor is a founder who quietly never appears. */
export const TAXONOMY = {
  types: ['Angel', 'Syndicate', 'Micro VC', 'Venture fund', 'Family office', 'Corporate VC', 'Accelerator'],
  stages: ['Idea / validating', 'Pre-MVP', 'MVP live', 'Early revenue', 'Scaling'],
  markets: ['India', 'SEA', 'EU', 'US', 'Africa', 'LatAm', 'Global'],
  domains: ['B2B SaaS', 'Fintech & payments', 'Consumer & D2C', 'Marketplaces',
            'Healthtech', 'Edtech', 'Climate & energy', 'Logistics & supply chain',
            'AI applications', 'Deeptech & hardware'],
};

/* ── the record ──────────────────────────────────────────────────────────── */

/**
 * Normalise anything into a stored investor. Never trusts a caller's shape.
 *
 * Every verification flag and the status itself are read from the MERGED
 * object but can only ever be written by the admin route — this function does
 * not know who is calling, so the route strips what a self-edit may not
 * assert before it gets here. That split is deliberate: shaping is about
 * types, authorisation is about people, and a function that tries to do both
 * ends up doing neither reliably.
 */
export function shape(raw = {}, prev = {}) {
  const s = { ...prev, ...raw };
  return {
    id: prev.id || str(raw.id, 40) || mkid('iv'),
    appliedAt: num(prev.appliedAt, Date.now()),
    decidedAt: prev.decidedAt ?? null,
    updatedAt: Date.now(),
    status: STATUSES.includes(s.status) ? s.status : 'pending',

    name: str(s.name, 80) || 'Unnamed investor',
    email: str(s.email, 160),
    phone: str(s.phone, 40),
    linkedin: link(s.linkedin),
    website: link(s.website),

    firm: str(s.firm, 120),
    title: str(s.title, 80),
    type: TAXONOMY.types.includes(s.type) ? s.type : 'Angel',
    location: str(s.location, 80),

    /* Cheque size, in whole rupees. Stored as two numbers rather than as the
       string somebody typed, because "₹25L–1Cr" is not something a founder
       can filter on and a range is the single most useful fact here. */
    ticketMinInr: Math.max(0, Math.min(1e11, num(s.ticketMinInr))),
    ticketMaxInr: Math.max(0, Math.min(1e11, num(s.ticketMaxInr))),

    stages: arr(s.stages, 5),
    domains: arr(s.domains, 6),
    markets: arr(s.markets, 5),

    thesis: text(s.thesis, 1200),
    portfolio: arr(s.portfolio, 12, 60),
    about: text(s.about, 2000),

    /* Nothing here is true until an administrator has looked. Same three-flag
       shape the mentor registry uses, and the same rule: only PATCH from an
       admin session may set one. */
    identityVerified: bool(s.identityVerified),
    firmVerified: bool(s.firmVerified),
    trackRecordVerified: bool(s.trackRecordVerified),

    introsSent: num(s.introsSent),
    note: text(s.note, 1000),          // administrator's private note
  };
}

/** A link somebody typed without a scheme is a link. One with a scheme that
 *  is not http(s) is not going in an href. */
function link(v) {
  const s = str(v, 200);
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return '';
  return `https://${s}`;
}

/**
 * What a FOUNDER is shown about an investor.
 *
 * The administrator's note never crosses this line, and neither does the
 * phone number — an investor gave that to the platform, not to every founder
 * who can see their card. Email is here because an accepted introduction is
 * meant to become a conversation somewhere other than this product.
 */
export function publicInvestor(iv) {
  if (!iv) return null;
  const { note, phone, ...rest } = iv;
  return rest;
}

/** What an investor is shown about themselves. Same thing plus the phone
 *  they entered; still never the administrator's note. */
export function selfInvestor(iv) {
  if (!iv) return null;
  const { note, ...rest } = iv;
  return rest;
}

/* ── reading ─────────────────────────────────────────────────────────────── */

export async function all() {
  const store = await readJson(REGISTRY, REG_FALLBACK);
  return store.items;
}

export async function byId(id) {
  if (!id) return null;
  return (await all()).find((i) => i.id === id) ?? null;
}

/** Everyone a founder is allowed to see: verified only, newest decision
 *  first. `pending` and `rejected` do not exist as far as a founder is
 *  concerned — not hidden in the UI, absent from the answer. */
export async function verified() {
  return (await all())
    .filter((i) => i.status === 'active')
    .sort((a, b) => (b.decidedAt ?? b.appliedAt) - (a.decidedAt ?? a.appliedAt));
}

export async function count() {
  const items = await all();
  return {
    total: items.length,
    pending: items.filter((i) => i.status === 'pending').length,
    active: items.filter((i) => i.status === 'active').length,
    rejected: items.filter((i) => i.status === 'rejected').length,
  };
}

/* ── writing ─────────────────────────────────────────────────────────────── */

/** Create one. Always lands pending, whatever the caller said. */
export async function create(raw) {
  return mutate(REGISTRY, REG_FALLBACK, (store) => {
    if (store.items.length >= MAX_INVESTORS) {
      return { value: undefined, out: { error: 'registry is full' } };
    }
    const iv = shape({
      ...raw,
      id: undefined,
      status: 'pending',
      decidedAt: null,
      identityVerified: false,
      firmVerified: false,
      trackRecordVerified: false,
      introsSent: 0,
      note: '',
    });
    return { value: { ...store, items: [...store.items, iv] }, out: { investor: iv } };
  });
}

/**
 * Change one, and say who is asking.
 *
 * `by` is 'admin' or 'self'. A self-edit may not touch status, the
 * verification flags, the intro counter or the administrator's note — so
 * those are stripped here rather than in the route, which means a second
 * route added later cannot forget.
 */
export async function update(id, patch, by = 'self') {
  return mutate(REGISTRY, REG_FALLBACK, (store) => {
    const i = store.items.findIndex((x) => x.id === id);
    if (i < 0) return { value: undefined, out: null };

    let safe = { ...patch };
    delete safe.id;
    delete safe.appliedAt;
    if (by !== 'admin') {
      const {
        status: _s, decidedAt: _d, note: _n, introsSent: _c,
        identityVerified: _a, firmVerified: _b, trackRecordVerified: _t,
        ...rest
      } = safe;
      safe = rest;
    }

    const prev = store.items[i];
    const next = shape(safe, prev);
    /* A decision is stamped when the status actually moves, so re-saving an
       already-verified investor does not keep resetting "verified on". */
    if (next.status !== prev.status) next.decidedAt = Date.now();

    const items = [...store.items];
    items[i] = next;
    return { value: { ...store, items }, out: next };
  });
}

export async function remove(id) {
  return mutate(REGISTRY, REG_FALLBACK, (store) => {
    const items = store.items.filter((x) => x.id !== id);
    if (items.length === store.items.length) return { value: undefined, out: false };
    return { value: { ...store, items }, out: true };
  });
}

/* ═══════════════════════════════════════════════════════ introductions ══
   One investor asking one founder for a conversation.

   The record is the whole interaction: the ask, the answer, and whatever was
   said afterwards. It is not a thread in `threads.js` — see the header.

   Two rules are enforced here rather than in the route, because they are
   properties of the thing and not of one entry point:

     • one live request per pair. Asking twice is not a new intention, it is
       the same person asking again, and a founder should not have to decline
       the same investor four times.
     • a declined request cannot be re-opened by the investor. It can be asked
       again only after the founder's decline is older than DECLINE_COOLDOWN,
       which turns "no" into a decision rather than a speed bump. */

const DECLINE_COOLDOWN_MS = 30 * 24 * 3600 * 1000;

const shapeMessage = (m) => ({
  id: str(m?.id, 40) || mkid('im'),
  by: m?.by === 'founder' ? 'founder' : m?.by === 'system' ? 'system' : 'investor',
  text: text(m?.text, 4000),
  at: num(m?.at, Date.now()),
});

function shapeIntro(raw = {}, prev = {}) {
  const s = { ...prev, ...raw };
  return {
    id: prev.id || mkid('in'),
    investorId: str(s.investorId, 60),
    founderId: str(s.founderId, 60),
    investorName: str(s.investorName, 80),
    investorFirm: str(s.investorFirm, 120),
    founderName: str(s.founderName, 80),
    founderCompany: str(s.founderCompany, 120),
    status: INTRO_STATES.includes(s.status) ? s.status : 'requested',
    /* Why they are asking. Required at the route — an introduction request
       with no reason is a cold email with extra steps. */
    pitch: text(s.pitch, 1200),
    at: num(prev.at, Date.now()),
    decidedAt: num(s.decidedAt, 0),
    messages: (Array.isArray(s.messages) ? s.messages : []).map(shapeMessage).slice(-MAX_MESSAGES),
    /* Read markers, one per side, so each console can show a count without
       either of them writing to the other's field. */
    investorReadAt: num(s.investorReadAt),
    founderReadAt: num(s.founderReadAt),
  };
}

export async function introsFor(role, sub) {
  const store = await readJson(INTROS, INTRO_FALLBACK);
  const key = role === 'investor' ? 'investorId' : 'founderId';
  return store.items.filter((x) => x[key] === sub).sort((a, b) => b.at - a.at);
}

export async function introById(id) {
  const store = await readJson(INTROS, INTRO_FALLBACK);
  return store.items.find((x) => x.id === id) ?? null;
}

export async function allIntros() {
  const store = await readJson(INTROS, INTRO_FALLBACK);
  return store.items;
}

/** Whether this investor may ask this founder right now, and why not. */
export async function mayRequest(investorId, founderId) {
  const store = await readJson(INTROS, INTRO_FALLBACK);
  const prior = store.items.filter(
    (x) => x.investorId === investorId && x.founderId === founderId,
  );
  const live = prior.find((x) => x.status === 'requested' || x.status === 'accepted');
  if (live) {
    return {
      ok: false,
      reason: live.status === 'accepted'
        ? 'You are already introduced to this founder.'
        : 'You have already asked this founder — they have not answered yet.',
      intro: live,
    };
  }
  const declined = prior
    .filter((x) => x.status === 'declined')
    .sort((a, b) => b.decidedAt - a.decidedAt)[0];
  if (declined && Date.now() - declined.decidedAt < DECLINE_COOLDOWN_MS) {
    const days = Math.ceil((DECLINE_COOLDOWN_MS - (Date.now() - declined.decidedAt)) / 86400000);
    return {
      ok: false,
      reason: `This founder declined. You can ask again in ${days} day${days === 1 ? '' : 's'}.`,
    };
  }
  return { ok: true };
}

export async function requestIntro(fields) {
  return mutate(INTROS, INTRO_FALLBACK, (store) => {
    const mine = store.items.filter((x) => x.investorId === fields.investorId);
    if (mine.length >= MAX_INTROS_PER_INVESTOR) {
      return { value: undefined, out: { error: 'too many introduction requests on file' } };
    }
    const intro = shapeIntro({ ...fields, status: 'requested', messages: [] });
    if (!intro.investorId || !intro.founderId) {
      return { value: undefined, out: { error: 'an introduction needs both people' } };
    }
    return { value: { ...store, items: [...store.items, intro] }, out: { intro } };
  });
}

/** The founder answers. `accept` true or false; anything else is not an
 *  answer and is refused rather than guessed at. */
export async function answerIntro(id, founderId, accept) {
  return mutate(INTROS, INTRO_FALLBACK, (store) => {
    const i = store.items.findIndex((x) => x.id === id);
    if (i < 0) return { value: undefined, out: { error: 'unknown introduction' } };
    const intro = store.items[i];
    /* Scoped to the founder in the same expression that finds it, so an id
       belonging to somebody else is a 404 rather than an authorisation check
       somebody can forget to write. */
    if (intro.founderId !== founderId) return { value: undefined, out: { error: 'unknown introduction' } };
    if (intro.status !== 'requested') {
      return { value: undefined, out: { error: `this introduction is already ${intro.status}` } };
    }
    const next = shapeIntro({
      status: accept ? 'accepted' : 'declined',
      decidedAt: Date.now(),
      messages: accept
        ? [...intro.messages, shapeMessage({
          by: 'system',
          text: `${intro.founderName || 'The founder'} accepted the introduction.`,
        })]
        : intro.messages,
    }, intro);
    const items = [...store.items];
    items[i] = next;
    return { value: { ...store, items }, out: { intro: next } };
  });
}

/** The investor changes their mind before an answer. */
export async function withdrawIntro(id, investorId) {
  return mutate(INTROS, INTRO_FALLBACK, (store) => {
    const i = store.items.findIndex((x) => x.id === id && x.investorId === investorId);
    if (i < 0) return { value: undefined, out: { error: 'unknown introduction' } };
    if (store.items[i].status !== 'requested') {
      return { value: undefined, out: { error: 'only an unanswered request can be withdrawn' } };
    }
    const items = [...store.items];
    items[i] = shapeIntro({ status: 'withdrawn', decidedAt: Date.now() }, store.items[i]);
    return { value: { ...store, items }, out: { intro: items[i] } };
  });
}

/** Say something. Only on an ACCEPTED introduction, and only by one of the
 *  two people on it — which is the whole point of the accept. */
export async function postIntroMessage(id, side, sub, body) {
  return mutate(INTROS, INTRO_FALLBACK, (store) => {
    const i = store.items.findIndex((x) => x.id === id);
    if (i < 0) return { value: undefined, out: { error: 'unknown introduction' } };
    const intro = store.items[i];
    const key = side === 'investor' ? 'investorId' : 'founderId';
    if (intro[key] !== sub) return { value: undefined, out: { error: 'unknown introduction' } };
    if (intro.status !== 'accepted') {
      return { value: undefined, out: { error: 'this introduction has not been accepted' } };
    }
    const msg = shapeMessage({ by: side, text: body, at: Date.now() });
    if (!msg.text) return { value: undefined, out: { error: 'empty message' } };
    const items = [...store.items];
    items[i] = shapeIntro({
      messages: [...intro.messages, msg].slice(-MAX_MESSAGES),
      [side === 'investor' ? 'investorReadAt' : 'founderReadAt']: Date.now(),
    }, intro);
    return { value: { ...store, items }, out: { message: msg, intro: items[i] } };
  });
}

export async function markIntroRead(id, side, sub) {
  return mutate(INTROS, INTRO_FALLBACK, (store) => {
    const i = store.items.findIndex((x) => x.id === id);
    if (i < 0) return { value: undefined, out: false };
    const key = side === 'investor' ? 'investorId' : 'founderId';
    if (store.items[i][key] !== sub) return { value: undefined, out: false };
    const items = [...store.items];
    items[i] = shapeIntro({
      [side === 'investor' ? 'investorReadAt' : 'founderReadAt']: Date.now(),
    }, store.items[i]);
    return { value: { ...store, items }, out: true };
  });
}

/** How many introductions are waiting on this person to do something. */
export async function pendingFor(role, sub) {
  const mine = await introsFor(role, sub);
  if (role === 'founder') return mine.filter((x) => x.status === 'requested').length;
  return mine.filter((x) => {
    if (x.status !== 'accepted') return false;
    const last = x.messages[x.messages.length - 1];
    return Boolean(last) && last.by === 'founder' && last.at > x.investorReadAt;
  }).length;
}

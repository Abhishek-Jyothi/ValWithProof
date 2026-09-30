/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — the founder's profile.

   A founder has had a name, an email and a password since accounts arrived,
   and nothing else. That was enough to own a booking and not nearly enough
   for the thing the product is actually for: a mentor is asked to give an
   hour to somebody they know four words about, and the four words are the
   founder's display name.

   The mentor side has had a real profile the whole time — occupation,
   company, band, domains, expertise, verification. This is the same idea
   pointed the other way, and it is deliberately shaped like the mentor
   application rather than like a settings page: three steps, each one a
   question a mentor would actually ask before agreeing to a call.

   ── what it is not ───────────────────────────────────────────────────────

   Not a second account. Credentials stay in auth.js — this keys on the
   founder id that already exists and holds nothing that could sign anybody
   in. Deleting every profile in here logs nobody out.

   Not verified. Nothing in a founder profile is checked, and none of it is
   allowed to matter to money or to permissions. It is context for a human
   being about to spend an hour with another human being, and it is presented
   as claims rather than as facts — which is why `verified` does not appear in
   this file at all.
   ───────────────────────────────────────────────────────────────────────── */

import { mutate, readJson } from './money/store.js';

const FOUNDERS = 'founder_profiles';
const FALLBACK = { profiles: {} };

/* ── the shape ───────────────────────────────────────────────────────────
   One list, so adding a field is one line here and the trim, the cap and the
   public view all follow. Everything is optional: a founder who fills in
   nothing still has an account that works, and a half-finished profile is a
   normal state rather than an error. */

const TEXT = {
  company:    80,
  role:       80,
  oneLiner:   180,
  website:    200,
  linkedin:   200,
  /* A WhatsApp number, optional. Only the admin portal ever reads it — the
     team uses it to message a founder about a booked meeting (see
     gateway/whatsapp.js). Never on the public profile. */
  whatsapp:   24,
  stage:      40,
  market:     60,
  teamSize:   24,
  funding:    40,
  revenue:    40,
  location:   80,
  about:      1200,
  /* What they want from a mentor. The single most useful line on the whole
     profile, and the reason the wizard asks for it last, when somebody is
     already thinking about the meeting. */
  askingFor:  400,
  /* ── the founder's own meeting room ────────────────────────────────────
     A session runs in the room belonging to whoever was CALLED, because that
     is the person already signed in to it and able to admit the other one.
     A founder ringing a mentor lands in the mentor's room, which is how this
     product has always worked; a mentor ringing a founder lands here.

     Validated on the way in (see `shape`) rather than merely stored, and
     deliberately absent from `publicProfile` — it is a door, not a fact about
     the company, and no mentor browsing a profile has any reason to hold it.
     The server hands it to the one mentor who is being taken into the room,
     at the moment they are taken into it. */
  meetLink:   200,
};

const LISTS = {
  domains:    { max: 4,  each: 40 },
  challenges: { max: 5,  each: 48 },
  languages:  { max: 5,  each: 24 },
};

/* ── one vocabulary ──────────────────────────────────────────────────────
   These are the Experts matcher's own lists, word for word, and that is the
   entire point. The first draft of this file had its own friendlier set —
   "SaaS", "Seed", "Pricing" — which meant a founder who ticked "Pricing" here
   and a mentor who ticked "Pricing & packaging" there had said the same thing
   in two languages, and something in between had to translate. A translation
   layer between two lists that are supposed to mean the same thing is a place
   for terms to fall on the floor silently, and a term that falls on the floor
   is a mentor who quietly does not appear in a shortlist.

   So: no translation, because there is nothing to translate. The source is
   features/experts/server/config.js, and these lists are copied from it
   deliberately rather than imported — features/ is vendored whole and the
   gateway does not reach into it. If that file's taxonomy changes, this one
   follows; the profile fields are stored as free text, so nothing breaks in
   the meantime, terms simply stop matching until they are updated.

   `teamSizes`, `funding` and `revenue` have no counterpart there. They are
   context for the mentor reading the profile and nothing scores them. */
export const TAXONOMY = {
  stages: ['Idea / validating', 'Pre-MVP', 'MVP live', 'Early revenue', 'Scaling'],
  markets: ['India', 'SEA', 'EU', 'US', 'Africa', 'LatAm', 'Global'],
  domains: ['B2B SaaS', 'Fintech & payments', 'Consumer & D2C', 'Marketplaces',
            'Healthtech', 'Edtech', 'Climate & energy', 'Logistics & supply chain',
            'AI applications', 'Deeptech & hardware'],
  challenges: ['Market sizing & TAM', 'ICP & segmentation', 'Go-to-market strategy',
               'Pricing & packaging', 'Positioning & messaging', 'Competitive strategy',
               'Business model & unit economics', 'Sales motion & first customers',
               'Distribution channels', 'Fundraising narrative', 'Retention & expansion',
               'Partnerships & alliances'],
  languages: ['English', 'Hindi', 'Mandarin', 'Spanish', 'German', 'Telugu',
              'Malayalam', 'Kannada', 'Italian', 'Portuguese'],

  /* Profile-only. Nobody scores these; a mentor reads them. */
  teamSizes: ['Just me', '2–5', '6–15', '16–50', '50+'],
  funding: ['Not raising', 'Raising now', 'Raised angel', 'Raised seed', 'Raised Series A+', 'Revenue-funded'],
  revenue: ['Pre-revenue', 'Under ₹1L/mo', '₹1–10L/mo', '₹10L–1Cr/mo', 'Over ₹1Cr/mo'],
};

const str = (v, max) => String(v ?? '').trim().slice(0, max);

/* ── the photograph ──────────────────────────────────────────────────────
   A founder had initials and a mentor had a face, and the asymmetry ran the
   wrong way: the mentor is the one deciding whether to give an hour to a
   stranger. So a founder gets a photograph on the same terms a mentor does,
   and deliberately by the same rules rather than by a second opinion about
   them — data URL on the record, raster only, half a megabyte, never SVG.

   Never SVG: an SVG is a document that can carry script, and this string is
   rendered back into the shell's chrome and into a mentor's console.

   The three states are the reason this takes `prev`:

     undefined   this PATCH did not mention a photo — keep the one on file.
                 The wizard saves a step at a time and posts the whole
                 profile object, so "absent" has to mean "unchanged".
     '' or null  an explicit removal.
     a data URL  a new one, if it passes.

   A string that fails the test falls back to `prev` rather than clearing:
   losing the photograph you already had because the new one was the wrong
   type is a second failure on top of the first. */
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_PHOTO_BYTES = 512 * 1024;

export function photoOf(v, prev = '') {
  if (v === null || v === '') return '';
  if (v === undefined) return prev;
  const m = /^data:([a-z/+-]+);base64,([A-Za-z0-9+/=]+)$/.exec(String(v));
  if (!m || !PHOTO_TYPES.includes(m[1])) return prev;
  /* base64 inflates by 4/3; measure the decoded size, not the string. */
  if (Math.floor((m[2].length * 3) / 4) > MAX_PHOTO_BYTES) return prev;
  return String(v);
}

const list = (v, { max, each }) => (Array.isArray(v) ? v : [])
  .map((x) => str(x, each))
  .filter(Boolean)
  .slice(0, max);

/** The fields the wizard asks for, in the order it asks — used for the meter. */
const COMPLETENESS = [
  ['company', (p) => Boolean(p.company)],
  ['role', (p) => Boolean(p.role)],
  ['oneLiner', (p) => Boolean(p.oneLiner)],
  ['stage', (p) => Boolean(p.stage)],
  ['market', (p) => Boolean(p.market)],
  ['domains', (p) => p.domains.length > 0],
  ['about', (p) => p.about.length >= 40],
  ['challenges', (p) => p.challenges.length > 0],
  ['askingFor', (p) => p.askingFor.length >= 20],
  ['link', (p) => Boolean(p.website || p.linkedin)],
  /* A face. Last in the list because it is the one item that is not an
     answer to a question — but it is the first thing a mentor looks at, and
     a profile without one is a profile that is missing something. */
  ['photo', (p) => Boolean(p.photo)],
];

/* ── is this a Google Meet room? ─────────────────────────────────────────
   The same question, and the same answer, as the mentor side asks of a
   mentor's link (`meetLinkOf` in gateway/server.js, MEET_RE in the mentor
   console). Three copies of a regular expression is two too many, but they
   live in three deployment units that do not import from one another, so
   what is shared here is the SHAPE and the note saying they must agree.

   A lookup link is accepted because Google issues them; a Zoom or Teams URL
   is not, and neither is a bare code. */
const FOUNDER_MEET_RE = /^https:\/\/meet\.google\.com\/([a-z]{3}-[a-z]{4}-[a-z]{3}|lookup\/[A-Za-z0-9_-]{1,60})$/i;

/** A stored Meet link, or '' — never a string that only looks like one. */
export function normaliseMeetLink(raw) {
  let v = String(raw ?? '').trim().split('?')[0].replace(/\/+$/, '');
  if (!v) return '';
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
  v = v.replace(/^http:\/\//i, 'https://');
  return FOUNDER_MEET_RE.test(v) ? v : '';
}

/** Normalise anything into a stored profile. Never trusts a caller's shape. */
function shape(incoming = {}, previous = {}) {
  const merged = { ...previous, ...incoming };
  const p = {};
  for (const [key, max] of Object.entries(TEXT)) p[key] = str(merged[key], max);
  for (const [key, rule] of Object.entries(LISTS)) p[key] = list(merged[key], rule);

  /* Read from `incoming` rather than the merged object, so an explicit null
     clears the photograph. Merged, a null is indistinguishable from "this
     PATCH did not mention it" — and the wizard posts the whole profile on
     every step, so it mentions it constantly. */
  p.photo = photoOf(incoming.photo, previous.photo || '');

  /* A link somebody typed without a scheme is a link. One with a scheme that
     is not http(s) is not going in an href. */
  for (const key of ['website', 'linkedin']) {
    if (!p[key]) continue;
    if (/^https?:\/\//i.test(p[key])) continue;
    if (/^[a-z][a-z0-9+.-]*:/i.test(p[key])) { p[key] = ''; continue; }
    p[key] = `https://${p[key]}`;
  }

  /* The room, or nothing. A string that is not a Google Meet link is stored
     as '' rather than kept — the whole value of this field is that something
     which reaches a mentor's Join button opens a room, and "almost a link" is
     the shape that fails at the worst possible moment. The same rule the
     mentor's link goes through, and said in one place: see meetLinkOf(). */
  p.meetLink = normaliseMeetLink(merged.meetLink);

  p.createdAt = previous.createdAt ?? Date.now();
  p.updatedAt = Date.now();
  return p;
}

/** 0–100, and which questions are still unanswered. */
export function completeness(profile) {
  const p = profile ?? shape();
  const missing = COMPLETENESS.filter(([, done]) => !done(p)).map(([key]) => key);
  const pct = Math.round(((COMPLETENESS.length - missing.length) / COMPLETENESS.length) * 100);
  return { pct, missing, done: missing.length === 0 };
}

/* ── reading ─────────────────────────────────────────────────────────────── */

/** This founder's profile, or an empty one. Never null — an account with no
 *  profile yet is a normal state and the caller should not have to branch. */
export async function get(founderId) {
  if (!founderId) return null;
  const store = await readJson(FOUNDERS, FALLBACK);
  return store.profiles[founderId] ?? shape();
}

export async function all() {
  const store = await readJson(FOUNDERS, FALLBACK);
  return store.profiles;
}

/**
 * What a mentor is shown about a founder they are talking to.
 *
 * The same fields, minus nothing — there is nothing private in a founder
 * profile, because everything in it was written to be read by a mentor. The
 * function exists so that stays true by construction rather than by anybody
 * remembering: adding a private field later means adding it to TEXT and NOT
 * to this list, and the compiler of a code review can see that.
 */
export function publicProfile(profile, { name, email } = {}) {
  if (!profile) return null;
  const { pct, done } = completeness(profile);
  return {
    name: name ?? null,
    /* The face, on the same footing as the name. Everything a mentor is shown
       about a founder is on this object by design — see the note above. */
    photo: profile.photo || '',
    /* The email is on the account, not the profile, and it goes to a mentor
       only where the gateway already sends it — on a confirmed booking. Not
       here. */
    company: profile.company,
    role: profile.role,
    oneLiner: profile.oneLiner,
    stage: profile.stage,
    market: profile.market,
    teamSize: profile.teamSize,
    funding: profile.funding,
    revenue: profile.revenue,
    location: profile.location,
    about: profile.about,
    domains: profile.domains,
    challenges: profile.challenges,
    languages: profile.languages,
    askingFor: profile.askingFor,
    website: profile.website,
    linkedin: profile.linkedin,
    completeness: pct,
    complete: done,
    updatedAt: profile.updatedAt,
  };
}

/* ── writing ─────────────────────────────────────────────────────────────── */

/**
 * Save, merging over whatever is there.
 *
 * A PATCH of one field must not wipe the other nine, which is what a plain
 * replace would do the first time the wizard saves a single step. `shape`
 * merges before it trims, so a partial body is a partial update.
 */
export async function save(founderId, incoming) {
  if (!founderId) throw new Error('a founder id is required');
  return mutate(FOUNDERS, FALLBACK, (store) => {
    const next = shape(incoming, store.profiles[founderId] ?? {});
    return {
      value: { ...store, profiles: { ...store.profiles, [founderId]: next } },
      out: next,
    };
  });
}

/** An administrator removing a founder removes their profile with them. */
export async function remove(founderId) {
  return mutate(FOUNDERS, FALLBACK, (store) => {
    if (!store.profiles[founderId]) return { value: undefined, out: false };
    const profiles = { ...store.profiles };
    delete profiles[founderId];
    return { value: { ...store, profiles }, out: true };
  });
}

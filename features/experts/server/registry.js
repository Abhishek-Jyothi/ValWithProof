/* ─────────────────────────────────────────────────────────────
   Verified mentors, from the product's registry.

   A mentor applies in the ValWithProof mentor portal and an administrator
   verifies them in the admin console. Both of those write to one file the
   gateway owns — `data/mentors.json` at the product root — and until now this
   app could not see any of it, so "Find a mentor" ranked an empty list and
   recommended nobody.

   This reads that file directly rather than calling the gateway over HTTP.
   Same machine, same disk, no port to be wrong about, no CORS, and nothing to
   fail while the gateway happens to be restarting. Only mentors whose status
   is `active` are returned: pending and rejected profiles are hidden from
   founders, which is the whole point of the verification step.

   Records are mapped into this app's own mentor shape, so ranking, booking,
   messaging and the profile page all work on them unchanged.
   ───────────────────────────────────────────────────────────── */

import { readFile, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
/* features/experts/server -> features/experts -> features -> <product root> */
const REGISTRY_FILE =
  process.env.VWP_MENTOR_REGISTRY || join(here, '..', '..', '..', 'data', 'mentors.json');

/* How often to bother ASKING whether the file changed — not how stale the
   shortlist may be. A stat below decides that, and it costs a fraction of a
   parse.

   The difference is not academic. The booking route resolves its mentor
   through this cache, so for as long as it was a plain time window a founder
   who clicked a mentor an administrator had just verified was told "Mentor
   not found" — the mentor was in the registry, active, and invisible for up
   to TTL_MS. Verification now shows up on the next request. */
const TTL_MS = 4000;

let cached = [];
let readAt = 0;
/* mtime and size as of the last successful parse. Size is in there because
   two writes inside one millisecond are possible and a length change is the
   cheapest way to notice the second one. */
let stamp = '';
let warned = false;

/* `faceFor` was here. It derived a skin tone, a hair colour, a hairstyle, a
   beard and a pair of glasses from the characters of a mentor's id, and
   shipped that descriptor to the browser so the founder app could draw a face
   for anybody who had not uploaded a photo.

   It is gone, along with the drawing code that consumed it (see the head of
   public/js/portrait.js). Nothing about a person's appearance is knowable from
   their id, so every one of those five fields was a fabrication about a real
   named individual, published on the page founders use to decide whether to
   trust them. Deleting the generator is the fix rather than choosing kinder
   defaults: the problem was never which face, it was that there was one.

   Mentors are shown as their initials now, and as their own photograph the
   moment they upload one. */

/**
 * The registry's shape is close to this app's but not identical — `tzLabel`
 * rather than `tz`, and no face, career or quotes, because the application
 * form does not ask for them. Everything the ranking reads is present.
 */
function toExpertsMentor(m) {
  return {
    id: m.id,
    name: m.name,
    /* The mentor's own photograph, uploaded in their portal and carried on the
       registry record as a data URL. `portrait()` already prefers a photo and
       falls back to the generated face below, so a mentor without one still
       gets a consistent illustrated avatar rather than a grey box. */
    photo: typeof m.photo === 'string' ? m.photo : '',
    occupation: m.occupation || '',
    company: m.company || '',
    email: m.email || '',
    phone: m.phone || '',
    linkedin: m.linkedin || '',
    website: m.website || '',
    band: m.band || '0–2 yrs',
    years: Number(m.years) || 0,
    revenue: m.revenue || 'Pre-revenue',
    revenueVerified: Boolean(m.revenueVerified),
    idVerified: Boolean(m.idVerified),
    linkedinVerified: Boolean(m.linkedinVerified),
    companyVerified: Boolean(m.companyVerified),
    references: Number(m.references) || 0,
    rating: Number(m.rating) || 0,
    reviews: Number(m.reviews) || 0,
    sessions: Number(m.sessions) || 0,
    analysis: Number(m.analysis) || 0,
    completion: Number.isFinite(m.completion) ? m.completion : 100,
    cancels12mo: Number(m.cancels12mo) || 0,
    replyHrs: Number(m.replyHrs) || 0,
    onTime: Number.isFinite(m.onTime) ? m.onTime : 100,
    tz: m.tzLabel || 'IST (UTC+5:30)',
    tzOff: Number.isFinite(m.tzOff) ? m.tzOff : 5.5,
    langs: Array.isArray(m.langs) ? m.langs : [],
    geos: Array.isArray(m.geos) ? m.geos : [],
    domains: Array.isArray(m.domains) ? m.domains : [],
    stages: Array.isArray(m.stages) ? m.stages : [],
    expertise: Array.isArray(m.expertise) ? m.expertise : [],
    bio: m.bio || m.resume || '',
    /* The mentor's listed range, and what it is denominated in. Display only —
       the booking is still charged in ₹ from sessionPriceInr below. */
    minPrice: Number(m.minPrice) || 0,
    maxPrice: Number(m.maxPrice) || 0,
    currency: typeof m.currency === 'string' && m.currency ? m.currency : 'INR',
    wins: Array.isArray(m.wins) ? m.wins : [],
    career: m.occupation ? [['now', m.company || 'Independent', m.occupation]] : [],
    quotes: [],
    avail: m.avail && typeof m.avail === 'object' ? m.avail : {},
    /* Where this record came from. The booking flow writes to this app's own
       store; nothing here writes back to the registry. */
    source: 'registry',
    sessionMins: Number(m.sessionMins) || 45,
    /* Available-now, as an expiry rather than a flag. Whether it is still true
       is decided when it is read, not when it was written. */
    availableUntil: Number(m.availableUntil) || 0,
    priceMode: m.priceMode === 'paid' ? 'paid' : 'free',
    sessionPriceInr: Number(m.sessionPriceInr) || 0,
    /* Where this mentor's sessions actually happen: their own Google Meet
       link, set in the mentor portal and validated by the gateway before it
       reaches the registry file. Carried through so a booking can hand the
       founder something real to click. Without it the founder's Join button
       has no destination — and the booking flow says exactly that rather than
       showing a button that goes nowhere. */
    meetLink: typeof m.meetLink === 'string' ? m.meetLink : '',
  };
}

/* Where the gateway answers. Reads go straight to the file above — no port to
   be wrong about — but the one write this app makes has to go through the API,
   because the gateway holds the list in memory and would overwrite a file
   edited underneath it. */
export const REGISTRY_API =
  process.env.VWP_GATEWAY_URL || `http://127.0.0.1:${process.env.GATEWAY_PORT || 8080}`;

/** The session count a registry mentor has now, plus one. Read from the file
 *  rather than from `cached`, so two completions in a row do not both write
 *  the same number. */
export async function registrySessions(id) {
  try {
    const parsed = JSON.parse(await readFile(REGISTRY_FILE, 'utf8'));
    const found = Array.isArray(parsed) ? parsed.find((m) => m && m.id === id) : null;
    return (Number(found?.sessions) || 0) + 1;
  } catch {
    return 1;
  }
}

/** The registry file's identity right now, or '' if it cannot be read.
 *  Cheap enough to ask on every call; a parse is not. */
async function stampOf() {
  try {
    const s = await stat(REGISTRY_FILE);
    return `${s.mtimeMs}:${s.size}`;
  } catch {
    return '';
  }
}

/** Drop the cache so the next read reflects a write that just happened. */
export function invalidateRegistry() {
  readAt = 0;
  stamp = '';
}

/** Verified mentors only. Returns [] rather than throwing — a missing or
 *  broken registry must not take "Find a mentor" down with it. */
export async function verifiedMentors() {
  /* Inside the window, one stat decides it: same file, same answer. A stat
     that fails (the registry is missing, or the disk is busy) keeps the
     cache rather than emptying the shortlist. */
  if (Date.now() - readAt < TTL_MS) {
    const now = await stampOf();
    if (!now || now === stamp) return cached;
  }
  readAt = Date.now();
  try {
    const parsed = JSON.parse(await readFile(REGISTRY_FILE, 'utf8'));
    cached = Array.isArray(parsed)
      ? parsed.filter((m) => m && m.status === 'active' && m.id && m.name).map(toExpertsMentor)
      : [];
    stamp = await stampOf();
    warned = false;
  } catch (err) {
    if (err.code !== 'ENOENT' && !warned) {
      warned = true;
      console.log(`  mentor registry unreadable (${err.message}) — showing local mentors only`);
    }
    if (err.code === 'ENOENT') cached = [];
  }
  return cached;
}

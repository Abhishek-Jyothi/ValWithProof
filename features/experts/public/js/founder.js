/* ─────────────────────────────────────────────────────────────────────────
   The founder's own profile, as this app sees it.

   The founder answered these questions once, in the product shell — what they
   are building, what stage it is at, which market, what they are stuck on.
   Asking again here would make the wizard pointless: the whole argument for a
   profile is that the shortlist builds itself out of it.

   ── one vocabulary, checked anyway ───────────────────────────────────────

   The wizard asks its questions using this app's own taxonomy — the same
   domain, stage, market and topic lists the matcher scores against — so
   there is nothing to translate. `matchTaxonomy` still checks every value
   against the live taxonomy from /api/config before using it, because the two
   lists live in two files and the day they drift is the day a founder's
   domain silently narrows their shortlist to nobody. A term that is not in
   the taxonomy is dropped rather than passed through: blank means the
   pipeline infers it from the text, which it is good at, and wrong means a
   shortlist missing the right people with no sign that anything happened.

   ── standalone ───────────────────────────────────────────────────────────

   No gateway means no account means no profile. Everything here resolves to
   null and every caller treats that as "the founder has not told us", which is
   the same state as a brand new account.
   ───────────────────────────────────────────────────────────────────────── */

let cached;   // undefined = not asked, null = there is none, object = there is

/** This founder's profile, or null. Asked once per page load. */
export async function founderProfile() {
  if (cached !== undefined) return cached;
  try {
    const res = await fetch('/api/founder/profile', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!res.ok) { cached = null; return cached; }
    const data = await res.json();
    /* An account with an untouched profile is the same as no profile: there
       is nothing in it to fill a form with. */
    cached = data?.completeness?.pct > 0 ? data.profile : null;
    return cached;
  } catch {
    cached = null;
    return cached;
  }
}

/** A value the live taxonomy recognises, or '' — never a guess. */
const only = (value, allowed) => ((allowed ?? []).includes(value) ? value : '');

/**
 * A brief this app's matcher will accept, built from a shell profile.
 *
 * `taxonomy` is the live one from /api/config rather than a copy, so a term
 * added to the matcher tomorrow is accepted here today with no edit — and a
 * term that has been renamed out from under the wizard is dropped rather than
 * sent through to score against nothing.
 */
export function matchTaxonomy(profile, taxonomy = {}) {
  const p = profile ?? {};

  return {
    /* The one-liner over the long form: the matcher scores text, and one
       sentence saying what this IS beats three paragraphs saying how it came
       about. Falls back to the long one when there is no short one. */
    idea: (p.oneLiner || p.about || '').trim(),
    /* The first domain the taxonomy still knows about, not simply the first
       domain — a founder whose first pick has been renamed should get their
       second, not nothing. */
    domain: (p.domains ?? []).map(d => only(d, taxonomy.domains)).find(Boolean) ?? '',
    stage: only(p.stage, taxonomy.stages),
    geo: only(p.market, taxonomy.geos),
    lang: only((p.languages ?? [])[0], taxonomy.langs),
    challenges: (p.challenges ?? []).filter(c => (taxonomy.topics ?? []).includes(c)),
  };
}

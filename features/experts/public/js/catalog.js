/* The mentor catalog card — one card, three places.

   Browse (the whole directory), Find a mentor (the ranked shortlist) and the
   "Similar mentors" row under a profile all used to draw a mentor their own
   way: a flat row in one, a score sheet of six progress bars in another, a
   thin link in the third. A founder moving between them met the same person
   three times in three layouts, and the shortlist card led with the part of
   the record that is weakest for a new mentor — six bars at 0, "0.0 (0)",
   "~0h", and a price line that said "Free · 45 min" whatever the mentor
   actually charged.

   This is the one card. It leads with who the person is and what they advise
   on, states the price the mentor set, and says "New on ValWithProof" instead
   of printing a zero rating as if it were a bad one. The score breakdown is
   still there on the shortlist — folded under "Why this match", one click
   away, because it is evidence for the ones who want it and noise for the
   ones who do not.

     catalogCard(m, {
       rank,        // number → "#2 match" ribbon (shortlist only)
       fit,         // 0–100 → the fit dial (shortlist only)
       parts,       // [[label, v, max], …] → breakdown under "Why this match"
       why,         // [string] → reasons under "Why this match"
       extra,       // a node drawn under the tags (the coverage row)
       compact,     // true → the smaller card used under a profile
       shared,      // [string] → "In common" tags (similar mentors)
       onInstant,   // fn(m) → "Start now" when the mentor is at their desk
     }) */

import { el } from './dom.js';
import { portrait } from './portrait.js';
import { tierPill } from './format.js';
import { icon } from './icons.js';
import { navigate } from './router.js';

export const isAvailableNow = (m) => (m?.availableUntil ?? 0) > Date.now();

export const priceLabel = (m) =>
  m?.priceMode === 'paid' && Number(m.sessionPriceInr) > 0
    ? `₹${Number(m.sessionPriceInr).toLocaleString('en-IN')}`
    : 'Free';

const verifiedCount = (m) =>
  [m.idVerified, m.linkedinVerified, m.companyVerified].filter(Boolean).length;

/* A reply time of 0 is "we have not measured one yet" as often as it is
   "instant", so it is said as the better-true of the two. */
const replyLabel = (h) => {
  const n = Number(h);
  if (!Number.isFinite(n) || n <= 0) return 'Replies within the hour';
  if (n < 24) return `Replies in ~${Math.round(n)}h`;
  return `Replies in ~${Math.round(n / 24)}d`;
};

/* Rating, or the honest absence of one. */
function ratingChip(m) {
  const r = Number(m.rating) || 0;
  const n = Number(m.reviews) || 0;
  if (!r || !n) return el('span.mc-new', icon('bolt', 13), 'New on ValWithProof');
  return el('span.mc-rating', { title: `${r.toFixed(1)} from ${n} review${n === 1 ? '' : 's'}` },
    el('span.mc-star', '★'), el('b', r.toFixed(1)), el('span', `(${n})`));
}

function fitDial(fit) {
  const v = Math.max(0, Math.min(100, Math.round(fit)));
  return el('div.mc-fit', {
    /* A conic ring, teal for the share that fits. Set as a whole background
       rather than a custom property: el() assigns style keys onto
       node.style, which silently drops `--names`. */
    style: { background: `radial-gradient(closest-side, var(--panel) 78%, transparent 80%), conic-gradient(var(--teal) ${v * 3.6}deg, var(--well) 0)` },
    title: `${v}% fit against your brief`,
    'aria-label': `${v} percent fit`,
  }, el('b', `${v}`), el('span', 'fit'));
}

/* The small facts line. Only what is true and non-empty is printed. */
function factsRow(m) {
  const facts = [];
  if ((m.sessions ?? 0) > 0) facts.push([icon('video', 14), `${m.sessions} meeting${m.sessions === 1 ? '' : 's'}`]);
  if (Number(m.completion) > 0) facts.push([icon('check', 14), `${m.completion}% completion`]);
  facts.push([icon('clock', 14), replyLabel(m.replyHrs)]);
  const lang = (m.langs ?? [])[0];
  if (lang) facts.push([icon('message', 14), (m.langs ?? []).slice(0, 2).join(', ')]);
  return el('div.mc-facts', facts.map(([ic, t]) => el('span.mc-fact', ic, t)));
}

function tagsRow(m, shared) {
  if (shared?.length) {
    return el('div.mc-tags',
      el('span.mc-tags-l', 'In common'),
      shared.slice(0, 3).map((t) => el('span.mc-tag.on', t)));
  }
  const areas = m.expertise ?? [];
  const inds = m.domains ?? [];
  if (!areas.length && !inds.length) return null;
  const more = Math.max(0, areas.length - 3);
  return el('div.mc-tags',
    areas.slice(0, 3).map((t) => el('span.mc-tag.on', t)),
    more ? el('span.mc-tag', `+${more}`) : null,
    inds.slice(0, 2).map((d) => el('span.mc-tag', d)));
}

function whyBlock(parts, why) {
  if (!parts?.length && !why?.length) return null;
  return el('details.mc-why', { onclick: (e) => e.stopPropagation() },
    el('summary', 'Why this match', el('span.mc-chev', { 'aria-hidden': 'true' })),
    parts?.length
      ? el('div.mc-bars', parts.map(([label, v, max]) => el('div.mc-bar',
          el('span.lb', label),
          el('span.tr', el('i', { style: { width: `${max ? (v / max) * 100 : 0}%` } })),
          el('span.vl', `${v}/${max}`))))
      : null,
    why?.length ? el('ul', why.slice(0, 4).map((w) => el('li', w))) : null);
}

export function catalogCard(m, opts = {}) {
  const { rank, fit, parts, why, extra, compact, shared, onInstant } = opts;
  const now = isAvailableNow(m);
  const role = [m.occupation, m.company].filter(Boolean).join(' · ');
  const where = [(m.geos ?? [])[0], m.tz].filter(Boolean).join(' · ');
  const open = () => navigate(`/mentor/${m.id}`);
  const stop = (fn) => (e) => { e.stopPropagation(); fn(); };
  const v = verifiedCount(m);

  return el('article.mc', {
    class: [compact ? 'mc-compact' : '', now ? 'is-live' : ''].filter(Boolean).join(' '),
    tabIndex: 0,
    role: 'link',
    'aria-label': `${m.name}${role ? `, ${role}` : ''} — open profile`,
    onclick: open,
    onkeydown: (e) => { if (e.key === 'Enter') open(); },
  },
    (rank || now) ? el('div.mc-top',
      rank ? el('span.mc-rank', `#${rank} match`) : null,
      now ? el('span.mc-live', el('span.livedot'), 'At their desk now') : null) : null,

    el('div.mc-head',
      portrait(m, { size: compact ? 48 : 60 }),
      el('div.mc-who',
        el('div.mc-name',
          el('b', m.name),
          v ? el('span.mc-ver', { title: `${v} of 3 checks verified — ID, LinkedIn, company` },
            icon('shield', 13), `${v}/3`) : null),
        role ? el('div.mc-role', role) : null,
        !compact && where ? el('div.mc-where', where) : null),
      typeof fit === 'number' && !compact ? fitDial(fit) : null),

    el('div.mc-badges',
      m.tier ? tierPill(m) : null,
      ratingChip(m)),

    !compact && m.bio ? el('p.mc-bio', m.bio) : null,
    tagsRow(m, shared),
    extra ?? null,
    compact ? null : factsRow(m),
    compact ? null : whyBlock(parts, why),

    el('div.mc-foot',
      el('div.mc-price',
        el('b', priceLabel(m)),
        el('span', `/ ${m.sessionMins ?? 45} min video`)),
      el('div.mc-act',
        !compact ? el('button.btn.sm', {
          onclick: stop(() => navigate(`/messages/${m.id}`)),
          'aria-label': `Message ${m.name}`,
        }, icon('message', 14)) : null,
        now && onInstant && !compact
          ? el('button.btn', { onclick: stop(() => onInstant(m)) }, icon('bolt', 14), 'Start now')
          : null,
        el('button.btn.p', { onclick: stop(open) }, compact ? 'View' : 'View profile'))));
}

/* The grid the cards sit in — two up on the shortlist, three in the
   directory and under a profile, one on a phone. */
export const catalogGrid = (cards, { cols = 3 } = {}) =>
  el(`div.mc-grid.mc-c${cols}.vwp-stagger`, cards);

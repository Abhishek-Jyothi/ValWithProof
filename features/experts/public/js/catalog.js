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
import { state } from './store.js';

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

/* ── the catalog card, Sept 2026 layout ───────────────────────────────────
   Built on the "mentor profile card" sample: a tall portrait on the left with
   a quote (or the session price) under it; availability, name, title, the
   career line, location, three stats and the bio on the right; the advisory
   areas as an icon grid underneath; and two wide actions — Book a Session and
   View Profile — across the foot. The shortlist's rank, fit dial, coverage
   row and "Why this match" still attach to it. The compact card under a
   profile keeps the small layout. */

/* Line icons for the advisory areas, picked by keyword. Drawn here rather
   than added to icons.js because that file is generated from a shared table. */
const AREA_ICON = {
  bulb:  '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3Z"/>',
  box:   '<path d="m12 2.8 8 4.4v9.6l-8 4.4-8-4.4V7.2Z"/><path d="m4 7.2 8 4.4 8-4.4M12 11.6v9.6"/>',
  bars:  '<path d="M5 20v-6M10 20V9M15 20v-9M20 20V4"/>',
  money: '<circle cx="12" cy="12" r="8.4"/><path d="M14.6 9.2c-.4-.9-1.4-1.4-2.6-1.4-1.6 0-2.6.8-2.6 1.9 0 2.6 5.4 1.3 5.4 4.1 0 1.2-1.1 2-2.8 2-1.3 0-2.4-.6-2.8-1.6M12 6.2v1.6M12 16v1.8"/>',
  team:  '<circle cx="9" cy="8.4" r="3.2"/><path d="M3.4 19.6c.6-3 2.8-4.8 5.6-4.8s5 1.8 5.6 4.8"/><circle cx="17" cy="9.4" r="2.4"/><path d="M16.4 14.8c2.2.2 3.8 1.8 4.2 4.4"/>',
  gear:  '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.6M12 18.6v2.6M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M2.8 12h2.6M18.6 12h2.6M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8"/>',
  code:  '<path d="m8.4 7-5 5 5 5M15.6 7l5 5-5 5"/>',
  law:   '<path d="M12 3.4v17.2M6 20.6h12M5 7h14"/><path d="m5 7-2.6 6a2.8 2.8 0 0 0 5.2 0Zm14 0-2.6 6a2.8 2.8 0 0 0 5.2 0Z"/>',
  target:'<circle cx="12" cy="12" r="8.4"/><circle cx="12" cy="12" r="4.6"/><circle cx="12" cy="12" r="1"/>',
  pin:   '<path d="M12 21s-6.6-5.8-6.6-11a6.6 6.6 0 0 1 13.2 0c0 5.2-6.6 11-6.6 11Z"/><circle cx="12" cy="10" r="2.4"/>',
  build: '<rect x="5" y="3.4" width="14" height="17.2" rx="1.4"/><path d="M9 7.4h.01M15 7.4h.01M9 11h.01M15 11h.01M9 14.6h.01M15 14.6h.01M10.4 20.6v-3h3.2v3"/>',
  people:'<circle cx="9" cy="8.4" r="3.2"/><path d="M3.4 19.6c.6-3 2.8-4.8 5.6-4.8s5 1.8 5.6 4.8"/><circle cx="17" cy="9.4" r="2.4"/><path d="M16.4 14.8c2.2.2 3.8 1.8 4.2 4.4"/>',
  rocket:'<path d="M14.6 4.2c2.6-1 5.2-1.2 5.2-1.2s-.2 2.6-1.2 5.2c-1 2.6-3.6 5.4-6.4 7L8.8 11.8c1.6-2.8 4.2-5.4 5.8-7.6Z"/><path d="m8.8 11.8-3.4.6-2 2.4 4 .8M12.2 15.2l-.6 3.4-2.4 2-.8-4"/><circle cx="15.6" cy="8.4" r="1.4"/>',
  trophy:'<path d="M8 4h8v5a4 4 0 0 1-8 0Z"/><path d="M8 5.6H4.6c0 3 1.4 4.6 3.6 4.8M16 5.6h3.4c0 3-1.4 4.6-3.6 4.8M12 13v3.6M8.4 20.4h7.2M9.6 16.6h4.8v3.8H9.6Z"/>',
  star:  '<path d="m12 3.4 2.6 5.4 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8Z"/>',
  cal:   '<rect x="3.4" y="5.4" width="17.2" height="15.2" rx="2.2"/><path d="M3.4 10h17.2M8 3.4v4M16 3.4v4"/>',
  quote: '<path d="M4 17.6c0-4.8 1.8-8.2 5.4-10.2l.8 1.4C8.2 10.2 7.4 11.8 7.4 13H10v5.8H4Zm10 0c0-4.8 1.8-8.2 5.4-10.2l.8 1.4c-2 1.4-2.8 3-2.8 4.2H20v5.8h-6Z"/>',
};

function areaIcon(name, size = 20) {
  const d = AREA_ICON[name];
  if (!d) return null;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', name === 'quote' ? 'currentColor' : 'none');
  svg.setAttribute('stroke', name === 'quote' ? 'none' : 'currentColor');
  svg.setAttribute('stroke-width', '1.7');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.innerHTML = d;
  return svg;
}

const AREA_RULES = [
  [/valid|idea|problem|discover|research|insight/i, 'bulb', 'a1'],
  [/product|ux|design|strategy|roadmap|mvp/i, 'box', 'a2'],
  [/growth|market|brand|seo|content|sales|go.?to|gtm|acqui/i, 'bars', 'a3'],
  [/fund|invest|financ|pitch|raise|vc|capital|revenue|pricing/i, 'money', 'a4'],
  [/team|hir|talent|people|culture|leader|founder/i, 'team', 'a5'],
  [/operat|process|supply|logist|scale|ops/i, 'gear', 'a6'],
  [/tech|engineer|ai|ml|data|software|cloud|architect|code|dev/i, 'code', 'a2'],
  [/legal|compliance|regulat|ip|policy/i, 'law', 'a6'],
];
function areaLook(t) {
  for (const [re, ic, tone] of AREA_RULES) if (re.test(t)) return [ic, tone];
  return ['target', 'a1'];
}

function statCell(ic, value, label) {
  return el('div.mcx-stat',
    el('span.mcx-stat-ic', areaIcon(ic, 22)),
    el('b', value),
    el('span', label));
}

export function catalogCard(m, opts = {}) {
  const { rank, fit, parts, why, extra, compact, shared, onInstant } = opts;
  if (compact) return compactCard(m, opts);

  const now = isAvailableNow(m);
  const open = () => navigate(`/mentor/${m.id}`);
  const book = () => { state.wantBook = m.id; navigate(`/mentor/${m.id}`); };
  const stop = (fn) => (e) => { e.stopPropagation(); fn(); };
  const v = verifiedCount(m);
  const years = Number(m.years) || 0;
  const sessions = Number(m.sessions) || 0;
  const r = Number(m.rating) || 0;
  const n = Number(m.reviews) || 0;

  const careerBits = [
    m.company || '',
    years ? `${years}+ Years Experience` : (m.band ? `${m.band} experience` : ''),
  ].filter(Boolean);
  const place = [(m.geos ?? [])[0], m.tz].filter(Boolean);

  const quote = String(m.tagline || m.quote || (m.wins ?? [])[0] || '').trim();
  const price = priceLabel(m);
  const mins = m.sessionMins ?? 45;

  const areas = (m.expertise ?? []).slice(0, 6);

  return el('article.mc.mcx', {
    class: now ? 'is-live' : '',
    tabIndex: 0,
    role: 'link',
    'aria-label': `${m.name}${m.occupation ? `, ${m.occupation}` : ''} — open profile`,
    onclick: open,
    onkeydown: (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) open(); },
  },
    rank ? el('span.mcx-rank', `#${rank} match`) : null,

    el('div.mcx-main',
      el('div.mcx-left',
        el('div.mcx-photo', portrait(m, { size: 320 })),
        quote
          ? el('blockquote.mcx-quote',
              el('span.mcx-qmark', areaIcon('quote', 26)),
              el('p', quote))
          : el('div.mcx-quote.mcx-pricebox',
              el('span.mcx-pl', 'Session'),
              el('b', price),
              el('span.mcx-ps', `${mins} min video call`))),

      el('div.mcx-right',
        el('div.mcx-toprow',
          el('span', { class: `mcx-avail${now ? ' now' : ''}` },
            el('span.mcx-dot'), now ? 'At their desk now' : 'Available for Mentoring'),
          typeof fit === 'number' ? fitDial(fit) : null),
        el('h3.mcx-name', m.name,
          v ? el('span.mc-ver', { title: `${v} of 3 checks verified — ID, LinkedIn, company` },
            icon('shield', 13), `${v}/3`) : null),
        m.occupation ? el('div.mcx-title', m.occupation) : null,
        careerBits.length
          ? el('div.mcx-career', careerBits.flatMap((b, i) => i ? [el('span.mcx-sep', '|'), el('span', b)] : [el('span', b)]))
          : null,
        place.length
          ? el('div.mcx-place', areaIcon('build', 20),
              place.flatMap((b, i) => i ? [el('span.mcx-sep', '|'), el('span', b)] : [el('span', b)]),
              el('span.mcx-sep', '|'), el('span', 'Open to Remote'))
          : el('div.mcx-place', areaIcon('build', 20), el('span', 'Open to Remote')),

        el('div.mcx-stats',
          statCell('people', sessions ? `${sessions}${sessions >= 10 ? '+' : ''}` : '0', 'Meetings Held'),
          statCell('rocket', years ? `${years}+` : '—', 'Years Experience'),
          r && n ? statCell('trophy', r.toFixed(1), `Rating (${n})`) : statCell('star', 'New', 'On ValWithProof')),

        m.bio ? el('p.mcx-bio', m.bio) : null)),

    shared?.length || areas.length
      ? el('section.mcx-areas',
          el('h4', shared?.length ? 'In common' : 'Areas of Expertise'),
          el('div.mcx-chips', (shared?.length ? shared.slice(0, 6) : areas).map((t) => {
            const [ic, tone] = areaLook(t);
            return el('span', { class: `mcx-chip ${tone}` }, el('span.mcx-chip-ic', areaIcon(ic, 22)), el('span', t));
          })))
      : null,

    extra ?? null,
    whyBlock(parts, why),

    el('div.mcx-foot',
      el('button.btn.p.mcx-book', { onclick: stop(book) },
        areaIcon('cal', 22),
        quote ? `Book a Session · ${price}` : 'Book a Session'),
      now && onInstant
        ? el('button.btn.mcx-now', { onclick: stop(() => onInstant(m)) }, icon('bolt', 18), 'Start now')
        : null,
      el('button.btn.mcx-view', { onclick: stop(open) }, icon('message', 20), 'View Profile'),
      el('button.btn.mcx-msg', {
        onclick: stop(() => navigate(`/messages/${m.id}`)),
        'aria-label': `Message ${m.name}`, title: `Message ${m.name}`,
      }, icon('mail', 18))));
}

/* The small card under a profile ("Similar mentors") — unchanged layout. */
function compactCard(m, opts = {}) {
  const { shared } = opts;
  const now = isAvailableNow(m);
  const role = [m.occupation, m.company].filter(Boolean).join(' · ');
  const open = () => navigate(`/mentor/${m.id}`);
  const stop = (fn) => (e) => { e.stopPropagation(); fn(); };
  const v = verifiedCount(m);

  return el('article.mc.mc-compact', {
    class: now ? 'is-live' : '',
    tabIndex: 0,
    role: 'link',
    'aria-label': `${m.name}${role ? `, ${role}` : ''} — open profile`,
    onclick: open,
    onkeydown: (e) => { if (e.key === 'Enter') open(); },
  },
    now ? el('div.mc-top', el('span.mc-live', el('span.livedot'), 'At their desk now')) : null,
    el('div.mc-head',
      portrait(m, { size: 48 }),
      el('div.mc-who',
        el('div.mc-name',
          el('b', m.name),
          v ? el('span.mc-ver', { title: `${v} of 3 checks verified — ID, LinkedIn, company` },
            icon('shield', 13), `${v}/3`) : null),
        role ? el('div.mc-role', role) : null)),
    el('div.mc-badges', m.tier ? tierPill(m) : null, ratingChip(m)),
    tagsRow(m, shared),
    el('div.mc-foot',
      el('div.mc-price', el('b', priceLabel(m)), el('span', `/ ${m.sessionMins ?? 45} min video`)),
      el('div.mc-act', el('button.btn.p', { onclick: stop(open) }, 'View'))));
}

/* The grid the cards sit in — two up on the shortlist, three in the
   directory and under a profile, one on a phone. */
export const catalogGrid = (cards, { cols = 3 } = {}) =>
  el(`div.mc-grid.mc-c${cols}.vwp-stagger`, cards);

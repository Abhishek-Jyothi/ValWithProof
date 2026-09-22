/* Formatting + small shared UI atoms. */

import { el } from './dom.js';
import { icon } from './icons.js';

/* `inr` lived here — it formatted credit prices in rupees. Nothing in this app
   charges for anything any more, so there is no money left to format.

   What is left is the mentor's *listed* range, which is a claim rather than an
   invoice: a mentor quoting out of Singapore lists in S$, and showing that as
   ₹ would be a lie about the number. Session payment is still settled in
   rupees by the gateway, and that path does not come through here. */
const CURRENCY = {
  INR:{s:'₹',l:'en-IN'},  USD:{s:'$',l:'en-US'},   EUR:{s:'€',l:'de-DE'},
  GBP:{s:'£',l:'en-GB'},  AED:{s:'AED',l:'en-AE'}, SGD:{s:'S$',l:'en-SG'},
  AUD:{s:'A$',l:'en-AU'}, CAD:{s:'C$',l:'en-CA'},  JPY:{s:'¥',l:'ja-JP'},
  CHF:{s:'CHF',l:'de-CH'},
};
export const money = (n, code = 'INR') => {
  const k = CURRENCY[String(code || 'INR').toUpperCase()] ?? CURRENCY.INR;
  return k.s + Math.round(Number(n) || 0).toLocaleString(k.l);
};
/* "₹2,000–₹8,000", or nothing at all when the mentor has not listed one.
   An empty string rather than a dash: a missing range is not a range of zero,
   and the caller decides whether to render the row. */
export const priceRange = (m) => {
  const lo = Number(m?.minPrice) || 0, hi = Number(m?.maxPrice) || 0;
  if (lo <= 0 && hi <= 0) return '';
  const c = m.currency || 'INR';
  if (lo > 0 && hi > lo) return `${money(lo, c)}–${money(hi, c)}`;
  return money(hi > lo ? hi : lo, c);
};

export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

/* Slots are stored in UTC. Render them in a given offset, flagging day rollover. */
export function atOffset(utcHour, offset) {
  let h = utcHour + offset, day = 0;
  if (h >= 24) { h -= 24; day = 1; }
  if (h < 0) { h += 24; day = -1; }
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60);
  const ap = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return { t: `${h12}:${String(mm).padStart(2, '0')} ${ap}`, day };
}

export function dateLabel(iso) {
  const d = new Date(`${iso}T00:00:00Z`);
  return `${DAY_NAMES[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

export function timeAgo(iso) {
  if (!iso) return '';
  const secs = (Date.now() - new Date(iso).getTime()) / 1000;
  if (secs < 45) return 'just now';
  if (secs < 3600) return `${Math.round(secs / 60)}m ago`;
  if (secs < 86400) return `${Math.round(secs / 3600)}h ago`;
  return `${Math.round(secs / 86400)}d ago`;
}

/* The next seven days, as UTC date keys — the booking window. */
export function upcomingDays(count = 7) {
  const out = [];
  const base = new Date();
  base.setUTCHours(0, 0, 0, 0);
  for (let i = 1; i <= count; i++) {
    const d = new Date(base);
    d.setUTCDate(d.getUTCDate() + i);
    out.push(d);
  }
  return out;
}
export const dateKey = d => d.toISOString().slice(0, 10);

/* ── atoms ──────────────────────────────────────────────── */

export function stars(value, size) {
  const full = Math.floor(value);
  const half = value - full >= 0.5;
  return el('span.stars', size ? { style: { fontSize: size } } : {},
    '★'.repeat(full), half ? '⯨' : '',
    el('span', { style: { color: '#dde0e5' } }, '★'.repeat(5 - full - (half ? 1 : 0))));
}

/* Seniority, not price. The tier used to carry a credit cost; meetings are
   free now, so what is left is the part a founder actually wanted to know. */
export const tierPill = m =>
  el('span.tier', { style: { background: m.tier?.color ?? 'var(--g600)' } },
    `${m.tier?.tier ?? '—'} · ${m.band ?? '—'}`);

export const verifiedBadge = m => {
  const n = [m.idVerified, m.linkedinVerified, m.companyVerified].filter(Boolean).length;
  return el('span.vbadge', `✓ ${n}/3 verified`);
};

export const mentorTag = () => el('span.tag.g', '◆ Business mentor');

/* `name` is an icon from icons.js, not a glyph. It used to be the emoji
   itself, passed in by each caller — which is how one product ended up with
   a magnifying glass, a shrug and a rocket all meaning "nothing here". */
export const empty = (name, text, action) =>
  el('div.card.empty', icon(name, 28), text,
    action ? el('div', { style: { marginTop: '12px' } }, action) : null);

export const errorBar = (err, retry) =>
  el('div.errbar',
    icon('warn', 18),
    el('div', { style: { flex: 1 } },
      el('b', err.status === 0 ? 'Cannot reach the server' : 'Something went wrong'),
      el('div', { style: { marginTop: '3px' } }, err.message),
      err.detail ? el('div.help', typeof err.detail === 'string' ? err.detail : JSON.stringify(err.detail)) : null),
    retry ? el('button.btn.sm', { onclick: retry }, 'Retry') : null);

export const spinner = (label = 'Loading…') =>
  el('div.loading', el('span.spin'), label);

/* ── an attachment, as it is drawn ───────────────────────────────────────
   The bytes and the upload live in /assets/attach.js (served by the gateway).
   This is only the markup, and it is here rather than in one view because the
   inbox, the meeting room and support all draw the same thing and three
   slightly different chips is how one product starts looking like three.

   Returns null when the attachment helper is absent — standalone on its own
   port there is no gateway, so there are no attachments to draw. */
export function attachmentChip(f) {
  const A = window.VWPAttach;
  if (!A || !f) return null;
  const d = A.describe(f.kind);
  return f.inline
    ? el('a.fchip.img', { href: A.urlFor(f), target: '_blank', rel: 'noopener noreferrer',
        title: `${f.name} · ${A.humanSize(f.size)}` },
        el('img', { src: A.urlFor(f, { inline: true }), alt: f.name, loading: 'lazy' }),
        el('span.fchip-cap', f.name))
    : el('a.fchip.doc', { href: A.urlFor(f), target: '_blank', rel: 'noopener noreferrer' },
        el('span.fchip-ico', { style: { background: d.tint } }, icon(d.icon, 14)),
        el('span.fchip-meta',
          el('span.fchip-name', f.name),
          el('span.fchip-sub', `${d.label} · ${A.humanSize(f.size)} · download`)));
}

/* ── links people typed ───────────────────────────────────────────────────
   A mentor's LinkedIn and website were collected on the application form and
   then printed as text: "linkedin.com/in/priya-raman", flat, in a table cell.
   A founder deciding whether to trust a stranger has one obvious next move —
   go and look at the LinkedIn — and the product made them select the text and
   paste it into a new tab.

   Two things stand between "text that looks like a URL" and "an anchor you can
   safely click":

     the scheme.  People type "linkedin.com/in/x", "in/x", "www.site.com" and
                  occasionally the whole https:// URL. A bare host in an href
                  is a RELATIVE path — `<a href="linkedin.com/in/x">` navigates
                  to /f/experts/linkedin.com/in/x inside this app. So a missing
                  scheme is added rather than hoped for.

     the danger.  This string came from a form. `javascript:` and `data:` in an
                  href execute in this origin, so the ONLY schemes that survive
                  are http and https, checked after parsing rather than by
                  looking for a prefix — "java\tscript:" is a prefix check that
                  passes and a URL that runs.

   Anything that is not a link comes back null and the caller prints the text,
   because a dead anchor is worse than no anchor. */
const LINKEDIN_BARE = /^(?:in|company|pub)\/[\w\-%.]+/i;

export function toHref(raw) {
  let s = String(raw ?? '').trim();
  if (!s || s === '—') return null;
  /* "in/priya" and "company/acme" are how people write a LinkedIn path when
     the form's placeholder shows them the tail of one. */
  if (LINKEDIN_BARE.test(s)) s = `linkedin.com/${s}`;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = `https://${s}`;
  let u;
  try { u = new URL(s); } catch { return null; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
  if (!u.hostname.includes('.')) return null;      // "https://foo" is not a site
  return u.href;
}

/** How a URL should read once it is a link: no scheme, no trailing slash. */
export const linkLabel = (raw) => String(raw ?? '')
  .replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');

/**
 * A value that may or may not be a link.
 *
 * `rel="noopener noreferrer"` on every one: these point at pages this product
 * does not control, and without noopener the opened tab can navigate this one.
 */
export function linkOrText(raw, { fallback = '—' } = {}) {
  const href = toHref(raw);
  if (!href) return el('span', String(raw ?? '').trim() || fallback);
  return el('a.exlink', { href, target: '_blank', rel: 'noopener noreferrer' },
    linkLabel(raw), el('span.exlink-ic', '↗'));
}

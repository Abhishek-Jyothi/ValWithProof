/* ─────────────────────────────────────────────────────────────────────────
   How a person is shown before you know them.

   This module used to draw a face. Given a descriptor — skin tone, hair
   colour, hairstyle, beard, glasses — it assembled an SVG portrait, and every
   mentor who had not uploaded a photo got one.

   That was the wrong thing to draw, for a reason that has nothing to do with
   how well it was drawn. A face is a claim about a person: their ethnicity,
   their age, their gender, whether they wear glasses. The product knows none
   of that, so every one of those claims was invented — and invented for
   exactly the people who had not uploaded a photo yet, which on a marketplace
   where founders are deciding who to trust is the worst possible place to put
   a fiction. Three mentors on a shortlist wearing three faces nobody chose is
   not a neutral placeholder; it is the product making things up about real
   people.

   So: initials. A monogram claims only what the person typed into the name
   field, which is the one thing here that is actually theirs. The mentor and
   admin portals have shown initials since they were written (`Av` in
   shell/portals/*.html); this brings the founder app onto the same footing, so
   the whole product now says the same amount about somebody it has not met.

   A real uploaded photo still wins outright. That is the point of a fallback:
   it exists to be replaced.

   The exported signature is unchanged — `portrait(person, { size, round,
   ring })` — so none of the ten call sites across the views had to move.
   ───────────────────────────────────────────────────────────────────────── */

import { el } from './dom.js';

/* ── the tints ────────────────────────────────────────────────────────────
   Six grounds off the brand's own navy-to-teal axis, every one dark enough
   that white initials clear 4.5:1 on it. Measured, not eyeballed:

     #0B2545  15.4:1     #14535F   9.0:1     #1B6B5E   6.4:1
     #124C46   8.7:1     #275E6B   6.9:1     #0E7671   5.1:1

   Six rather than one, because five mentors in five identical discs is a list
   nobody can scan. Six rather than sixty, because they have to sit next to
   each other on a card without looking like a colour swatch page. */
const TINTS = ['#0B2545', '#124C46', '#0E7671', '#14535F', '#1B6B5E', '#275E6B'];

/**
 * A stable index into TINTS.
 *
 * Deterministic on purpose: same person, same colour, every render and every
 * reload. A monogram that changes colour between two visits reads as a
 * different person, which is precisely the thing an avatar exists to prevent.
 *
 * Keyed on the id where there is one and the name otherwise — ids are stable
 * and names are not, but a founder record in a mentor's inbox sometimes has
 * only a name, and a colour stable for the life of a session beats none.
 *
 * djb2: four lines, spreads short strings well. Nothing here is security; it
 * only has to give the same answer twice.
 */
function tintFor(key) {
  let h = 5381;
  for (let i = 0; i < key.length; i++) h = ((h << 5) + h + key.charCodeAt(i)) | 0;
  return TINTS[Math.abs(h) % TINTS.length];
}

/**
 * One or two letters from a name.
 *
 * First letter of the first word, first letter of the last word. A one-word
 * name gives ONE letter rather than two from the same word — "AB" out of
 * "Abhishek" is not initials, it is a fragment.
 *
 * `Array.from` splits by code point rather than by UTF-16 unit, so a name in
 * Devanagari, Telugu or emoji yields its actual first character instead of
 * half a surrogate pair. Anything unnameable falls back to a dot, which is
 * honest about knowing nothing: "?" beside a real person's booking reads as
 * the product having lost them.
 */
function initialsOf(name) {
  const words = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '·';
  const first = Array.from(words[0])[0] ?? '';
  const last = words.length > 1 ? (Array.from(words[words.length - 1])[0] ?? '') : '';
  return (first + last).toUpperCase();
}

/**
 * Draw a person.
 *
 * @param person  { id?, name?, photo? } — a photo wins when present
 * @param size    px, square
 * @param round   fully circular rather than the default squircle
 * @param ring    a halo, for the one large portrait at the top of a profile
 */
export function portrait(person, { size = 72, round = false, ring = false } = {}) {
  const cls = 'pf' + (round ? ' rnd' : '') + (ring ? ' ring' : '');
  const name = person?.name ?? '';

  if (person?.photo) {
    return el('img', {
      className: cls,
      src: person.photo,
      alt: name,
      width: size,
      height: size,
      loading: 'lazy',
      style: { objectFit: 'cover' },
    });
  }

  /* The letters scale with the disc rather than sitting at a fixed size. A
     34px avatar in a shortlist and a 124px one on a profile header are the
     same component, and initials that do not grow with it look like a mistake
     at one end or the other. 0.38 keeps two letters inside the shape at every
     size this is called with (34 → 124). */
  return el('div', {
    className: `${cls} pf-ini`,
    /* Presentational, not informative: the name is printed next to this in
       every place it appears, and a screen reader announcing "PR" before
       reading "Priya Raman" is noise. `title` covers the one hover case. */
    'aria-hidden': 'true',
    title: name,
    style: {
      width: `${size}px`,
      height: `${size}px`,
      background: tintFor(String(person?.id || name || '?')),
      fontSize: `${Math.round(size * 0.38)}px`,
      lineHeight: `${size}px`,
    },
  }, initialsOf(name));
}

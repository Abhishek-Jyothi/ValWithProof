/* ─────────────────────────────────────────────────────────────────────────
   How a person is shown before you know them — the React export's copy.

   This file used to assemble an SVG face from a descriptor: skin tone, hair
   colour, hairstyle, beard, glasses. Every mentor without an uploaded photo
   got one, and every one of those five fields was invented — the product knows
   none of them. Inventing an appearance for a real, named person, on the page
   founders use to decide whether to trust them, is not a neutral placeholder.

   Initials claim only what the person typed into the name field, which is the
   one thing here that is actually theirs. A real photo still wins outright;
   that is the point of a fallback.

   Mirrors features/experts/public/js/portrait.js — the running app's version
   and the exported one should not disagree about how people are drawn.
   ───────────────────────────────────────────────────────────────────────── */

/* Six grounds off the brand's navy-to-teal axis, each dark enough that white
   initials clear 4.5:1 on it. Six rather than one so a list of mentors can be
   scanned; six rather than sixty so a card does not read as a swatch page. */
const TINTS = ['#0F2137', '#124C46', '#0E7C70', '#14535F', '#1B6B5E', '#275E6B'];

/* Deterministic: same person, same colour, every render and every reload. A
   monogram that changes colour between two visits reads as a different person,
   which is the one thing an avatar exists to prevent. djb2 — nothing here is
   security, it only has to give the same answer twice. */
function tintFor(key) {
  let h = 5381;
  for (let i = 0; i < key.length; i++) h = ((h << 5) + h + key.charCodeAt(i)) | 0;
  return TINTS[Math.abs(h) % TINTS.length];
}

/* First letter of the first word, first letter of the last. A one-word name
   gives ONE letter — "AB" out of "Abhishek" is a fragment, not initials.
   `Array.from` splits by code point, so a name in Devanagari or Telugu yields
   its actual first character rather than half a surrogate pair. */
function initialsOf(name) {
  const words = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '·';
  const a = Array.from(words[0])[0] ?? '';
  const b = words.length > 1 ? (Array.from(words[words.length - 1])[0] ?? '') : '';
  return (a + b).toUpperCase();
}

export function Portrait({ person, size = 72, round = false, ring = false }) {
  const cls = `pf${round ? ' rnd' : ''}${ring ? ' ring' : ''}`;
  const name = person?.name ?? '';

  if (person?.photo) {
    return (
      <img
        className={cls}
        src={person.photo}
        alt={name}
        width={size}
        height={size}
        loading="lazy"
        style={{ objectFit: 'cover' }}
      />
    );
  }

  return (
    <div
      className={`${cls} pf-ini`}
      /* Presentational: the name is printed beside this everywhere it appears,
         and a screen reader announcing "PR" before "Priya Raman" is noise. */
      aria-hidden="true"
      title={name}
      style={{
        width: size,
        height: size,
        background: tintFor(String(person?.id || name || '?')),
        /* The letters scale with the disc — a 34px avatar in a list and a
           124px one on a profile header are the same component. */
        fontSize: Math.round(size * 0.38),
        lineHeight: `${size}px`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#fff',
        fontWeight: 700,
        letterSpacing: '.02em',
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      {initialsOf(name)}
    </div>
  );
}

export default Portrait;

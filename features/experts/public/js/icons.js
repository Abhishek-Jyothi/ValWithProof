/* ── The product's icons ───────────────────────────────────────────────────
   One line-drawn set, replacing the emoji this product used to mark things
   with.

   Emoji were the wrong tool for three reasons and the third is the one that
   matters. They are a different drawing on every platform — Segoe on Windows,
   Apple Color on a Mac, Noto on Android — so a list that lines up on the
   machine it was written on does not line up anywhere else. They are COLOUR,
   in a product whose entire palette is three colours. And they are somebody
   else's iconography: 📹 is a camcorder, not this product's idea of a video
   call, and 🧾 is a Japanese receipt.

   These are 24×24, stroked, and take `currentColor` — so an icon is whatever
   colour the text beside it is, which is the navy nearly everywhere and the
   accent where a row is marked. No fills, no second colour, nothing to keep
   in step with the palette.

   GENERATED. Both copies of this file come from the table in
   scripts/gen-icons (see the repo history); the founder app cannot import
   from shell/assets and the portals cannot import an ES module, so the same
   drawings exist twice on purpose. Change one, change both.
   ───────────────────────────────────────────────────────────────────────── */

const P = {
  warn:     '<path d="M12 3.6 2.6 19.4h18.8L12 3.6Z"/><path d="M12 9.6v4.2"/><path d="M12 16.6h.01"/>',
  lock:     '<rect x="4.4" y="10.4" width="15.2" height="9.8" rx="2.2"/><path d="M8 10.4V7.6a4 4 0 0 1 8 0v2.8"/>',
  video:    '<rect x="2.6" y="6.4" width="12.6" height="11.2" rx="2.2"/><path d="m15.2 10.6 5.4-3v8.8l-5.4-3Z"/>',
  message:  '<path d="M20.4 12.2a7.6 7.6 0 0 1-7.6 7.6 7.8 7.8 0 0 1-3.4-.8L4 20.4l1.4-5.2a7.6 7.6 0 1 1 15 -3Z"/>',
  doc:      '<path d="M13.6 2.8H7.2a2 2 0 0 0-2 2v14.4a2 2 0 0 0 2 2h9.6a2 2 0 0 0 2-2V8.2Z"/><path d="M13.6 2.8v5.4h5.2"/><path d="M8.6 13h6.8M8.6 16.6h4.4"/>',
  note:     '<path d="M11.6 4.4H6.4a2 2 0 0 0-2 2v11.2a2 2 0 0 0 2 2h11.2a2 2 0 0 0 2-2v-5.2"/><path d="m17.4 3.6 3 3L12 15H9v-3Z"/>',
  receipt:  '<path d="M5.4 3.6h13.2v17.2l-2.2-1.4-2.2 1.4-2.2-1.4-2.2 1.4-2.2-1.4-2.2 1.4Z"/><path d="M8.6 8.2h6.8M8.6 12.2h6.8"/>',
  id:       '<rect x="2.8" y="5.2" width="18.4" height="13.6" rx="2.2"/><circle cx="8.8" cy="11.4" r="2.1"/><path d="M5.4 16.4c.5-1.6 1.8-2.4 3.4-2.4s2.9.8 3.4 2.4"/><path d="M15 10.2h3.6M15 13.6h3.6"/>',
  clip:     '<path d="M20 11.2 12 19.2a4.6 4.6 0 0 1-6.6-6.5l8.2-8.2a3.1 3.1 0 0 1 4.4 4.4l-8.2 8.2a1.6 1.6 0 0 1-2.2-2.2l7.5-7.5"/>',
  search:   '<circle cx="10.8" cy="10.8" r="6.4"/><path d="m15.6 15.6 4.4 4.4"/>',
  inbox:    '<path d="M20.6 12.6v5.2a2 2 0 0 1-2 2H5.4a2 2 0 0 1-2-2v-5.2"/><path d="m3.4 12.6 2.8-7a2 2 0 0 1 1.9-1.2h7.8a2 2 0 0 1 1.9 1.2l2.8 7"/><path d="M8.8 12.6a3.2 3.2 0 0 0 6.4 0"/>',
  chart:    '<path d="M4.4 20.2V10M10.2 20.2V4.6M16 20.2v-6.6M21.2 20.2H2.8"/>',
  trend:    '<path d="m3.4 16.6 5.2-5.4 3.6 3.6 7.6-8"/><path d="M14.8 6.8h5.6v5.6"/>',
  user:     '<circle cx="12" cy="8.4" r="3.8"/><path d="M4.8 20.2c.6-3.7 3.5-5.8 7.2-5.8s6.6 2.1 7.2 5.8"/>',
  calendar: '<rect x="3.4" y="5.4" width="17.2" height="15.2" rx="2.2"/><path d="M3.4 10.2h17.2M8.2 3.4v4M15.8 3.4v4"/>',
  clock:    '<circle cx="12" cy="12" r="8.6"/><path d="M12 7v5.4l3.4 2"/>',
  shield:   '<path d="M12 3 5 5.8v5.4c0 4.3 2.9 7.8 7 9.2 4.1-1.4 7-4.9 7-9.2V5.8Z"/><path d="m9.2 12 2 2 3.6-3.8"/>',
  life:     '<circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="3.6"/><path d="m5.9 5.9 3.6 3.6M14.5 14.5l3.6 3.6M18.1 5.9l-3.6 3.6M9.5 14.5l-3.6 3.6"/>',
  repeat:   '<path d="M3.6 8.6h12.2a4 4 0 0 1 4 4"/><path d="m6.6 5.4-3 3.2 3 3.2"/><path d="M20.4 15.4H8.2a4 4 0 0 1-4-4"/><path d="m17.4 18.6 3-3.2-3-3.2"/>',
  bolt:     '<path d="M13.4 2.6 4.6 13.4h6.2l-.8 8 8.8-10.8h-6.2Z"/>',
  image:    '<rect x="3.4" y="4.8" width="17.2" height="14.4" rx="2.2"/><circle cx="8.6" cy="10" r="1.7"/><path d="m4.2 17.4 4.8-4.6 3.4 3.2 3-2.8 4.4 4.2"/>',
  archive:  '<rect x="3" y="4.6" width="18" height="4.4" rx="1.4"/><path d="M4.8 9v9.4a2 2 0 0 0 2 2h10.4a2 2 0 0 0 2-2V9"/><path d="M10 13h4"/>',
  book:     '<path d="M4.4 4.6a2 2 0 0 1 2-2H18v18.8H6.4a2 2 0 0 1-2-2Z"/><path d="M4.4 17.4a2 2 0 0 1 2-2H18"/>',
  screen:   '<rect x="2.8" y="4.4" width="18.4" height="12.2" rx="2.2"/><path d="M9 20.4h6M12 16.6v3.8"/>',
  mic:      '<rect x="9.2" y="2.8" width="5.6" height="11.2" rx="2.8"/><path d="M5.6 11.6a6.4 6.4 0 0 0 12.8 0"/><path d="M12 18v3.2"/>',
  micoff:   '<path d="M9.2 5.4a2.8 2.8 0 0 1 5.6.4v5.4"/><path d="M14.8 14.6a2.8 2.8 0 0 1-5.6-.6V8.6"/><path d="M5.6 11.6a6.4 6.4 0 0 0 9.8 5.4M18.4 11.6v.6"/><path d="m3.4 3.4 17.2 17.2"/>',
  record:   '<circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="3.6" fill="currentColor" stroke="none"/>',
  flag:     '<path d="M5.4 21V3.6h11.2l-2.2 4 2.2 4H5.4"/>',
  block:    '<circle cx="12" cy="12" r="8.6"/><path d="m6 6 12 12"/>',
  print:    '<path d="M7 9V3.6h10V9"/><rect x="3.6" y="9" width="16.8" height="7.4" rx="2"/><path d="M7 14.4h10v6H7Z"/>',
  mail:     '<rect x="2.8" y="5" width="18.4" height="14" rx="2.2"/><path d="m3.4 7 8.6 6 8.6-6"/>',
  bell:     '<path d="M18 9a6 6 0 1 0-12 0c0 5-2 6.4-2 6.4h16S18 14 18 9Z"/><path d="M13.7 19.4a2 2 0 0 1-3.4 0"/>',
  folder:   '<path d="M3.4 7.4a2 2 0 0 1 2-2h4l2.2 2.6h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5.4a2 2 0 0 1-2-2Z"/>',
  puzzle:   '<path d="M9 3.6h2.4a1.8 1.8 0 1 1 3 0H17a1.4 1.4 0 0 1 1.4 1.4v2.6a1.8 1.8 0 1 0 0 3V14a1.4 1.4 0 0 1-1.4 1.4h-2.6a1.8 1.8 0 1 0-3 0H9A1.4 1.4 0 0 1 7.6 14v-2.6a1.8 1.8 0 1 1 0-3V5A1.4 1.4 0 0 1 9 3.6Z"/>',
  down:     '<path d="M12 3.6v12.8"/><path d="m6.8 11.6 5.2 5.2 5.2-5.2"/><path d="M4.4 20.4h15.2"/>',
  check:    '<path d="m5 12.6 4.6 4.6L19 6.6"/>',
  chevron:  '<path d="m6 9 6 6 6-6"/>',
  copy:     '<rect x="8" y="8" width="13" height="13" rx="2.2"/><path d="M16 8V5.2A2.2 2.2 0 0 0 13.8 3H5.2A2.2 2.2 0 0 0 3 5.2v8.6A2.2 2.2 0 0 0 5.2 16H8"/>',
  ext:      '<path d="M14 4h6v6"/><path d="M20 4 11 13"/><path d="M18 14v4.8a1.2 1.2 0 0 1-1.2 1.2H5.2A1.2 1.2 0 0 1 4 18.8V7.2A1.2 1.2 0 0 1 5.2 6H10"/>',
  /* Added 2 Oct 2026 for the mentor profile (sample) — experts copy only. */
  target:   '<circle cx="12" cy="12" r="8.4"/><circle cx="12" cy="12" r="4.4"/><path d="M12 12 19 5M16.4 4.6v3h3"/>',
  briefcase:'<rect x="3.4" y="7.2" width="17.2" height="12.6" rx="2.2"/><path d="M8.8 7.2V5.4a1.6 1.6 0 0 1 1.6-1.6h3.2a1.6 1.6 0 0 1 1.6 1.6v1.8M3.4 12.4h17.2"/>',
  pin:      '<path d="M12 21s-6.6-5.6-6.6-11a6.6 6.6 0 0 1 13.2 0c0 5.4-6.6 11-6.6 11Z"/><circle cx="12" cy="10" r="2.4"/>',
  info:     '<circle cx="12" cy="12" r="8.6"/><path d="M12 11v5.4M12 7.8v.01"/>',
  linkedin: '<rect x="3.4" y="3.4" width="17.2" height="17.2" rx="2.4"/><path d="M8 10.4v6M8 7.6v.01M12 16.4v-3.6a2.3 2.3 0 0 1 4.6 0v3.6M12 10.4v6"/>',
  bars:     '<path d="M6 20v-5M12 20V9M18 20V4"/>',
  arrowleft:'<path d="M19 12H5M11 6l-6 6 6 6"/>',
  trash:    '<path d="M4 6.6h16M9.4 6.6V4.4h5.2v2.2M6.4 6.6l.9 12.6a1.6 1.6 0 0 0 1.6 1.4h6.2a1.6 1.6 0 0 0 1.6-1.4l.9-12.6"/>',
  card:     '<rect x="3" y="5.4" width="18" height="13.2" rx="2"/><path d="M3 9.8h18M6.6 15h3.6"/>',
  globe:    '<circle cx="12" cy="12" r="8.6"/><path d="M3.4 12h17.2M12 3.4c2.4 2.4 3.6 5.3 3.6 8.6s-1.2 6.2-3.6 8.6c-2.4-2.4-3.6-5.3-3.6-8.6S9.6 5.8 12 3.4Z"/>',
  building: '<path d="M4.6 20.6V4.6a1.2 1.2 0 0 1 1.2-1.2h7.4a1.2 1.2 0 0 1 1.2 1.2v16M14.4 9.4h4a1.2 1.2 0 0 1 1.2 1.2v10M3 20.6h18M8 7.4h3M8 11h3M8 14.6h3M16.8 13.4h.01M16.8 16.6h.01"/>',
  languages:'<path d="M4 5.6h9M8.6 3.6v2M11.4 5.6c-.6 3.6-3 6.8-6.6 8.6M6.6 9c1.2 2 3 3.6 5.2 4.6"/><path d="m12.6 20.4 3.8-9.2 3.8 9.2M13.8 17.6h5.2"/>',
  chevright:'<path d="m9 6 6 6-6 6"/>',
};

/**
 * One icon, as an element.
 *
 * innerHTML on a fresh <svg> rather than el(): the paths are static strings
 * from the table above, never user input, and building twelve <path> nodes
 * through the DOM API to draw a padlock is a lot of code for no gain.
 *
 * Unknown names return null, which every call site drops — a missing icon
 * should be nothing, not a broken glyph.
 */
export function icon(name, size = 16) {
  const d = P[name];
  if (!d) return null;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.7');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.classList.add('ico');
  svg.innerHTML = d;
  return svg;
}

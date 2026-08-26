/** The entire icon system — a handful of inline paths, no library.
 *
 *  Deliberately not an npm dependency: the app needs six glyphs, and pulling
 *  in an icon package would cost more than the rest of the bundle. Every icon
 *  inherits `currentColor`, so semantic colour comes from the parent, and is
 *  `aria-hidden` because in this UI an icon never carries meaning on its own —
 *  there is always a text label beside it. */
const PATHS = {
  gauge: 'M12 14l4-4M20.5 15a9 9 0 10-17 0',
  doc: 'M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8zM14 3v5h5M9 13h6M9 17h4',
  users: 'M9 8a3.5 3.5 0 100 .01M2.5 20a6.5 6.5 0 0113 0M16 5.2a3.5 3.5 0 010 5.6M18 20a6.6 6.6 0 00-2-4.7',
  db: 'M20 6c0 1.7-3.6 3-8 3S4 7.7 4 6s3.6-3 8-3 8 1.3 8 3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  chart: 'M3 3v18h18M7 15l4-5 3 3 5-7',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4',
  menu: 'M4 7h16M4 12h16M4 17h16',
  search: 'M18 11a7 7 0 11-14 0 7 7 0 0114 0zM20 20l-3.5-3.5',
  download: 'M12 3v12M7 11l5 5 5-5M4 20h16',
  external: 'M9 4h11v11M20 4L10 14M15 14v6H4V9h6',
  alert: 'M12 8v5M12 16.5v.5M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  check: 'M4 12l6 6L20 6',
  sparkle: 'M12 3l2 5.5L19.5 10 14 12l-2 5.5L10 12 4.5 10 10 8.5z',
}

export default function Icon({ name, size = 18, className = '', style }) {
  const d = PATHS[name]
  if (!d) return null
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={{ flex: 'none', ...style }}
      aria-hidden="true"
      focusable="false"
    >
      <path d={d} />
    </svg>
  )
}

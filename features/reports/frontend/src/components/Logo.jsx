/** The ValWithProof mark.
 *
 *  Inline SVG rather than an <img>. This app is served three ways — on its
 *  own Vite port in development, as a static build on its own Render service,
 *  and framed inside the product shell — and the three do not agree on what
 *  `/logo.svg` resolves to. A drawing that is part of the bundle resolves
 *  everywhere, costs no request, and takes `currentColor` for the wordmark
 *  beside it.
 *
 *  The geometry is shell/assets/logo.svg exactly: two strokes, one teal and
 *  one white, on the brand navy. Any change belongs in that file first and is
 *  copied here — the mark is one drawing, not two that look alike.
 *
 *  The gradient id is namespaced. A second copy of this component on the same
 *  page with a bare id would have both instances resolve to whichever one
 *  rendered first, which is a real bug and an invisible one.
 */
export default function Logo({ size = 32, className = '', id = 'vwp-arm-r' }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="ValWithProof"
    >
      <defs>
        <linearGradient id={id} x1="17" y1="21" x2="30.5" y2="47.5" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#16B8B0" />
          <stop offset="1" stopColor="#16B8B0" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="#0B2545" />
      <path d="M17 21 L30.5 47.5" fill="none" stroke={`url(#${id})`} strokeWidth="8.6"
        strokeLinecap="round" strokeLinejoin="round" />
      <path d="M30.5 47.5 L44 13" fill="none" stroke="#FFFFFF" strokeWidth="8.6"
        strokeLinecap="round" strokeLinejoin="round" />
      <path fill="#FFFFFF" d="M 43.4 12.6 C 52.6 12.2 57.2 20.6 53.6 27.6 C 50.4 33.8 43.4 36.6 35.2 37.4 L 37.6 30.6 C 42.6 29.9 46.4 28.2 48.2 25.2 C 50.0 22.2 48.4 19.4 44.2 19.6 Z" />
    </svg>
  )
}

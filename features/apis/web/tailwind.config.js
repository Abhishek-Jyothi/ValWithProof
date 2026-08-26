/** @type {import('tailwindcss').Config} */

/**
 * ValWithProof product palette, applied without touching a single className.
 *
 * This app was written light — `bg-white`, `text-slate-900`, `border-slate-200`
 * across every component. It was then taken dark by inverting the whole slate
 * ramp here: `slate-50` became the darkest surface and `slate-900` the lightest
 * text, so every existing utility resolved to a dark-mode colour on its own and
 * no component had to change.
 *
 * The product is light again, so the inversion is gone. Tailwind's own ramp is
 * back — which is the palette these components were written against in the
 * first place, so `bg-slate-50` is a pale page again and `text-slate-900` is
 * near-black again. Two things are kept because the app genuinely adds them: a
 * `slate-150` stop it uses as a softer divider, and Inter.
 *
 * Palette source: docs/DESIGN-TOKENS.md
 */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        /* Tailwind has no 150. This app reaches for one as a divider softer
           than slate-200 without vanishing like slate-100. */
        slate: { 150: '#E9EEF6' },
      },

      /* Shadows that read on paper: tight and neutral, near-invisible until
         they are carrying something. On navy they had to be near-black and
         generous, which on white is a smudge. */
      boxShadow: {
        sm: '0 1px 2px rgba(15,23,42,.06)',
        DEFAULT: '0 1px 3px rgba(15,23,42,.08), 0 1px 2px rgba(15,23,42,.04)',
        md: '0 4px 10px -2px rgba(15,23,42,.08), 0 2px 4px -2px rgba(15,23,42,.05)',
        lg: '0 10px 22px -6px rgba(15,23,42,.10), 0 4px 8px -4px rgba(15,23,42,.06)',
        xl: '0 20px 40px -12px rgba(15,23,42,.14), 0 8px 16px -8px rgba(15,23,42,.08)',
      },

      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI',
               'Roboto', 'Helvetica', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

/** @type {import('tailwindcss').Config} */

/**
 * ValWithProof product palette, applied without touching a single className.
 *
 * This app was written light — `bg-white`, `text-slate-900`, `border-slate-200`
 * across every component. It was then taken dark by inverting the whole slate
 * ramp here, and then light again when the product went back to paper.
 *
 * Sept 2026 does the same trick for COLOUR rather than for lightness. The app
 * is written in Tailwind's stock `slate` and `blue`; slate is a blue-grey and
 * blue is a blue, and neither appears anywhere in the ValWithProof mark. So
 * the two ramps are redefined here:
 *
 *   slate  keeps its lightness curve and takes the mark's navy hue. Every
 *          step lands within ~0.3 of the contrast ratio Tailwind's own step
 *          had (measured on white), so `text-slate-500` is still the muted
 *          ink it was and `text-slate-900` is still near-black — it is the
 *          brand navy #0B1F3A now rather than a generic slate.
 *
 *   blue   becomes the brand teal outright, cut so the steps that CARRY TEXT
 *          are the legible ones: 600 is 5.47:1 on white and 700 is 7.58:1,
 *          where Tailwind's blue-600/700 were 5.17 and 6.70. The light end
 *          (300/400/500) is the mark's own #2DD4BF / #14B8A6 family and is
 *          for fills, rings and bars — never for type.
 *
 *   emerald follows blue. A teal product cannot also own a distinct
 *          teal-green "success": #10B981 beside #14B8A6 reads as a mistake
 *          rather than as a second meaning. "Within the free tier" is the
 *          brand colour now, which is the same call shell.css makes for --ok.
 *
 * The categorical tints in components/ui.tsx — amber, rose, sky, violet,
 * orange, indigo — are deliberately NOT touched. They exist to tell one
 * avatar from another, and a set of distinguishable hues is exactly what they
 * are supposed to be.
 *
 * Nothing above requires a className to change, which is the whole point:
 * this file is the retheme.
 *
 * Palette source: docs/DESIGN-TOKENS.md
 */

/* The brand teal, as its own name too, for markup written after this. */
const brand = {
  50: '#F0FDFA', 100: '#CCFBF1', 200: '#99F6E4', 300: '#5EEAD4',
  400: '#0D9488', 500: '#14B8A6', 600: '#0F766E', 700: '#115E59',
  800: '#134E4A', 900: '#0B2C2B', 950: '#042F2E',
};

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        /* The mark's navy, carrying slate's lightness curve. `150` is a stop
           Tailwind has no equivalent for — this app reaches for a divider
           softer than 200 without vanishing like 100. */
        slate: {
          50: '#F5F9FA', 100: '#EDF3F6', 150: '#E4ECF3', 200: '#DCE6EE',
          300: '#C3D2DF', 400: '#8FA3B5', 500: '#5F7183', 600: '#445566',
          700: '#2F3F50', 800: '#1B2C3F', 900: '#0B1F3A', 950: '#061422',
        },
        blue: brand,
        emerald: brand,
        brand,
        /* The two hexes that ARE the logo, under their own names, for the
           mark and for anything that has to be exactly it. */
        navy: '#0B1F3A',
        teal: { ...brand, DEFAULT: '#14B8A6', bright: '#2DD4BF' },
      },

      /* Shadows that read on paper: tight and near-neutral, invisible until
         they are carrying something. Tinted with the navy rather than with
         Tailwind's slate, so a raised card warms towards the brand instead of
         towards grey. */
      boxShadow: {
        sm: '0 1px 2px rgba(11,31,58,.06)',
        DEFAULT: '0 1px 3px rgba(11,31,58,.08), 0 1px 2px rgba(11,31,58,.04)',
        md: '0 4px 10px -2px rgba(11,31,58,.09), 0 2px 4px -2px rgba(11,31,58,.05)',
        lg: '0 10px 22px -6px rgba(11,31,58,.11), 0 4px 8px -4px rgba(11,31,58,.06)',
        xl: '0 20px 40px -12px rgba(11,31,58,.15), 0 8px 16px -8px rgba(11,31,58,.08)',
        /* The one coloured shadow, for the one primary action per screen. */
        brand: '0 10px 24px -8px rgba(20,184,166,.5)',
      },

      /* IBM Plex Sans, which is what the rest of the product loads and names.
         This asked for Inter and index.html never loaded it, so the app set
         in the system stack while the shell next door set in Plex. */
      fontFamily: {
        sans: ['IBM Plex Sans', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI',
               'Roboto', 'Helvetica', 'Arial', 'sans-serif'],
        mono: ['IBM Plex Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },

      keyframes: {
        'vwp-rise': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to:   { opacity: '1', transform: 'none' },
        },
        'vwp-mark-in': {
          from: { opacity: '0', transform: 'translateY(-4px) rotate(-14deg) scale(.7)' },
          to:   { opacity: '1', transform: 'none' },
        },
        'vwp-shimmer': {
          from: { backgroundPosition: '200% 0' },
          to:   { backgroundPosition: '-200% 0' },
        },
      },
      animation: {
        'vwp-rise': 'vwp-rise .28s cubic-bezier(.22,.61,.36,1) both',
        'vwp-mark-in': 'vwp-mark-in .5s cubic-bezier(.34,1.4,.64,1) both',
        'vwp-shimmer': 'vwp-shimmer 1.5s linear infinite',
      },
    },
  },
  plugins: [],
};

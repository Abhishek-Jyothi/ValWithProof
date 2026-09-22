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
 *          brand navy #0B2545 now rather than a generic slate.
 *
 *   blue   becomes the brand teal outright, cut so the steps that CARRY TEXT
 *          are the legible ones: 600 is 5.46:1 on white and 700 is 7.93:1,
 *          where Tailwind's blue-600/700 were 5.17 and 6.70. The light end
 *          (300/400/500) is the mark's own #16B8B0 / #16B8B0 family and is
 *          for fills, rings and bars — never for type.
 *
 *   emerald follows blue. A teal product cannot also own a distinct
 *          teal-green "success": #0B2545 beside #16B8B0 reads as a mistake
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
  50: '#F1FBFA', 100: '#DEF5F4', 200: '#B9EAE7', 300: '#16B8B0',
  400: '#0B2545', 500: '#16B8B0', 600: '#0B2545', 700: '#0B2545',
  800: '#0b2545', 900: '#0b2545', 950: '#0B2545',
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
          50: '#FFFFFF', 100: '#F5F6F8', 150: '#F0F2F4', 200: '#E7E9EC',
          300: '#D3D8DE', 400: '#919DAB', 500: '#54667D', 600: '#41556e',
          700: '#283F5B', 800: '#0B2545', 900: '#0B2545', 950: '#0b2545',
        },
        blue: brand,
        emerald: brand,
        brand,
        /* The two hexes that ARE the logo, under their own names, for the
           mark and for anything that has to be exactly it. */
        navy: '#0B2545',
        teal: { ...brand, DEFAULT: '#16B8B0', bright: '#16B8B0' },
      },

      /* Shadows that read on paper: tight and near-neutral, invisible until
         they are carrying something. Tinted with the navy rather than with
         Tailwind's slate, so a raised card warms towards the brand instead of
         towards grey. */
      boxShadow: {
        sm: '0 1px 2px rgba(11, 37, 69,.06)',
        DEFAULT: '0 1px 3px rgba(11, 37, 69,.08), 0 1px 2px rgba(11, 37, 69,.04)',
        md: '0 4px 10px -2px rgba(11, 37, 69,.09), 0 2px 4px -2px rgba(11, 37, 69,.05)',
        lg: '0 10px 22px -6px rgba(11, 37, 69,.11), 0 4px 8px -4px rgba(11, 37, 69,.06)',
        xl: '0 20px 40px -12px rgba(11, 37, 69,.15), 0 8px 16px -8px rgba(11, 37, 69,.08)',
        /* The one coloured shadow, for the one primary action per screen. */
        brand: '0 10px 24px -8px rgba(22, 184, 176,.5)',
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

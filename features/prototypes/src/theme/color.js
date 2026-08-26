/**
 * A tiny colour kernel: enough sRGB maths to derive a whole accessible palette
 * from three named colours, and no more.
 *
 * Why this exists at all. The theme CSV names its colours in English — "Navy",
 * "Cloud", "Coral". English is not a token set. A renderer needs a background,
 * a surface, a border, body text, muted text, an accent and a colour that is
 * legible *on* the accent, and every one of those has to hold a contrast ratio
 * or the generated prototype looks plausible in a screenshot and fails the
 * moment someone reads it.
 *
 * So the pack compiler resolves each name to one base hex and derives the rest
 * here, checking WCAG contrast as it goes. Deriving beats hand-authoring 1,000
 * palettes: it cannot drift, and a fix to the ramp fixes every theme at once.
 *
 * Everything is pure and integer-rounded, so the same inputs always produce
 * byte-identical output — the engine's determinism guarantee reaches this far.
 */

/* ------------------------------------------------------------ conversions */

export function hexToRgb(hex) {
  let value = String(hex).trim().replace(/^#/, '');
  if (value.length === 3) value = value.split('').map((c) => c + c).join('');
  const int = Number.parseInt(value, 16);
  return { r: (int >> 16) & 255, g: (int >> 8) & 255, b: int & 255 };
}

const clamp255 = (n) => Math.max(0, Math.min(255, Math.round(n)));

export function rgbToHex({ r, g, b }) {
  return `#${[r, g, b].map((c) => clamp255(c).toString(16).padStart(2, '0')).join('')}`;
}

/** sRGB companding — the gamma step everyone forgets, which is why naive
 *  midpoint blends look muddy and naive contrast checks lie. */
function toLinear(channel) {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** WCAG 2.1 relative luminance. */
export function luminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/** WCAG 2.1 contrast ratio, 1 (identical) to 21 (black on white). */
export function contrast(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

export function isDark(hex) {
  return luminance(hex) < 0.4;
}

/* ------------------------------------------------------------------ mixing */

/**
 * Blend two colours in sRGB. `amount` is how much of `b` ends up in the result,
 * so `mix(bg, primary, 0.08)` is "background, faintly tinted".
 *
 * sRGB, not linear light, and the choice is load-bearing. Linear mixing is the
 * physically correct model for light, but a UI ramp is not light — it is a
 * perceptual staircase, and near black the linear model climbs it far too fast:
 * mixing an 8% white into `#0a0c11` lands around `#4a4946`, a mid grey, when
 * every designer means a barely-lifted panel. It also washes tints out at the
 * light end, turning a navy-tinted border into flat grey.
 *
 * CSS `color-mix(in srgb, …)` has the same behaviour, so tokens derived here
 * match what a developer gets writing the mix by hand in the exported project.
 * `mixLinear` stays available for the rare case that wants real light.
 */
export function mix(a, b, amount) {
  const t = Math.max(0, Math.min(1, amount));
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return rgbToHex({
    r: ca.r + (cb.r - ca.r) * t,
    g: ca.g + (cb.g - ca.g) * t,
    b: ca.b + (cb.b - ca.b) * t
  });
}

/** Physically correct blend, for gradients and opacity compositing. */
export function mixLinear(a, b, amount) {
  const t = Math.max(0, Math.min(1, amount));
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const channel = (x, y) => {
    const linear = toLinear(x) * (1 - t) + toLinear(y) * t;
    const companded = linear <= 0.0031308 ? linear * 12.92 : 1.055 * linear ** (1 / 2.4) - 0.055;
    return companded * 255;
  };
  return rgbToHex({ r: channel(ca.r, cb.r), g: channel(ca.g, cb.g), b: channel(ca.b, cb.b) });
}

export const lighten = (hex, amount) => mix(hex, '#ffffff', amount);
export const darken = (hex, amount) => mix(hex, '#000000', amount);

/** `rgba()` string from a hex plus alpha — for shadows and glass fills. */
export function alpha(hex, a) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(3))})`;
}

/* --------------------------------------------------------------- contrast */

/**
 * Walk `color` toward whichever pole helps until it clears `ratio` against
 * `bg`. Returns the first passing step, or the pole if even that cannot make
 * it — an honest failure is better than a silent one, and the compiler records
 * the shortfall in the theme's `contrast` block.
 *
 * The 40 steps of 2.5% are fine enough that the nudge stays on-hue.
 */
export function ensureContrast(color, bg, ratio, direction = 'auto') {
  if (contrast(color, bg) >= ratio) return color;
  const towardLight = direction === 'auto' ? isDark(bg) : direction === 'light';
  const pole = towardLight ? '#ffffff' : '#000000';
  let best = color;
  for (let step = 1; step <= 40; step += 1) {
    best = mix(color, pole, step * 0.025);
    if (contrast(best, bg) >= ratio) return best;
  }
  return best;
}

/** Black or white on top of `bg` — whichever a reader can actually see. */
export function readableOn(bg, dark = '#0b0d10', light = '#ffffff') {
  return contrast(dark, bg) >= contrast(light, bg) ? dark : light;
}

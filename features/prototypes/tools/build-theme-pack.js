#!/usr/bin/env node
/**
 * Compiles `data/industry-ui-themes.csv` (1,000 rows of English) into
 * `src/theme/industry-themes.json` (1,000 renderable token sets).
 *
 *   node tools/build-theme-pack.js
 *
 * The compile step is deliberate rather than lazy. Resolving names to palettes
 * and checking contrast for 1,000 themes costs ~2s; doing it per request would
 * put that on the hot path of a generator whose whole pitch is that it answers
 * instantly. Compiling once means the server boots with the work already done
 * and a theme swap is a property lookup.
 *
 * It also makes the result auditable: the JSON is committed, so a change to the
 * colour ramp shows up as a reviewable diff across every theme it touched
 * instead of silently changing what users see.
 *
 * The compiler is strict on purpose. An unrecognised colour, font or style name
 * aborts the build. The alternative — falling back to a default — produces a
 * pack that looks complete and is quietly wrong in 40 places.
 */

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  mix, lighten, darken, alpha, contrast, ensureContrast, readableOn, isDark
} from '../src/theme/color.js';
import {
  PRIMARY, SECONDARY, ACCENT, TYPOGRAPHY, MONO, DESIGN_STYLE,
  LAYOUT, NAVIGATION, HERO, CARD, CTA, INDUSTRY_ALIGNMENT, BORROWED, INDUSTRY_KEYWORDS
} from './theme-vocabulary.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const CSV_PATH = join(root, 'data', 'industry-ui-themes.csv');
const OUT_PATH = join(root, 'src', 'theme', 'industry-themes.json');

/* ----------------------------------------------------------------- csv */

/** RFC-4180 enough: handles quoted fields containing commas, which the
 *  Recommended_Components column has in every row. */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 1; } else quoted = false;
      } else field += c;
      continue;
    }
    if (c === '"') { quoted = true; continue; }
    if (c === ',') { row.push(field); field = ''; continue; }
    if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; continue; }
    if (c === '\r') continue;
    field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }

  const [header, ...body] = rows.filter((r) => r.length > 1);
  return body.map((cells) => Object.fromEntries(header.map((h, i) => [h.trim(), (cells[i] ?? '').trim()])));
}

const slug = (value) =>
  String(value).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/* ------------------------------------------------------- term specificity */

/**
 * How much a matched term should count toward "this idea is about industry X".
 *
 * Word length is a bad proxy for specificity — "portfolio" is longer than
 * "crypto" and far less telling. The right measure is rarity, and the project
 * already has it: `ml/train.py` shipped an idf vector over a 75k-row corpus of
 * startup descriptions, so a term's idf is literally how unusual it is for a
 * founder to write it. "crypto" scores 8.0, "portfolio" 5.2, "health" 4.5.
 *
 * Reusing that vector means the theme selector and the industry classifier
 * agree about what a distinctive word is, instead of each having a private
 * opinion.
 */
const MODEL = JSON.parse(readFileSync(join(root, 'src', 'normalize', 'model', 'industry-model.json'), 'utf8'));
const IDF = new Map(MODEL.terms.map((term, i) => [term, MODEL.idf[i]]));
const IDF_SORTED = [...MODEL.idf].sort((a, b) => a - b);
const IDF_MEDIAN = IDF_SORTED[Math.floor(IDF_SORTED.length / 2)];
const IDF_MAX = IDF_SORTED[IDF_SORTED.length - 1];

function termWeight(term) {
  const words = term.split(/\s+/);

  // A phrase is as specific as its rarest word, and a little more so for being
  // a phrase at all: "expense report" is a narrower claim than "expense".
  const scores = words.map((word) => IDF.get(word));
  const known = scores.filter((s) => s !== undefined);

  // Out of vocabulary means the 75k-row corpus never saw it, which is itself
  // evidence of rarity — but unverified, so it gets the median rather than the
  // top of the range.
  const base = known.length ? Math.max(...known) : IDF_MEDIAN;
  const phraseBonus = words.length > 1 ? 1.5 : 0;

  return Number(Math.min(IDF_MAX, base + phraseBonus).toFixed(3));
}

function look(table, key, what, rowId) {
  if (!(key in table)) {
    throw new Error(`Row ${rowId}: unknown ${what} "${key}". Add it to tools/theme-vocabulary.js.`);
  }
  return table[key];
}

/* ------------------------------------------------------------- palette */

/**
 * Derive eleven semantic colours from three names.
 *
 * Light themes take the secondary as paper and tint everything with the
 * primary. Dark themes throw the secondary out as a background — it is a near
 * white — and instead build the ground by crushing the primary toward black,
 * keeping the secondary only as the tint that stops the result going flat grey.
 *
 * Every foreground is pushed through `ensureContrast`, so a theme that names an
 * unreadable pairing gets a readable one and a note explaining the adjustment.
 */
function buildPalette({ primary, secondary, accent, style }) {
  const dark = style.mode === 'dark';
  const notes = [];

  // The dark ground is not "the primary, darkened" — darkening a saturated navy
  // far enough to sit behind body text kills the hue and leaves black. Instead a
  // neutral near-black is tinted *toward* the primary, which keeps the brand
  // visible in the background at a luminance text can actually sit on.
  const bg = dark ? mix('#0a0c11', primary, 0.22) : secondary;

  // The pole that surfaces are lifted toward. In dark mode the secondary is a
  // near-white, so using it instead of pure white carries the theme's warmth up
  // through every panel rather than greying it out.
  const lightPole = dark ? secondary : '#ffffff';
  const lift = style.surfaceLift;

  const surface = dark
    ? mix(bg, lightPole, 0.05 + lift * 0.03)
    : (contrast(bg, '#ffffff') < 1.06 ? mix(bg, primary, 0.03) : mix(bg, lightPole, 0.55 + lift * 0.35));

  const surfaceAlt = dark ? mix(bg, lightPole, 0.1 + lift * 0.04) : mix(bg, primary, 0.06);
  const border = dark ? mix(bg, lightPole, 0.16) : mix(bg, primary, 0.14);

  // Body text: aim for 13:1, which leaves headroom under AAA even after the
  // renderer drops opacity on secondary text.
  const textSeed = dark ? mix('#ffffff', secondary, 0.5) : darken(primary, 0.45);
  const text = ensureContrast(textSeed, bg, 13);

  // Muted text is held at the AA body floor, not below it. "Muted" is a visual
  // intention, never a licence to fall under 4.5:1.
  const mutedSeed = dark ? mix(text, bg, 0.45) : mix(text, bg, 0.42);
  const muted = ensureContrast(mutedSeed, bg, 4.5);
  if (muted !== mutedSeed) notes.push('muted text lightened to hold 4.5:1');

  // The accent has two jobs with different floors: 3:1 as a UI surface against
  // the page, and 4.5:1 when it is used as link text.
  const accentSurface = ensureContrast(accent, bg, 3);
  if (accentSurface !== accent) notes.push('accent adjusted to hold 3:1 against the background');
  const accentText = readableOn(accentSurface);
  const accentQuiet = ensureContrast(accentSurface, bg, 4.5);

  const status = (seed) => ensureContrast(seed, bg, 3);
  const success = status(dark ? '#34d399' : '#15803d');
  const warning = status(dark ? '#fbbf24' : '#b45309');
  const danger = status(dark ? '#f87171' : '#dc2626');

  return {
    palette: {
      bg,
      surface,
      surfaceAlt,
      border,
      borderStrong: dark ? mix(bg, lightPole, 0.28) : mix(bg, primary, 0.28),
      text,
      muted,
      accent: accentSurface,
      accentText,
      accentQuiet,
      accentSoft: dark ? mix(bg, accentSurface, 0.22) : mix(bg, accentSurface, 0.13),
      success,
      warning,
      danger,
      brand: primary
    },
    notes
  };
}

/** Shadows are tinted with the primary, not black — untinted shadows read as
 *  dirt on a coloured surface. */
function buildShadows(primary, style, cardShadow) {
  const s = style.shadowStrength;
  const tint = style.mode === 'dark' ? '#000000' : primary;
  const recipes = {
    none: 'none',
    soft: `0 1px 2px ${alpha(tint, s * 0.7)}, 0 8px 24px ${alpha(tint, s)}`,
    lifted: `0 2px 4px ${alpha(tint, s * 0.8)}, 0 18px 40px ${alpha(tint, s * 1.5)}`,
    hard: `0 3px 0 ${alpha(tint, Math.min(0.9, s * 4))}`,
    glow: `0 0 0 1px ${alpha(tint, s * 0.6)}, 0 12px 40px ${alpha(tint, s * 1.8)}`
  };
  return { scale: recipes, card: recipes[cardShadow] ?? recipes.soft };
}

const px = (n) => `${Math.max(0, Math.round(n))}px`;

/* --------------------------------------------------------------- theme */

function compileTheme(row) {
  const id = `${slug(row.Industry)}-${row.Theme_Number}`;
  const style = look(DESIGN_STYLE, row.Design_Style, 'design style', row.Row_ID);
  const primary = look(PRIMARY, row.Primary_Color, 'primary colour', row.Row_ID);
  const secondary = look(SECONDARY, row.Secondary_Color, 'secondary colour', row.Row_ID);
  const accent = look(ACCENT, row.Accent_Color, 'accent colour', row.Row_ID);
  const type = look(TYPOGRAPHY, row.Typography, 'typeface', row.Row_ID);
  const layout = look(LAYOUT, row.Layout, 'layout', row.Row_ID);
  const shell = look(NAVIGATION, row.Navigation, 'navigation', row.Row_ID);
  const hero = look(HERO, row.Hero_Style, 'hero style', row.Row_ID);
  const card = look(CARD, row.Card_Style, 'card style', row.Row_ID);
  const cta = look(CTA, row.CTA_Style, 'CTA style', row.Row_ID);

  const { palette, notes } = buildPalette({ primary, secondary, accent, style });
  const shadows = buildShadows(primary, style, card.shadow);

  const cardRadius = Math.max(0, style.radius + card.radiusBias);
  const ctaRadius = cta.radius === 'pill' ? '999px' : px(style.radius + cta.radius);

  const cardFill = {
    surface: palette.surface,
    surfaceAlt: palette.surfaceAlt,
    bg: palette.bg,
    glass: alpha(style.mode === 'dark' ? '#ffffff' : palette.brand, style.mode === 'dark' ? 0.06 : 0.04)
  }[card.fill];

  const cardBorder = {
    hairline: `1px solid ${palette.border}`,
    solid: `1px solid ${palette.borderStrong}`,
    heavy: `2px solid ${palette.borderStrong}`,
    accent: `1px solid ${palette.accentSoft}`,
    translucent: `1px solid ${alpha(style.mode === 'dark' ? '#ffffff' : palette.brand, 0.12)}`
  }[card.border];

  const ctaBackground = {
    accent: palette.accent,
    outline: 'transparent',
    gradient: `linear-gradient(135deg, ${palette.accent}, ${mix(palette.accent, palette.brand, 0.55)})`
  }[cta.fill];

  // The device the theme is designed for. The layout is the stronger signal:
  // a "Mobile-first" layout means mobile even under a desktop-ish style.
  const device = layout.device === 'mobile' || style.density === 'mobile' ? 'mobile' : 'desktop';

  return {
    id,
    rowId: Number(row.Row_ID),
    label: row.Theme_Name,
    industry: row.Industry,
    industrySlug: slug(row.Industry),
    themeNumber: Number(row.Theme_Number),
    mode: style.mode,
    use: row.Prototype_Use,

    // The words the CSV used, kept verbatim. The UI shows these as the theme's
    // provenance, and they are what a user searches the gallery by.
    source: {
      designStyle: row.Design_Style,
      primaryColor: row.Primary_Color,
      secondaryColor: row.Secondary_Color,
      accentColor: row.Accent_Color,
      typography: row.Typography,
      layout: row.Layout,
      navigation: row.Navigation,
      hero: row.Hero_Style,
      card: row.Card_Style,
      cta: row.CTA_Style,
      components: row.Recommended_Components.split(',').map((c) => c.trim()).filter(Boolean)
    },

    // Behavioural traits. These are not colours — they change what the renderer
    // emits, which is why a theme swap can restructure a screen and not just
    // repaint it.
    traits: {
      density: style.density,
      shell,
      layout: slug(row.Layout),
      columns: layout.columns,
      contentMax: layout.contentMax,
      rhythm: layout.rhythm,
      device,
      hero: hero.key,
      heroMedia: hero.media,
      heroEmphasis: hero.emphasis,
      card: card.key,
      cta: cta.key,
      stickyCta: cta.sticky,
      styleNote: style.description
    },

    color: palette,
    type: {
      display: type.display,
      body: type.body,
      mono: MONO,
      scale: style.scale,
      displayWeight: type.displayWeight,
      tracking: type.tracking,
      google: type.google
    },
    shape: {
      radius: px(style.radius),
      radiusLarge: px(style.radiusLarge),
      radiusCard: px(cardRadius),
      radiusCta: ctaRadius,
      border: px(style.borderWidth),
      shadow: shadows.card,
      shadowSoft: shadows.scale.soft,
      shadowLifted: shadows.scale.lifted,
      cardFill,
      cardBorder,
      cardBlur: card.key === 'glass' ? '14px' : '0px',
      ctaBackground,
      ctaColor: cta.fill === 'outline' ? palette.accentQuiet : palette.accentText,
      ctaBorder: cta.fill === 'outline' ? `2px solid ${palette.accent}` : '1px solid transparent',
      ctaWeight: String(cta.weight),
      ctaShadow: shadows.scale[cta.shadow] ?? 'none'
    },
    space: {
      unit: '8px',
      gutter: px(style.gutter),
      section: px(style.sectionSpace),
      contentMax: px(layout.contentMax)
    },

    // What the compiler had to change, and by how much. Surfaced in the app's
    // Proof tab, because a claim of accessibility with no number behind it is
    // just a claim.
    contrast: {
      textOnBg: Number(contrast(palette.text, palette.bg).toFixed(2)),
      mutedOnBg: Number(contrast(palette.muted, palette.bg).toFixed(2)),
      accentOnBg: Number(contrast(palette.accent, palette.bg).toFixed(2)),
      accentTextOnAccent: Number(contrast(palette.accentText, palette.accent).toFixed(2)),
      textOnSurface: Number(contrast(palette.text, palette.surface).toFixed(2)),
      adjustments: notes
    }
  };
}

/* ----------------------------------------------------------------- main */

function main() {
  const rows = parseCsv(readFileSync(CSV_PATH, 'utf8'));
  if (!rows.length) throw new Error(`No rows parsed from ${CSV_PATH}`);

  const themes = {};
  const byIndustry = new Map();

  for (const row of rows) {
    const theme = compileTheme(row);
    if (themes[theme.id]) throw new Error(`Duplicate theme id "${theme.id}" (row ${row.Row_ID}).`);
    themes[theme.id] = theme;
    if (!byIndustry.has(theme.industry)) byIndustry.set(theme.industry, []);
    byIndustry.get(theme.industry).push(theme.id);
  }

  // Every CSV industry must land in exactly one engine bucket, or the alignment
  // has drifted from the data and some themes are unreachable.
  const assigned = new Map();
  for (const [engineKey, csvIndustries] of Object.entries(INDUSTRY_ALIGNMENT)) {
    for (const name of csvIndustries) {
      if (!byIndustry.has(name)) throw new Error(`Alignment names "${name}", which is not in the CSV.`);
      if (assigned.has(name) && !BORROWED.has(engineKey)) {
        throw new Error(`"${name}" is claimed by both ${assigned.get(name)} and ${engineKey}.`);
      }
      if (!assigned.has(name)) assigned.set(name, engineKey);
    }
  }
  const orphans = [...byIndustry.keys()].filter((name) => !assigned.has(name));
  if (orphans.length) throw new Error(`CSV industries with no engine bucket: ${orphans.join(', ')}`);

  const industries = {};
  for (const [engineKey, csvIndustries] of Object.entries(INDUSTRY_ALIGNMENT)) {
    industries[engineKey] = {
      csvIndustries,
      borrowed: BORROWED.has(engineKey),
      themes: csvIndustries.flatMap((name) => byIndustry.get(name))
    };
  }

  // Per-CSV-industry search terms, so the selector can narrow an engine bucket
  // (fintech: 12 industries, 120 themes) to the one industry the idea is about.
  // Terms are the industry's own name words plus the curated synonyms; anything
  // too generic to discriminate ("services", "tech") is dropped, because a term
  // that matches every idea ranks nothing.
  const GENERIC = new Set(['and', 'the', 'of', 'services', 'service', 'tech', 'technology', 'management', 'b2b', 'saas']);
  const csvIndustryIndex = {};
  for (const [name, themeIds] of byIndustry) {
    const fromName = name
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length >= 3 && !GENERIC.has(word));
    const terms = [...new Set([...fromName, ...(INDUSTRY_KEYWORDS[name] || [])])].sort();
    csvIndustryIndex[name] = {
      slug: slug(name),
      engine: assigned.get(name),
      terms: terms.map((term) => [term, termWeight(term)]),
      themes: themeIds
    };
  }
  const bare = Object.entries(csvIndustryIndex).filter(([, v]) => v.terms.length === 0);
  if (bare.length) throw new Error(`No search terms for: ${bare.map(([k]) => k).join(', ')}`);

  const list = Object.values(themes);
  const failures = list.filter((t) => t.contrast.textOnBg < 7 || t.contrast.accentTextOnAccent < 4.5);
  if (failures.length) {
    throw new Error(`${failures.length} themes fail the contrast floor, e.g. ${failures[0].id}.`);
  }

  const pack = {
    schema: 'valwithproof.industry-theme-pack/1',
    generatedFrom: 'data/industry-ui-themes.csv',
    counts: {
      themes: list.length,
      csvIndustries: byIndustry.size,
      engineIndustries: Object.keys(industries).length
    },
    // Every distinct value per column, for the gallery's filter chips.
    facets: {
      industries: [...byIndustry.keys()],
      designStyles: [...new Set(list.map((t) => t.source.designStyle))],
      typography: [...new Set(list.map((t) => t.source.typography))],
      layouts: [...new Set(list.map((t) => t.source.layout))],
      modes: [...new Set(list.map((t) => t.mode))]
    },
    csvIndustries: csvIndustryIndex,
    industries,
    themes
  };

  mkdirSync(dirname(OUT_PATH), { recursive: true });
  writeFileSync(OUT_PATH, `${JSON.stringify(pack, null, 0)}\n`);

  const dark = list.filter((t) => t.mode === 'dark').length;
  const adjusted = list.filter((t) => t.contrast.adjustments.length).length;
  const worst = list.reduce((a, b) => (a.contrast.mutedOnBg <= b.contrast.mutedOnBg ? a : b));
  console.log(`theme pack -> ${OUT_PATH}`);
  console.log(`  ${list.length} themes, ${byIndustry.size} CSV industries -> ${Object.keys(industries).length} engine industries`);
  console.log(`  ${dark} dark / ${list.length - dark} light, ${adjusted} needed a contrast adjustment`);
  console.log(`  weakest muted-on-background: ${worst.contrast.mutedOnBg}:1 (${worst.id})`);
}

main();

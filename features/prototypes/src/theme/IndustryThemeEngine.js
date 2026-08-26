import pack from './industry-themes.json' with { type: 'json' };
import { alpha } from './color.js';

/**
 * Picks one of 1,000 industry themes for a prototype, and explains why.
 *
 * The pack is organised the way the CSV is: 100 industries x 10 themes. The
 * engine, though, classifies into 20 industries, and `fintech` alone covers
 * twelve of the CSV's — Banking, Lending, Crypto, Accounting — whose 120 themes
 * look nothing alike. Scoring all 120 against an idea would let a styling
 * signal ("bold") outvote a subject signal ("mortgage"), which is backwards.
 *
 * So selection is two stages, coarse before fine:
 *
 *   1. Subject. Which CSV industry inside the engine's bucket is this idea
 *      actually about? Decided on term evidence from the idea text alone.
 *   2. Style. Which of that industry's ten themes fits the product's shape —
 *      its device, density, audience and tone?
 *
 * Both stages are additive scoring over explicit, named rules. Nothing is
 * learned, nothing is random, and every point that moved the result carries a
 * sentence, so the app's Proof tab can show the whole decision rather than
 * asserting that the theme is a good fit.
 *
 * Ties break on the lowest theme number, so identical evidence always produces
 * an identical build.
 */

/* ----------------------------------------------------------------- rules */

/**
 * Words a founder uses that name a look directly. A direct request outranks
 * every inferred signal below — if someone writes "dark mode", the argument is
 * over.
 */
const STYLE_WORDS = {
  Dark: ['dark mode', 'dark theme', 'dark ui', 'night mode'],
  Minimal: ['minimal', 'minimalist', 'clean and simple', 'no clutter', 'stripped back'],
  Editorial: ['editorial', 'magazine', 'long-form', 'longform', 'storytelling', 'publication'],
  Professional: ['professional', 'enterprise-grade', 'corporate', 'formal', 'institutional'],
  Futuristic: ['futuristic', 'sci-fi', 'cutting edge', 'next-gen', 'neon'],
  Spacious: ['spacious', 'calm', 'airy', 'relaxed', 'uncluttered', 'zen'],
  Bold: ['bold', 'punchy', 'high impact', 'loud', 'energetic', 'vibrant'],
  Friendly: ['friendly', 'playful', 'warm', 'approachable', 'welcoming', 'fun'],
  'Data-dense': ['data-dense', 'data dense', 'dense', 'information dense', 'lots of data', 'spreadsheet'],
  'Mobile-first': ['mobile-first', 'mobile first', 'thumb', 'on the go']
};

/** Style words that name a premium register rather than a layout. */
const PREMIUM_WORDS = ['premium', 'luxury', 'luxe', 'high-end', 'boutique', 'exclusive', 'concierge'];

/**
 * Feature ids and categories that mean "this product is mostly a table".
 * A data-dense theme is right for these and wrong for a landing page, and the
 * distinction is structural, not decorative.
 */
const DENSE_CATEGORIES = ['insight', 'operations', 'finance', 'logistics'];
const DENSE_FEATURES = [
  'analytics-dashboard', 'reporting', 'admin-dashboard', 'data-export', 'audit-log',
  'inventory-management', 'order-management', 'route-planning', 'fleet-tracking',
  'expense-tracking', 'invoicing', 'accounting-export', 'compliance-tracking'
];

/** Industries where looking trustworthy is a product requirement. */
const TRUST_INDUSTRIES = ['healthcare', 'fintech', 'legal', 'realestate'];

/** Layouts that suit an operator staring at a screen all day. */
const OPERATIONAL_LAYOUTS = ['dashboard', 'analytics', 'table-led', 'command-center'];

/** Layouts that suit a visitor deciding whether to sign up. */
const ACQUISITION_LAYOUTS = ['conversion-led', 'card-grid', 'editorial', 'spacious'];

/* ---------------------------------------------------------------- helpers */

/** Word-boundary containment, so "ai" never matches "email". */
function hasTerm(haystack, term) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${escaped}(s|es)?([^a-z0-9]|$)`, 'i').test(haystack);
}

export class IndustryThemeEngine {
  constructor(source = pack) {
    this.pack = source;
    this.themes = source.themes;
  }

  /* -------------------------------------------------------------- lookup */

  get counts() {
    return this.pack.counts;
  }

  get facets() {
    return this.pack.facets;
  }

  has(id) {
    return Boolean(this.themes[id]);
  }

  get(id) {
    return this.themes[id] || null;
  }

  /** Every theme in an engine industry's bucket, in CSV order. */
  forIndustry(engineKey) {
    const bucket = this.pack.industries[engineKey];
    return (bucket ? bucket.themes : []).map((id) => this.themes[id]);
  }

  /** The ten themes of one CSV industry — what the gallery shows by default. */
  forCsvIndustry(name) {
    const entry = this.pack.csvIndustries[name];
    return (entry ? entry.themes : []).map((id) => this.themes[id]);
  }

  /**
   * A gallery record: enough to draw a swatch, run every filter, and sort by
   * accessibility — and nothing else.
   *
   * Deliberately lean. All 1,000 go to the browser in one response so filtering
   * is instant instead of a request per keystroke, which only stays a good
   * trade while the payload is small. Full tokens arrive per theme, on demand.
   */
  summarise(theme) {
    return {
      id: theme.id,
      label: theme.label,
      industry: theme.industry,
      mode: theme.mode,
      n: theme.themeNumber,
      style: theme.source.designStyle,
      font: theme.source.typography,
      layout: theme.source.layout,
      swatch: [theme.color.bg, theme.color.surfaceAlt, theme.color.accent, theme.color.text],
      aa: theme.contrast.mutedOnBg
    };
  }

  /* ------------------------------------------------------- stage 1: subject */

  /** Score a list of CSV industries against the idea text. */
  #scoreIndustries(names, text, tieBreak) {
    const scored = names.map((name) => {
      const entry = this.pack.csvIndustries[name];
      const hits = entry.terms.filter(([term]) => hasTerm(text, term));
      const score = hits.reduce((sum, [, weight]) => sum + weight, 0);
      return { name, score: Number(score.toFixed(3)), hits: hits.map(([term]) => term) };
    });
    scored.sort((a, b) => b.score - a.score || tieBreak(a.name) - tieBreak(b.name));
    return scored;
  }

  /**
   * Which CSV industry is this idea about?
   *
   * Term evidence only, weighted by how rare each term is in the training
   * corpus (see `termWeight` in the pack compiler). Rarity beats length as a
   * measure of specificity: "crypto" outranks "portfolio" because founders
   * writing "crypto" have told you far more about their product.
   *
   * The search normally stays inside the engine's industry bucket, because the
   * classifier's call is the more reliable signal. But the classifier is a
   * 20-class model over startup descriptions and it does get beaten — it reads
   * "premium magazine with subscriptions" as e-commerce, and no theme inside
   * that bucket will look like a magazine. So when the classifier was unsure
   * *and* some industry outside the bucket matches far more strongly, the
   * out-of-bucket industry wins and the override is recorded as such.
   *
   * Both conditions are required. A confident classification is never
   * overturned by keyword matching, which would trade one kind of error for a
   * noisier one.
   */
  #chooseCsvIndustry(engineKey, corpus, industry) {
    const bucket = this.pack.industries[engineKey];
    const text = String(corpus || '').toLowerCase();
    const order = (list) => (name) => list.indexOf(name);

    const inBucket = this.#scoreIndustries(bucket.csvIndustries, text, order(bucket.csvIndustries));
    const best = inBucket[0];

    const confident = (industry?.confidence ?? 0) >= 0.6 || industry?.source === 'declared';
    if (!confident) {
      const all = Object.keys(this.pack.csvIndustries);
      const global = this.#scoreIndustries(all, text, order(all));
      const challenger = global.find((candidate) => !bucket.csvIndustries.includes(candidate.name));

      // The margin is deliberately steep. A near-tie means the two industries
      // are both plausible, and in a near-tie the classifier should win.
      if (challenger && challenger.score >= best.score * 1.5 + 2) {
        return {
          name: challenger.name,
          decidedBy: 'idea-terms-outside-bucket',
          matched: challenger.hits,
          ranking: global.filter((s) => s.score > 0).slice(0, 4),
          overrode: { engineIndustry: engineKey, wouldHaveBeen: best.name, confidence: industry?.confidence ?? null }
        };
      }
    }

    return {
      name: best.score > 0 ? best.name : bucket.csvIndustries[0],
      decidedBy: best.score > 0 ? 'idea-terms' : 'bucket-default',
      matched: best.score > 0 ? best.hits : [],
      ranking: inBucket.filter((s) => s.score > 0).slice(0, 4),
      overrode: null
    };
  }

  /* --------------------------------------------------------- stage 2: style */

  /**
   * Score one theme against the product's shape. Returns points and the
   * sentences that earned them.
   *
   * Weights are ordered by how much authority the signal has. A founder naming
   * a style (10) beats the platform they named (6) beats what the feature set
   * implies (4) beats a nudge from the audience (2). That ordering is the whole
   * design: inference should shade a decision, never overturn a statement.
   */
  #scoreTheme(theme, signals) {
    const reasons = [];
    let score = 0;
    const add = (points, why) => { score += points; reasons.push({ points, why }); };

    const { traits, source } = theme;

    // -- stated style ------------------------------------------------------
    for (const [styleName, words] of Object.entries(STYLE_WORDS)) {
      const hit = words.find((word) => signals.corpus.includes(word));
      if (!hit) continue;
      if (source.designStyle === styleName) add(10, `the idea asks for "${hit}"`);
      else if (styleName === 'Dark' && theme.mode === 'dark') add(6, `the idea asks for "${hit}"`);
    }
    if (PREMIUM_WORDS.some((word) => signals.corpus.includes(word))) {
      if (source.card === 'Premium Cards' || source.designStyle === 'Editorial') {
        add(8, 'the idea positions the product as premium');
      }
    }

    // -- device ------------------------------------------------------------
    // Structural, not cosmetic: a sidebar shell on a 390px viewport is broken,
    // so this is a large penalty rather than a small preference.
    if (signals.device === 'mobile') {
      if (traits.device === 'mobile') add(6, 'mobile is the primary platform');
      else if (traits.shell === 'sidebar') add(-4, 'a sidebar shell does not fit a mobile viewport');
    } else if (traits.device === 'mobile') {
      add(-3, 'a mobile-first theme wastes a desktop viewport');
    }

    // -- density -----------------------------------------------------------
    if (signals.dense) {
      if (traits.density === 'compact') add(5, `${signals.denseCount} data-heavy features need a compact layout`);
      if (OPERATIONAL_LAYOUTS.includes(traits.layout)) add(3, `a ${source.layout} layout suits data-heavy screens`);
      if (traits.hero === 'metric') add(2, 'a metric hero leads with the numbers this product produces');
    } else if (traits.density === 'compact' && signals.audience === 'consumer') {
      add(-2, 'a compact layout reads as cramped for a consumer product');
    }

    // -- audience ----------------------------------------------------------
    if (signals.audience === 'operator') {
      if (OPERATIONAL_LAYOUTS.includes(traits.layout)) add(4, 'the primary users are operators working inside the product');
      if (traits.shell === 'sidebar') add(2, 'sidebar navigation suits repeat, task-based use');
    } else if (signals.audience === 'consumer') {
      if (ACQUISITION_LAYOUTS.includes(traits.layout)) add(4, 'the primary users arrive as visitors who must be convinced');
      if (traits.cta === 'sticky' || traits.stickyCta) add(1, 'a persistent call to action suits a consumer funnel');
    }

    // -- trust -------------------------------------------------------------
    if (signals.trustCritical) {
      if (source.designStyle === 'Professional') add(5, `${signals.industryLabel} products are judged on looking trustworthy`);
      if (traits.hero === 'trust') add(3, 'a trust hero puts credentials above the fold');
      if (source.designStyle === 'Bold') add(-2, 'a loud visual register undercuts a trust-sensitive product');
    }

    // -- business model ----------------------------------------------------
    if (signals.businessModel === 'subscription' && source.designStyle === 'Professional') {
      add(2, 'a subscription product has to look durable');
    }
    if (['marketplace', 'commission', 'transaction'].includes(signals.businessModel)) {
      if (traits.layout === 'card-grid') add(3, 'a marketplace is browsed as a grid of listings');
      if (traits.layout === 'conversion-led') add(2, 'the revenue model depends on completed transactions');
    }
    if (signals.businessModel === 'advertising' && traits.layout === 'community') {
      add(2, 'ad-funded products need session depth, which community layouts encourage');
    }

    // -- content shape -----------------------------------------------------
    if (signals.contentHeavy && source.designStyle === 'Editorial') {
      add(3, 'the product is mostly long-form content');
    }
    if (signals.social && traits.layout === 'community') {
      add(3, 'the product is built around people posting to each other');
    }
    if (signals.aiNative && (source.designStyle === 'Futuristic' || theme.mode === 'dark')) {
      add(2, 'AI-native products conventionally read as technical');
    }

    // -- accessibility -----------------------------------------------------
    // A theme that only just clears the contrast floor is not disqualified, but
    // it should lose to an equally suitable theme with more headroom.
    if (theme.contrast.mutedOnBg >= 6) add(1, 'secondary text has contrast headroom above the AA floor');

    return { score: Number(score.toFixed(2)), reasons };
  }

  /**
   * Turn a normalised context into the flat signal set the scorer reads.
   * Extracting this makes the rules above readable and keeps the derivation of
   * each signal in one place.
   */
  #signals(context, blueprint) {
    const corpus = [context.idea, context.problem, ...(context.featureIds || [])]
      .join(' ')
      .toLowerCase();

    const featureIds = context.featureIds || [];
    const categories = context.featureCategories || [];
    const denseCount =
      featureIds.filter((id) => DENSE_FEATURES.includes(id)).length +
      categories.filter((c) => DENSE_CATEGORIES.includes(c)).length;

    const roles = context.roles || [];
    const audience = roles.includes('internal') || roles.includes('organisation')
      ? 'operator'
      : roles.includes('provider') ? 'mixed' : 'consumer';

    return {
      corpus,
      device: context.options?.device || 'desktop',
      dense: denseCount >= 2,
      denseCount,
      audience,
      trustCritical: TRUST_INDUSTRIES.includes(context.industry?.key),
      industryLabel: context.industry?.label || 'These',
      businessModel: context.businessModel?.key || '',
      contentHeavy: categories.includes('content') || categories.includes('learning'),
      social: categories.includes('social'),
      aiNative: categories.includes('intelligence') || (blueprint?.tags || []).includes('ai-native')
    };
  }

  /* ------------------------------------------------------------- selection */

  /**
   * @param {object} context   normalised context from the Normalizer
   * @param {object} [blueprint] rule-engine output, for its tags
   * @returns {{theme: object, csvIndustry: object, reasons: Array, ranking: Array}}
   */
  select(context, blueprint = null) {
    const engineKey = context.industry?.key && this.pack.industries[context.industry.key]
      ? context.industry.key
      : 'saas'; // the most neutral bucket, used when the classifier abstained

    // The idea text, and a declared industry if there is one. An *inferred*
    // `industry.raw` is deliberately excluded: it is the lexicon term that won
    // the classification, so feeding it back in would count the same word
    // twice and drag the subject toward whichever industry happens to share it
    // — "solar panel monitoring" classifies as sustainability, whose matched
    // term then outvotes the word "solar" the founder actually wrote.
    const declared = context.industry?.source === 'declared' ? context.industry.raw : '';
    const subject = this.#chooseCsvIndustry(
      engineKey,
      [context.idea, context.problem, declared].join(' '),
      context.industry
    );
    const candidates = this.forCsvIndustry(subject.name);
    const signals = this.#signals(context, blueprint);

    const scored = candidates
      .map((theme) => ({ theme, ...this.#scoreTheme(theme, signals) }))
      .sort((a, b) => b.score - a.score || a.theme.themeNumber - b.theme.themeNumber);

    const winner = scored[0];
    return {
      theme: winner.theme,
      csvIndustry: {
        name: subject.name,
        engineIndustry: engineKey,
        decidedBy: subject.decidedBy,
        matchedTerms: subject.matched,
        ranking: subject.ranking,
        overrode: subject.overrode,
        borrowed: Boolean(this.pack.industries[engineKey]?.borrowed)
      },
      reasons: winner.reasons.filter((r) => r.points > 0),
      penalties: winner.reasons.filter((r) => r.points < 0),
      ranking: scored.slice(0, 5).map((s) => ({
        id: s.theme.id,
        label: s.theme.label,
        style: s.theme.source.designStyle,
        score: s.score
      }))
    };
  }

  /* -------------------------------------------------------------- resolve */

  /**
   * Expand a pack theme into the shape the renderers consume — the same shape
   * `ThemeEngine.resolve` returns, so nothing downstream has to know which
   * engine produced the theme.
   */
  resolve(id, { device } = {}) {
    const theme = this.themes[id];
    if (!theme) return null;
    const preferred = device || theme.traits.device;

    return {
      id: theme.id,
      label: theme.label,
      mode: theme.mode,
      source: 'industry-pack',
      industry: theme.industry,
      traits: theme.traits,
      provenance: theme.source,
      contrast: theme.contrast,
      fonts: this.fontUrl(theme),
      tokens: { color: theme.color, type: theme.type, shape: theme.shape, space: theme.space },
      devices: {
        desktop: { width: 1280, contentMax: theme.traits.contentMax, columns: 12, navStyle: theme.traits.shell, typeScale: 1 },
        tablet: { width: 834, contentMax: 780, columns: 8, navStyle: theme.traits.shell === 'sidebar' ? 'sidebar' : 'top', typeScale: 0.98 },
        mobile: { width: 390, contentMax: 358, columns: 4, navStyle: 'bottom-tabs', typeScale: 0.94 }
      },
      device: preferred,
      cssVariables: this.toCssVariables(theme)
    };
  }

  /** One Google Fonts URL for the theme's families, or null for system stacks. */
  fontUrl(theme) {
    const families = theme.type.google || [];
    if (!families.length) return null;
    return `https://fonts.googleapis.com/css2?${families.map((f) => `family=${f}`).join('&')}&display=swap`;
  }

  /**
   * Flatten a theme to CSS custom properties.
   *
   * Traits become variables too, not just colours — `--pg-trait-columns` and
   * `--pg-card-blur` are what let a theme swap restructure a screen from the
   * stylesheet alone, with no re-render and no round trip to the server.
   */
  toCssVariables(theme) {
    const vars = {};
    const kebab = (v) => v.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

    for (const [group, values] of Object.entries({ color: theme.color, shape: theme.shape, space: theme.space })) {
      for (const [key, value] of Object.entries(values)) vars[`--pg-${group}-${kebab(key)}`] = String(value);
    }

    vars['--pg-font-display'] = theme.type.display;
    vars['--pg-font-body'] = theme.type.body;
    vars['--pg-font-mono'] = theme.type.mono;
    vars['--pg-type-scale'] = String(theme.type.scale);
    vars['--pg-type-display-weight'] = String(theme.type.displayWeight);
    vars['--pg-type-tracking'] = theme.type.tracking;

    vars['--pg-trait-columns'] = String(theme.traits.columns);
    vars['--pg-trait-content-max'] = `${theme.traits.contentMax}px`;

    // Two derived values the stylesheet cannot compute itself: a translucent
    // overlay for glass surfaces and a focus ring that is legible on any bg.
    vars['--pg-color-overlay'] = alpha(theme.mode === 'dark' ? '#000000' : theme.color.brand, 0.55);
    vars['--pg-color-focus'] = theme.color.accentQuiet;

    return vars;
  }

  /** Ready-to-inject stylesheet block, used by the HTML export renderer. */
  toCssBlock(resolved, selector = ':root') {
    const body = Object.entries(resolved.cssVariables || {})
      .map(([key, value]) => `  ${key}: ${value};`)
      .join('\n');
    return `${selector} {\n${body}\n}`;
  }
}

export const industryThemeEngine = new IndustryThemeEngine();
export const THEME_PACK_INFO = {
  schema: pack.schema,
  counts: pack.counts,
  facets: pack.facets
};

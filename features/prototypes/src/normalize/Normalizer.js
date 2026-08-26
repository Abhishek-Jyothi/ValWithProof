import lexicon from './lexicon.json' with { type: 'json' };
import { predictIndustry, MODEL_THRESHOLD, UNCOVERED_INDUSTRIES } from './IndustryModel.js';
import { FeatureRegistry } from '../features/FeatureRegistry.js';
import { hash, slug, titleCase, plural, uniq, unionBy } from '../core/utils.js';

/**
 * Stage 1 of the pipeline.
 *
 * Input  : whatever the existing ValWithProof NLP layer produced (loose, messy).
 * Output : a frozen, canonical `context` object that every later stage reads.
 *
 * The normaliser never invents facts. If a signal is missing it is left empty
 * and downstream defaults (template + rules) fill the gap explicitly, so the
 * decision remains traceable.
 */

const ROLE_ORDER = ['consumer', 'provider', 'organisation', 'internal'];

/**
 * The English inflections that actually turn up in a one-line product pitch.
 *
 * The suffix group was `(s|es)?`, which covers "farmer" -> "farmers" and
 * nothing else. Founders do not write in dictionary head-words: they write
 * "veterinarians", "physiotherapy", "reserving", "scheduled". Every one of
 * those missed its lexicon term, and a missed vertical term meant the
 * classifier fell through to whichever generic word did match — which is how
 * "pet owners can book veterinarians" came out as an e-commerce store.
 *
 * Deliberately not a real stemmer. A stemmer that collapses "booking" and
 * "booked" also collapses "medical" and "medic", and a false match here
 * silently mis-classifies an entire prototype. Suffixes only, applied to the
 * term rather than to the text, so nothing is stemmed that was not asked for
 * and every match stays explainable.
 */
const SUFFIXES = '(?:s|es|ing|ed|er|ers|or|ors|ian|ians|ist|ists|al|ary|ies)?';

/**
 * Every place a term occurs, as spans.
 *
 * `containsTerm` answers yes/no, which is all a single lookup needs and not
 * enough to tell two overlapping claims apart. "Machine learning tool that
 * summarises recordings" contains "learning", so it matched the education
 * lexicon — and education won, because nothing knew that the word was already
 * spoken for by the longer, more specific "machine learning". The same failure
 * turns "food delivery" into logistics and "e-prescription" into ecommerce.
 *
 * Spans make that decidable: a match wholly inside a longer match from a
 * different key is not independent evidence, it is the same words counted
 * twice, and the longer phrase is the one the founder meant.
 */
function findSpans(haystack, term) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const stem = /[^aeiou]e$/.test(term) ? `${escaped}?` : escaped;
  const re = new RegExp(`(^|\\W)(${stem}${SUFFIXES})(\\W|$)`, 'g');
  const out = [];
  let m;
  while ((m = re.exec(haystack)) !== null) {
    const start = m.index + m[1].length;
    out.push([start, start + m[2].length]);
    /* Step back one so adjacent matches sharing a separator are not skipped. */
    re.lastIndex = Math.max(re.lastIndex - 1, start + 1);
  }
  return out;
}

/**
 * Word-boundary containment, so "ai" never matches "email" or "available".
 *
 * Shares SUFFIXES and the same `e`-dropping rule as findSpans above, so the
 * two can never disagree about whether a term is present.
 */
function containsTerm(haystack, term) {
  return findSpans(haystack, term).length > 0;
}

function matchLexicon(group, value) {
  if (!value) return null;
  const needle = String(value).toLowerCase().trim();
  let best = null;
  for (const [key, terms] of Object.entries(group)) {
    for (const term of terms) {
      if (needle === term) return { key, term, score: 1 };
      if (!containsTerm(needle, term) && !containsTerm(term, needle)) continue;
      // A whole-word hit inside a short phrase ("ai tool" -> "ai") is a real
      // declaration, not a coincidence, so it clears the confidence threshold.
      const ratio = term.length / Math.max(needle.length, term.length);
      const score = Number(Math.max(ratio, 0.6).toFixed(3));
      if (!best || score > best.score || (score === best.score && term.length > best.term.length)) {
        best = { key, term, score };
      }
    }
  }
  return best;
}

/**
 * Every matching term per key, not just the longest.
 *
 * `scanText` below keeps the longest hit and throws the rest away, which is
 * right for a vertical: "telemedicine" is one strong claim and counting it
 * twice proves nothing. It is wrong for a mechanic. "Book a slot, reschedule,
 * check availability" names booking four times and is a far stronger statement
 * than a single stray "schedule" — and under the longest-wins rule the two
 * scored identically, because only the longest word was ever looked at.
 */
function scanTextCounted(group, text) {
  const haystack = String(text || '').toLowerCase();
  if (!haystack) return [];

  /* Pass one: where every term of every key occurs. */
  const found = [];
  for (const [key, terms] of Object.entries(group)) {
    for (const term of terms) {
      for (const [a, b] of findSpans(haystack, term)) found.push({ key, term, a, b });
    }
  }
  if (!found.length) return [];

  /* Pass two: drop any match another key already covers with a longer phrase.
     Same key is left alone — "healthcare" and "health" overlapping is one
     claim either way, and the count damping below already handles it. */
  const kept = found.filter((m) => !found.some((o) =>
    o !== m && o.key !== m.key && o.a <= m.a && o.b >= m.b && (o.b - o.a) > (m.b - m.a)));

  const byKey = new Map();
  for (const m of kept) {
    const row = byKey.get(m.key) ?? [];
    if (!row.includes(m.term)) row.push(m.term);
    byKey.set(m.key, row);
  }

  const hits = [];
  for (const [key, matched] of byKey) {
    const longest = matched.reduce((a, b) => (b.length > a.length ? b : a));
    /* Specificity from the longest phrase, corroboration from the count. The
       count is damped — the fifth synonym in one sentence adds much less than
       the second — so a thesaurus cannot outvote a precise phrase. */
    const specificity = Math.min(1, longest.length / 18);
    const corroboration = Math.min(1, Math.log2(1 + matched.length) / 2.6);
    hits.push({
      key,
      term: longest,
      matched,
      score: Number((0.62 * specificity + 0.38 * corroboration).toFixed(3))
    });
  }
  return hits.sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));
}

/** Longest matching term per key wins, so specific phrases beat generic ones. */
function scanText(group, text) {
  const hits = [];
  const haystack = String(text || '').toLowerCase();
  if (!haystack) return hits;
  for (const [key, terms] of Object.entries(group)) {
    let longest = null;
    for (const term of terms) {
      if (!containsTerm(haystack, term)) continue;
      if (!longest || term.length > longest.length) longest = term;
    }
    if (longest) hits.push({ key, term: longest, score: Number((longest.length / 40).toFixed(3)) });
  }
  return hits;
}

function normalisePersona(raw) {
  const label = titleCase(String(raw).replace(/s$/i, ''));
  const match = matchLexicon(lexicon.personaRoles, raw);
  const role = match ? match.key : 'consumer';
  return {
    id: slug(label) || 'user',
    label,
    labelPlural: plural(label),
    role,
    order: ROLE_ORDER.indexOf(role)
  };
}

export class Normalizer {
  constructor({ featureRegistry = new FeatureRegistry() } = {}) {
    this.features = featureRegistry;
  }

  /**
   * @param {object} signals raw NLP extraction
   * @param {string} signals.idea
   * @param {string} [signals.industry]
   * @param {string} [signals.problem]
   * @param {string[]} [signals.users]
   * @param {string[]|string} [signals.platform]
   * @param {string} [signals.businessModel]
   * @param {string[]} [signals.coreFeatures]
   * @param {object} [options] build-time overrides (theme, device, templateId)
   */
  run(signals = {}, options = {}) {
    const idea = String(signals.idea || signals.description || '').trim();
    const problem = String(signals.problem || '').trim();
    const corpus = [idea, problem, signals.industry, ...(signals.coreFeatures || [])].join(' ');

    /* Archetype first: it is evidence the industry resolver needs. A
       low-confidence classifier guess plus a clear mechanic in the text is a
       better answer than the guess alone — see #industry(). */
    const archetype = this.#archetype(corpus, null);
    const industry = this.#industry(signals.industry, corpus, archetype);
    const personas = this.#personas(signals.users, industry);
    const platform = this.#platform(signals.platform, corpus);
    const businessModel = this.#businessModel(signals.businessModel, corpus);
    const features = this.#features(signals.coreFeatures, corpus, { businessModel, personas, archetype });

    const context = {
      buildId: hash({ idea, industry: industry.key, personas, platform, businessModel, features: features.map((f) => f.id) }),
      idea,
      problem,
      productName: this.#productName(signals, industry),
      productNameProvided: Boolean(signals.productName),
      industry,
      /* What KIND of product this is, as distinct from which market it is
         in. See #archetype() for why the two had to come apart. */
      archetype,
      personas,
      roles: uniq(personas.map((p) => p.role)),
      platform,
      businessModel,
      features,
      featureIds: features.map((f) => f.id),
      featureCategories: uniq(features.map((f) => f.category)),
      options: {
        theme: options.theme || null,
        templateId: options.templateId || null,
        device: options.device || (platform.primary === 'mobile' ? 'mobile' : 'desktop'),
        maxScreens: options.maxScreens ?? 26
      },
      warnings: []
    };

    if (!industry.key) context.warnings.push('industry-unresolved: falling back to template scoring');
    if (!personas.length) context.warnings.push('no-personas: generated a single generic user persona');
    if (!features.length) context.warnings.push('no-features: only template baseline screens will be produced');
    return context;
  }

  /**
   * Founders rarely give a name at validation stage, so we mint a placeholder
   * from the most distinctive word in the idea plus a suffix chosen by hash.
   * Deterministic, and flagged in meta so the UI can offer a rename.
   */
  #productName(signals, industry) {
    if (signals.productName) return String(signals.productName).trim();
    const stop = new Set([
      'platform', 'app', 'application', 'website', 'site', 'tool', 'product', 'startup', 'business', 'online',
      'where', 'that', 'which', 'this', 'with', 'from', 'they', 'them', 'their', 'your', 'want', 'need', 'build',
      'building', 'connect', 'connects', 'helps', 'help', 'people', 'users', 'user', 'system', 'service', 'services',
      'daily', 'local', 'small', 'based', 'using', 'find', 'finds', 'make', 'makes', 'lets', 'allow', 'allows',
      'for', 'and', 'the', 'can', 'are', 'has', 'have', 'its', 'our', 'all', 'any', 'new', 'get', 'use', 'via',
      'per', 'who', 'how', 'why', 'out', 'one', 'two', 'own', 'not', 'but', 'also', 'more', 'most', 'than', 'then'
    ]);
    const words = String(signals.idea || '')
      .toLowerCase()
      .replace(/[^a-z\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !stop.has(w));
    const root = words[0] || industry.key || 'venture';
    const suffixes = ['Hub', 'Loop', 'Desk', 'Base', 'Kit', 'Point'];
    const digest = hash(`${signals.idea || ''}:name`);
    let sum = 0;
    for (let i = 0; i < digest.length; i++) sum += digest.charCodeAt(i);
    return `${titleCase(root)}${suffixes[sum % suffixes.length]}`;
  }

  /**
   * Industry resolution.
   *
   * ── what this used to be, and why it was replaced ──────────────────────
   *
   * A priority ladder: declared, then lexicon-owns-uncovered-class, then the
   * classifier if it cleared 0.7, then any lexicon hit, then the classifier's
   * low-confidence guess. Whichever rung matched first won outright and the
   * other evidence was discarded.
   *
   * That is the wrong shape for these two sources, because neither is reliable
   * enough to be trusted alone. The classifier is 67.5% accurate on its own
   * test set — good for a bag-of-words model over 75k noisy descriptions, and
   * nowhere near good enough to overrule an explicit keyword. But it sat ABOVE
   * "any lexicon hit" on the ladder, so "a recipe app where chefs publish
   * dishes" — which names food three times — was classified as hospitality on
   * a 0.996 score, and nothing about the three food words was consulted.
   * Below the threshold the opposite failure appeared: with no keyword at all,
   * a 0.59 guess was returned as the answer with no hedge on it.
   *
   * So the two are blended rather than ranked. Each industry gets one score:
   *
   *     0.62 · lexicon evidence   +   0.38 · model probability
   *
   * Lexicon evidence carries more weight because it is a thing the founder
   * actually wrote, and it is measured by both specificity (how long and
   * particular the matched phrase is) and corroboration (how many distinct
   * terms for that industry appear). The model contributes its probability for
   * every class rather than only its argmax, so it can still break a tie
   * between two weakly-supported keywords — which is the job it is good at.
   *
   * Two things survive from the old order, both because they are about
   * evidence the model cannot have:
   *
   *   • An explicit declaration still wins outright. If a caller names the
   *     industry, that is not a signal to weigh, it is an instruction.
   *   • Marketplace, booking, ondemand and AI tooling are not verticals at
   *     all — they are the archetypes computed in #archetype(), and the
   *     classifier has no output class for any of them. They are kept out of
   *     this ranking entirely rather than scored at a handicap, and one of
   *     them becomes the answer only when no vertical has real support. A
   *     restaurant reservation app IS a booking product; a physiotherapy
   *     booking app is a healthcare product that books. Ranking the two words
   *     against each other could never tell those apart.
   */
  #industry(raw, corpus, archetype = null) {
    const direct = matchLexicon(lexicon.industries, raw);
    if (direct && direct.score >= 0.4) {
      return {
        key: direct.key, raw: raw || direct.term, label: titleCase(direct.key),
        confidence: direct.score, source: 'declared', decidedBy: 'caller-declared'
      };
    }

    const scanned = scanTextCounted(lexicon.industries, corpus);
    const prediction = predictIndustry(corpus);
    const model = prediction
      ? {
          key: prediction.industry,
          confidence: Number(prediction.confidence.toFixed(4)),
          top: prediction.top.map((t) => ({ key: t.industry, p: Number(t.p.toFixed(4)) }))
        }
      : null;

    /* The classifier's full distribution, not only its argmax — a second place
       at 0.31 is real information and the old code threw it away. */
    const modelP = new Map((prediction?.top ?? []).map((t) => [t.industry, t.p]));

    /* The lexicon is a thing the founder actually wrote; the model is a guess
       from a 67.5%-accurate bag of words. Weighted accordingly. Set to 0.62 at
       first, which still let a 0.99 hospitality score beat three separate food
       words — the blend has to reflect that one side is evidence and the other
       is a prior. */
    const LEX_W = 0.72;
    const MODEL_W = 0.28;

    const candidates = new Map();
    const note = (key, patch) => {
      const row = candidates.get(key) ?? { key, lex: 0, model: 0, terms: [], hits: 0 };
      candidates.set(key, { ...row, ...patch });
    };

    for (const hit of scanned) {
      if (UNCOVERED_INDUSTRIES.includes(hit.key)) continue;   // an archetype, not a vertical
      note(hit.key, { lex: hit.score, terms: hit.matched.slice(0, 4), hits: hit.matched.length, term: hit.term });
    }
    for (const [key, p] of modelP) {
      if (UNCOVERED_INDUSTRIES.includes(key)) continue;
      note(key, { model: p });
    }

    const ranked = [...candidates.values()]
      .map((c) => ({ ...c, score: Number((LEX_W * c.lex + MODEL_W * c.model).toFixed(4)) }))
      .sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));

    const best = ranked[0];

    /* ── when the archetype is the honest answer ──────────────────────────
       No vertical worth the name. "A marketplace connecting freelance
       designers with small businesses" is not a vertical product and never
       will be; neither is "an AI tool that drafts marketing copy". Below this
       line the vertical ranking is a 0.6-accurate classifier's opinion with
       nothing behind it, and the mechanic the founder actually named is the
       better description of what to build.

       The floor is on LEXICON evidence rather than on the blended score,
       because a high blended score built entirely out of model probability is
       exactly the case this is here to catch. */
    const VERTICAL_FLOOR = 0.18;
    const weakVertical = !best || best.lex < VERTICAL_FLOOR;
    if (weakVertical && archetype?.key && archetype.confidence >= 0.3) {
      return {
        key: archetype.key,
        raw: raw || archetype.term,
        label: titleCase(archetype.key),
        confidence: archetype.confidence,
        margin: archetype.margin ?? 0,
        source: 'inferred',
        decidedBy: 'archetype-no-vertical-evidence',
        evidence: { lexicon: 0, model: best?.model ?? 0, terms: [archetype.term], hits: archetype.all?.[0]?.hits ?? 1 },
        alternates: [...(archetype.all ?? []).slice(1).map((a) => a.key), ...(best ? [best.key] : [])].slice(0, 3),
        ranking: ranked.slice(0, 4).map((r) => ({ key: r.key, score: r.score, lex: r.lex, model: r.model })),
        model
      };
    }

    if (!ranked.length) {
      return { key: null, raw: raw || '', label: titleCase(raw || 'General'), confidence: 0, source: 'unknown', model: null };
    }

    const winner = ranked[0];
    const runnerUp = ranked[1];

    /* How the answer was reached, in one word, for the decision trace. Not
       cosmetic: "the keyword decided this" and "the model decided this" fail
       in different ways, and a prototype that came out wrong is diagnosed by
       knowing which. */
    const decidedBy = winner.lex && winner.model ? 'lexicon-and-model-agree'
      : winner.lex ? 'lexicon-evidence'
      : 'model-only';

    return {
      key: winner.key,
      raw: raw || winner.term || winner.key,
      label: titleCase(winner.key),
      confidence: Number(Math.min(1, winner.score).toFixed(4)),
      /* How clear-cut it was. A 0.4 win over nothing and a 0.4 win over a 0.39
         runner-up are not the same claim, and the second is where a founder
         gets a prototype for the wrong product with no warning. */
      margin: Number((winner.score - (runnerUp?.score ?? 0)).toFixed(4)),
      source: winner.lex ? 'inferred' : 'model',
      decidedBy,
      evidence: {
        lexicon: winner.lex,
        model: winner.model,
        terms: winner.terms ?? [],
        hits: winner.hits ?? 0
      },
      alternates: ranked.slice(1, 4).map((r) => r.key),
      ranking: ranked.slice(0, 5).map((r) => ({ key: r.key, score: r.score, lex: r.lex, model: r.model })),
      model
    };
  }

  /**
   * The product archetype — booking, marketplace, storefront, dashboard,
   * on-demand, AI tool, social, content.
   *
   * ── why this had to be separated from the industry ─────────────────────
   *
   * The lexicon held `healthcare` and `booking` in the same list, as if they
   * were alternatives. They are not. "Book a physiotherapy appointment" is a
   * healthcare product that happens to work by booking; "reserve a table at a
   * restaurant" is a booking product that happens to be about food. Forcing
   * one answer meant one of the two facts was always thrown away, and which
   * one survived came down to whichever keyword happened to be longer.
   *
   * Worse, the old resolution order let ANY hit on booking / marketplace /
   * ondemand / aitool win outright, because the classifier has no output class
   * for those. So the single word "appointments" outranked the word
   * "physiotherapy", and a clinic came out as a generic scheduling tool.
   *
   * Now both are computed and both are handed to the template scorer, which
   * knows which templates natively cover which mechanics — the healthcare
   * template already has appointment screens, the food-delivery one does not
   * have reservations. See TemplateRegistry.score().
   *
   * `confidence` is deliberately conservative: one weak keyword should nudge
   * the ranking, not decide it.
   */
  #archetype(corpus, industry) {
    const hits = scanTextCounted(lexicon.archetypes, corpus);
    if (!hits.length) return { key: null, confidence: 0, all: [] };

    /* Two independent mechanics named in one sentence ("a marketplace where
       you book a slot") is a real thing and the ranking wants both, so the
       whole list travels rather than only the winner. */
    const all = hits.map((h) => ({ key: h.key, term: h.term, hits: h.matched.length, score: h.score }));
    const top = all[0];

    /* An archetype the vertical already implies is not new information. When
       the industry resolved to the same key there is nothing to weigh against
       it, and saying so keeps the trace honest. */
    const redundant = industry?.key === top.key;

    return {
      key: top.key,
      term: top.term,
      /* Already 0..1 out of scanTextCounted, which weighs a long specific
         phrase against how many times the mechanic is named. Floored at 0.3 so
         a single bare keyword still counts for something, and never enough on
         its own to outweigh a resolved vertical. */
      confidence: Number(Math.max(0.3, top.score).toFixed(3)),
      /* How far ahead of the runner-up. One clear mechanic and two competing
         ones are different situations, and the template scorer wants to know. */
      margin: Number((top.score - (all[1]?.score ?? 0)).toFixed(3)),
      redundant,
      all: all.slice(0, 4)
    };
  }

  #personas(users, industry) {
    const list = Array.isArray(users) ? users : String(users || '').split(/[,/|]| and /i);
    const cleaned = list.map((u) => String(u).trim()).filter(Boolean);
    let personas = unionBy(cleaned.map(normalisePersona), 'id');
    if (!personas.length) personas = [normalisePersona('User')];
    // Every product gets an operator persona; admin surfaces are baseline, not optional.
    if (!personas.some((p) => p.role === 'internal')) {
      personas.push({ ...normalisePersona('Admin'), synthetic: true });
    }
    personas.sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
    return personas.map((p, index) => ({ ...p, primary: index === 0, industry: industry.key }));
  }

  #platform(raw, corpus) {
    const list = Array.isArray(raw) ? raw : String(raw || '').split(/[,/|]| and /i);
    const keys = new Set();
    for (const entry of list) {
      const m = matchLexicon(lexicon.platforms, entry);
      if (m) keys.add(m.key);
    }
    if (!keys.size) for (const hit of scanText(lexicon.platforms, corpus)) keys.add(hit.key);
    if (!keys.size) keys.add('web');
    const targets = [...keys];
    return {
      targets,
      web: targets.includes('web'),
      mobile: targets.includes('mobile'),
      tablet: targets.includes('tablet'),
      api: targets.includes('api'),
      responsive: targets.includes('web') && targets.includes('mobile'),
      primary: targets.includes('web') ? 'web' : targets[0]
    };
  }

  #businessModel(raw, corpus) {
    const direct = matchLexicon(lexicon.businessModels, raw);
    const hit = direct && direct.score >= 0.4 ? direct : scanText(lexicon.businessModels, corpus).sort((a, b) => b.score - a.score)[0];
    if (!hit) return { key: 'transaction', label: 'Transaction', confidence: 0, source: 'default' };
    return { key: hit.key, label: titleCase(hit.key), confidence: hit.score, source: direct ? 'declared' : 'inferred' };
  }

  #features(coreFeatures, corpus, { businessModel, personas, archetype }) {
    const declared = (Array.isArray(coreFeatures) ? coreFeatures : String(coreFeatures || '').split(','))
      .map((f) => String(f).trim())
      .filter(Boolean);

    const resolved = [];
    for (const raw of declared) {
      const feature = this.features.resolve(raw);
      if (feature) resolved.push({ ...feature, source: 'declared', raw });
      else resolved.push(this.features.synthesize(raw));
    }

    // Features written into the idea sentence but not listed by the extractor.
    for (const feature of this.features.scan(corpus)) {
      if (!resolved.some((f) => f.id === feature.id)) resolved.push({ ...feature, source: 'inferred' });
    }

    /* Archetype-implied features. Added BEFORE the business-model ones and
       after anything the founder actually said, so the source labels stay
       honest about where each screen came from — a decision trace that cannot
       tell "they asked for this" from "we inferred it" is not a trace. */
    for (const id of this.features.impliedByArchetype(archetype?.key)) {
      const feature = this.features.get(id);
      if (feature && !resolved.some((f) => f.id === id)) resolved.push({ ...feature, source: 'archetype' });
    }

    // Business-model implied features (subscription => pricing, commission => payouts...).
    for (const id of this.features.impliedByModel(businessModel.key)) {
      const feature = this.features.get(id);
      if (feature && !resolved.some((f) => f.id === id)) resolved.push({ ...feature, source: 'business-model' });
    }

    // Multi-sided products always need identity and role separation.
    if (personas.length > 1 && !resolved.some((f) => f.id === 'authentication')) {
      const auth = this.features.get('authentication');
      if (auth) resolved.push({ ...auth, source: 'implied' });
    }

    return this.features.expandDependencies(unionBy(resolved, 'id'));
  }
}

import { STRUCTURES } from './IntelligenceIndex.js';

/**
 * Requirement 11 — similarity engine.
 *
 * Finds the curated products most comparable to an incoming idea. Recommendations
 * are aggregated from these neighbours, so this scoring function decides what the
 * rest of the system is allowed to say.
 *
 * Scoring is an explicit weighted sum rather than a learned metric, for two
 * reasons: with a corpus of tens of structures there is nothing to learn a metric
 * from, and every component here can be shown to a user as a reason.
 *
 *   features       0.55   weighted Jaccard — the strongest signal by far
 *   industry       0.25   exact match, or partial credit for a related industry
 *   businessModel  0.10   how the product makes money shapes its screens
 *   platform       0.10   web vs mobile changes navigation and flows
 *
 * Archetype records are damped: they are patterns, not observations, so they
 * should lose to a real observed product whenever one is available.
 */

const WEIGHTS = { features: 0.55, industry: 0.25, businessModel: 0.1, platform: 0.1 };
const ARCHETYPE_DAMPING = 0.85;

// Applied when the candidate's industry is neither the input's nor related to it.
// Deliberately harsh: shared generic features are not evidence of comparability.
const UNRELATED_INDUSTRY_PENALTY = 0.35;

/**
 * Industries that share structural DNA — a booking marketplace and an on-demand
 * service have near-identical screens even though the lexicon separates them.
 *
 * Declared one way and symmetrised below. Writing both directions by hand is how
 * this table drifts: `booking` listed `healthcare` but `healthcare` did not list
 * `marketplace`, which made the booking archetype unreachable from a veterinary
 * clinic — structurally its closest match in the corpus.
 */
const INDUSTRY_RELATIONS = {
  marketplace: ['booking', 'ondemand', 'ecommerce', 'healthcare', 'realestate', 'education'],
  booking: ['ondemand', 'hospitality', 'healthcare', 'realestate', 'education'],
  ondemand: ['logistics', 'food'],
  ecommerce: ['food'],
  food: ['logistics'],
  saas: ['aitool', 'legal', 'manufacturing', 'education', 'fintech', 'nonprofit'],
  healthcare: ['education'],
  agriculture: ['logistics'],
  sustainability: ['manufacturing'],
  socialnetwork: ['gaming'],
  gaming: []
};

/** Symmetric closure, so a relation declared once holds in both directions. */
const RELATED_INDUSTRIES = (() => {
  const map = {};
  const link = (a, b) => {
    (map[a] ||= new Set()).add(b);
    (map[b] ||= new Set()).add(a);
  };
  for (const [from, targets] of Object.entries(INDUSTRY_RELATIONS)) {
    map[from] ||= new Set();
    for (const to of targets) link(from, to);
  }
  return Object.fromEntries(Object.entries(map).map(([k, v]) => [k, [...v].sort()]));
})();

/**
 * How much a feature counts, by where it came from.
 *
 * The normalizer expands features well beyond what the founder said: a detected
 * business model pulls in `payments` and `checkout`, a chosen template pulls in
 * its own defaults. Those are reasonable guesses, but treating them as equal to a
 * stated requirement is what made "a place to share poems" retrieve an ecommerce
 * neighbour. Provenance is already recorded in `meta.featureSources`; this is
 * where it finally gets used.
 */
export const PROVENANCE_WEIGHT = {
  declared: 1,          // the founder named it
  inferred: 0.9,        // found in their own words
  implied: 0.6,         // a stated feature requires it
  'required-by': 0.6,
  'business-model': 0.4, // guessed from how they said they make money
  'template-default': 0.25 // came with the template, says nothing about this idea
};

export function provenanceWeight(source) {
  if (!source) return 1;
  const base = String(source).split(':')[0];
  return PROVENANCE_WEIGHT[base] ?? PROVENANCE_WEIGHT[source] ?? 0.5;
}

/**
 * Jaccard weighted so that rare shared features count for more than common ones,
 * and so that features the founder actually stated count for more than ones the
 * pipeline guessed at.
 *
 * Two products both having `authentication` says nothing; both having
 * `split-payments` says a great deal — and a `payments` that only exists because
 * a business model was detected should barely move the needle at all.
 */
function weightedJaccard(a, b, rarity, weights) {
  if (!a.size || !b.size) return 0;
  let intersection = 0;
  let union = 0;
  const all = new Set([...a, ...b]);
  for (const key of all) {
    const weight = rarity.get(key) ?? 1;
    // Asymmetric on purpose. Scaling both sides equally would barely move the
    // score — a downweighted feature would shrink the numerator and denominator
    // together. Instead a low-provenance feature earns reduced credit when it
    // matches, while still costing full weight in the union. So a `payments`
    // that exists only because a business model was guessed can no longer pull
    // a poetry site toward the ecommerce archetype.
    union += weight;
    if (a.has(key) && b.has(key)) intersection += weight * (weights?.get(key) ?? 1);
  }
  return union ? intersection / union : 0;
}

/** Inverse document frequency over the curated corpus. */
function featureRarity() {
  const counts = new Map();
  for (const structure of STRUCTURES) {
    for (const feature of structure.features) {
      counts.set(feature, (counts.get(feature) || 0) + 1);
    }
  }
  const total = STRUCTURES.length || 1;
  const rarity = new Map();
  for (const [key, count] of counts) {
    rarity.set(key, Math.log(1 + total / count));
  }
  return rarity;
}

const RARITY = featureRarity();

function industryScore(inputIndustry, candidate) {
  if (!inputIndustry || !candidate) return 0;
  if (inputIndustry === candidate) return 1;
  return (RELATED_INDUSTRIES[inputIndustry] || []).includes(candidate) ? 0.55 : 0;
}

function overlapScore(a = [], b = []) {
  if (!a.length || !b.length) return 0;
  const setB = new Set(b);
  const hits = a.filter((x) => setB.has(x)).length;
  return hits / Math.max(a.length, b.length);
}

/**
 * @param {object} input resolved signals
 * @param {object} [options]
 * @param {number} [options.k=5]        how many neighbours to return
 * @param {number} [options.minScore=0.08] below this a neighbour is not comparable
 * @returns {Array} ranked neighbours with the component scores that produced them
 */
export function findNeighbours(input, { k = 5, minScore = 0.08 } = {}) {
  const inputFeatures = new Set(input.features || []);

  // featureSources is [{ id, source }] straight from the normalizer. Absent it,
  // every feature is trusted equally, which is the old behaviour.
  const weights = new Map(
    (input.featureSources || []).map((f) => [f.id, provenanceWeight(f.source)])
  );

  const scored = STRUCTURES.map((structure) => {
    const parts = {
      features: weightedJaccard(inputFeatures, new Set(structure.features), RARITY, weights),
      industry: industryScore(input.industry, structure.industry),
      businessModel: input.businessModel && structure.businessModel
        ? (input.businessModel === structure.businessModel ? 1 : 0)
        : 0,
      platform: overlapScore(input.platform, structure.platform)
    };

    let score = Object.entries(WEIGHTS).reduce((sum, [key, weight]) => sum + weight * parts[key], 0);

    // Industry gate.
    //
    // Feature overlap alone is misleading: the richest structure in the corpus
    // wins almost every comparison, because authentication, search, payments and
    // notifications are shared by nearly every product. Without this, a
    // veterinary booking platform was matched to a retail store.
    //
    // So when the industry is known and the candidate's industry is neither the
    // same nor related, the match is heavily damped rather than merely
    // out-scored. Generic feature overlap is not evidence of a comparable
    // product. The structure is still reachable — it just has to be a lot better
    // on features to win.
    if (input.industry && parts.industry === 0) score *= UNRELATED_INDUSTRY_PENALTY;

    if (structure.provenance === 'archetype') score *= ARCHETYPE_DAMPING;
    score *= structure.confidence ?? 1;

    const shared = structure.features.filter((f) => inputFeatures.has(f));

    return {
      structureId: structure.id,
      product: structure.product,
      industry: structure.industry,
      provenance: structure.provenance,
      evidenceUrl: structure.evidenceUrl || null,
      score: Number(score.toFixed(4)),
      parts: Object.fromEntries(Object.entries(parts).map(([key, value]) => [key, Number(value.toFixed(4))])),
      sharedFeatures: shared,
      structure
    };
  });

  return scored
    .filter((n) => n.score >= minScore)
    // Ties broken by id so the ranking is stable across runs.
    .sort((a, b) => b.score - a.score || a.structureId.localeCompare(b.structureId))
    .slice(0, k);
}

export const SIMILARITY_WEIGHTS = WEIGHTS;

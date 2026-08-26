import { ASSOCIATIONS, PRIORS } from './IntelligenceIndex.js';

/**
 * Requirement 9 — feature mapping engine.
 *
 * Two learned sources, both mined from real data in stage 03/05:
 *
 *   associations  P(b | a) with lift, from feature co-occurrence across companies
 *   priors        P(feature | industry), from companies resolved to that industry
 *
 * Given the features a founder actually mentioned, this proposes the ones
 * comparable products almost always also have. Crucially it *proposes* — inferred
 * features are returned in a separate list with their evidence, never silently
 * merged into the user's stated requirements. A founder who did not ask for
 * payments should be shown why the engine thinks they need it, not handed it.
 */

const MIN_LIFT = 1.5;          // below this the association is close to chance
const MIN_ASSOCIATION_P = 0.15;
const MIN_PRIOR_P = 0.12;
const MAX_INFERRED = 12;

/**
 * @param {string[]} features   features the user stated or the engine extracted
 * @param {string|null} industry
 * @returns {{key: string, probability: number, lift: number, because: string[], source: string}[]}
 */
export function inferFeatures(features, industry) {
  const stated = new Set(features || []);
  const scores = new Map();

  // ---- evidence 1: co-occurrence with what was stated
  for (const feature of stated) {
    for (const association of ASSOCIATIONS[feature] || []) {
      if (stated.has(association.key)) continue;
      if (association.lift < MIN_LIFT || association.p < MIN_ASSOCIATION_P) continue;

      const existing = scores.get(association.key) || {
        key: association.key, probability: 0, lift: 0, because: [], source: 'cooccurrence', support: 0
      };
      // Several stated features can point at the same inferred one; keep the
      // strongest single association rather than compounding probabilities,
      // which would overstate confidence from correlated evidence.
      if (association.p > existing.probability) {
        existing.probability = association.p;
        existing.lift = association.lift;
        existing.support = association.n;
      }
      if (!existing.because.includes(feature)) existing.because.push(feature);
      scores.set(association.key, existing);
    }
  }

  // ---- evidence 2: what this industry usually has
  const prior = industry ? PRIORS[industry] : null;
  if (prior) {
    for (const entry of prior.features) {
      if (stated.has(entry.key)) continue;
      if (entry.p < MIN_PRIOR_P) continue;

      const existing = scores.get(entry.key);
      if (existing) {
        // Agreeing evidence from two independent directions is worth more than
        // either alone, but capped: it is still only correlation.
        existing.probability = Math.min(0.95, existing.probability + entry.p * 0.4);
        existing.because.push(`industry:${industry}`);
        existing.source = 'cooccurrence+prior';
      } else {
        scores.set(entry.key, {
          key: entry.key,
          probability: entry.p,
          lift: 1,
          because: [`industry:${industry}`],
          source: 'prior',
          support: entry.n
        });
      }
    }
  }

  return [...scores.values()]
    .sort((a, b) => b.probability - a.probability || a.key.localeCompare(b.key))
    .slice(0, MAX_INFERRED)
    .map((entry) => ({
      key: entry.key,
      probability: Number(entry.probability.toFixed(4)),
      lift: Number(entry.lift.toFixed(3)),
      because: entry.because,
      source: entry.source,
      support: entry.support
    }));
}

/** Diagnostic: what the engine knows about one feature. */
export function explainFeature(feature) {
  return {
    key: feature,
    associations: (ASSOCIATIONS[feature] || []).slice(0, 10),
    industriesWhereCommon: Object.entries(PRIORS)
      .map(([industry, prior]) => {
        const hit = prior.features.find((f) => f.key === feature);
        return hit ? { industry, p: hit.p, n: hit.n } : null;
      })
      .filter(Boolean)
      .sort((a, b) => b.p - a.p)
      .slice(0, 8)
  };
}

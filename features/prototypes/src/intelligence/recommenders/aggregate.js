/**
 * The one algorithm behind all twelve recommenders.
 *
 * Every recommendation type answers the same question — "of the products most
 * like this idea, which ones have element X, and is X justified by a feature this
 * idea actually has?" — so it is implemented once. The twelve modules differ only
 * in how they read an element and shape its payload, which is genuinely
 * type-specific. Twelve copies of this loop would be twelve places for the
 * evidence accounting to drift.
 *
 * Confidence is weighted support: sum of the scores of neighbours that have the
 * element, over the sum of all neighbour scores. So an element present in the
 * single closest match scores higher than one present in three distant matches.
 */

const PRIORITY_CORE = 0.6;
const PRIORITY_EXPECTED = 0.28;

function priorityOf(confidence) {
  if (confidence >= PRIORITY_CORE) return 'core';
  if (confidence >= PRIORITY_EXPECTED) return 'expected';
  return 'optional';
}

/**
 * @param {object}   params
 * @param {Array}    params.neighbours     ranked output of the similarity engine
 * @param {string}   params.type           element type in the structure index
 * @param {Set}      params.features       features in play (stated + accepted)
 * @param {Function} params.keyOf          element -> stable key
 * @param {Function} params.labelOf        element -> human label
 * @param {Function} [params.payloadOf]    element -> type-specific detail
 * @param {Function} [params.merge]        (existing, element) -> merged payload
 * @param {boolean}  [params.requireFeature=true]
 *        When true, an element is only recommended if at least one of its
 *        declared featureKeys is in play. Set false for structural elements that
 *        exist regardless of features (navigation shell, auth).
 * @param {number}   [params.minConfidence=0.15]
 */
export function aggregate({
  neighbours,
  type,
  features,
  keyOf,
  labelOf,
  payloadOf = () => ({}),
  merge = null,
  requireFeature = true,
  minConfidence = 0.15
}) {
  const totalWeight = neighbours.reduce((sum, n) => sum + n.score, 0);
  if (!totalWeight) return [];

  const bucket = new Map();

  for (const neighbour of neighbours) {
    const elements = neighbour.structure.elements?.[type] || [];
    for (const element of elements) {
      const key = keyOf(element);
      if (!key) continue;

      const declared = element.featureKeys || [];
      const justifying = declared.filter((f) => features.has(f));
      // An element with no declared features is structural, not feature-driven,
      // so it is always eligible. One with declared features must earn its place.
      if (requireFeature && declared.length && justifying.length === 0) continue;

      const entry = bucket.get(key) || {
        key,
        label: labelOf(element),
        weight: 0,
        support: 0,
        neighbours: [],
        features: new Set(),
        payload: payloadOf(element)
      };

      entry.weight += neighbour.score;
      entry.support += 1;
      if (!entry.neighbours.includes(neighbour.product)) entry.neighbours.push(neighbour.product);
      for (const feature of justifying) entry.features.add(feature);
      if (merge) entry.payload = merge(entry.payload, element);

      bucket.set(key, entry);
    }
  }

  return [...bucket.values()]
    .map((entry) => {
      const confidence = entry.weight / totalWeight;
      return {
        key: entry.key,
        label: entry.label,
        confidence: Number(confidence.toFixed(4)),
        priority: priorityOf(confidence),
        why: {
          support: entry.support,
          outOf: neighbours.length,
          neighbours: entry.neighbours,
          features: [...entry.features].sort(),
          source: 'evidence'
        },
        payload: entry.payload
      };
    })
    .filter((entry) => entry.confidence >= minConfidence)
    .sort((a, b) => b.confidence - a.confidence || a.key.localeCompare(b.key));
}

/**
 * Adds rule-derived recommendations the curated corpus did not supply, and marks
 * the ones it did supply as corroborated. Rules encode requirements that are true
 * by construction rather than by observation — a product taking money needs a
 * refund path whether or not a neighbour happened to record one.
 *
 * @param {Array} evidenceList output of aggregate()
 * @param {Array} ruleList     [{key, label, confidence, rule, features, payload}]
 */
export function withRules(evidenceList, ruleList) {
  const byKey = new Map(evidenceList.map((entry) => [entry.key, entry]));

  for (const rule of ruleList) {
    const existing = byKey.get(rule.key);
    if (existing) {
      existing.why.source = 'evidence+rule';
      existing.why.rules = [...(existing.why.rules || []), rule.rule];
      // Corroboration from an independent direction raises confidence, but never
      // to certainty — two weak signals agreeing is still two weak signals.
      existing.confidence = Number(Math.min(0.98, existing.confidence + 0.15).toFixed(4));
      existing.priority = priorityOf(existing.confidence);
      continue;
    }
    byKey.set(rule.key, {
      key: rule.key,
      label: rule.label,
      confidence: Number((rule.confidence ?? 0.5).toFixed(4)),
      priority: priorityOf(rule.confidence ?? 0.5),
      why: {
        support: 0,
        outOf: 0,
        neighbours: [],
        features: rule.features || [],
        rules: [rule.rule],
        source: 'rule'
      },
      payload: rule.payload || {}
    });
  }

  return [...byKey.values()].sort(
    (a, b) => b.confidence - a.confidence || a.key.localeCompare(b.key)
  );
}

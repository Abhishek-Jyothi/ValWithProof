import { Normalizer } from '../normalize/Normalizer.js';
import { hash } from '../core/utils.js';
import { GRAPH_BUILD_ID, INDEX_INFO } from './IntelligenceIndex.js';
import { findNeighbours, SIMILARITY_WEIGHTS } from './SimilarityEngine.js';
import { inferFeatures, explainFeature } from './FeatureEngine.js';
import {
  recommendPages, recommendDashboards, recommendWidgets, recommendNavigation,
  recommendFlows, recommendAdminPanels, recommendEntities, recommendApis,
  recommendAuth, recommendPayments, recommendNotifications, recommendAnalytics
} from './recommenders/index.js';

export { findNeighbours, inferFeatures, explainFeature, INDEX_INFO, GRAPH_BUILD_ID };

/**
 * ValWithProof — Prototype Intelligence Engine, runtime entry point.
 *
 * Idea in, evidence-backed recommendation bundle out. No LLM, no network, no
 * database, no randomness: everything is computed from three JSON artifacts the
 * offline pipelines produced. The same input always yields the same bundle, and
 * `buildId` proves it.
 *
 *   normalize -> infer features -> retrieve neighbours -> 12 recommenders -> coverage
 */

const DEFAULTS = { k: 5, acceptInferred: false, minNeighbourScore: 0.08 };

/**
 * @param {object} signals raw idea signals; at minimum `{ idea: '...' }`
 * @param {object} [options]
 * @param {number}  [options.k=5]  neighbours to retrieve
 * @param {boolean} [options.acceptInferred=false]
 *   When false (the default) inferred features are reported but do not drive
 *   recommendations. The founder decides what their product is; the engine
 *   suggests. Set true to let high-confidence inferences count.
 * @returns {object} bundle matching intelligence/schemas/recommendation.schema.json
 */
export function recommendPrototype(signals = {}, options = {}) {
  const started = Date.now();
  const config = { ...DEFAULTS, ...options };

  // ---- 1. resolve the idea into signals, reusing the generator's normalizer so
  //         intelligence and generation can never disagree about an industry.
  const context = new Normalizer().run(signals, {});
  const stated = context.featureIds || [];
  const industry = context.industry?.key || null;

  // ---- 2. what do comparable products also have?
  const inferred = inferFeatures(stated, industry);

  const accepted = config.acceptInferred
    ? inferred.filter((f) => f.probability >= 0.35).map((f) => f.key)
    : [];
  const features = new Set([...stated, ...accepted]);

  // ---- 3. retrieve comparable curated products.
  //         featureSources carries where each feature came from, so a stated
  //         requirement outweighs one the normalizer implied from a business
  //         model or inherited from a template default.
  const neighbours = findNeighbours(
    {
      industry,
      features: [...features],
      featureSources: options.featureSources || context.features?.map((f) => ({ id: f.id, source: f.source })) || [],
      businessModel: context.businessModel?.key || null,
      platform: context.platform?.targets || []
    },
    { k: config.k, minScore: config.minNeighbourScore }
  );

  // ---- 4. the twelve recommenders
  const pages = recommendPages(neighbours, features);
  const recommendations = {
    pages,
    dashboards: recommendDashboards(neighbours, features),
    widgets: recommendWidgets(neighbours, features),
    navigation: recommendNavigation(neighbours, features, pages),
    flows: recommendFlows(neighbours, features),
    adminPanels: recommendAdminPanels(neighbours, features),
    entities: recommendEntities(neighbours, features),
    apis: recommendApis(neighbours, features),
    auth: recommendAuth(neighbours, features),
    payments: recommendPayments(neighbours, features),
    notifications: recommendNotifications(neighbours, features),
    analytics: recommendAnalytics(neighbours, features)
  };

  // ---- 5. coverage: say plainly how much evidence actually backed this
  const observedNeighbours = neighbours.filter(
    (n) => n.provenance === 'observed' || n.provenance === 'documented'
  ).length;

  const byType = {};
  for (const [type, list] of Object.entries(recommendations)) {
    byType[type] = {
      count: list.length,
      fromEvidence: list.filter((r) => r.why.source !== 'rule').length,
      fromRules: list.filter((r) => r.why.source === 'rule').length,
      weakest: list.length ? Number(Math.min(...list.map((r) => r.confidence)).toFixed(4)) : 0
    };
  }

  const warnings = [];
  if (!neighbours.length) {
    warnings.push('No comparable product found in the curated corpus. Recommendations are rule-only.');
  }
  if (observedNeighbours === 0 && neighbours.length) {
    warnings.push(
      'Every neighbour is an archetype, not an observed product. Treat this bundle as a starting ' +
      'point rather than evidence — add observed records to intelligence/seed/structures.'
    );
  }
  if (!industry) {
    warnings.push('Industry could not be resolved, so retrieval fell back to feature overlap alone.');
  }
  const emptyTypes = Object.entries(byType).filter(([, v]) => v.count === 0).map(([k]) => k);
  if (emptyTypes.length) {
    warnings.push(`No recommendation for: ${emptyTypes.join(', ')}. The corpus has no evidence covering these.`);
  }

  return {
    schema: 'valwithproof/recommendation@1',
    buildId: hash({
      graph: GRAPH_BUILD_ID,
      industry,
      features: [...features].sort(),
      businessModel: context.businessModel?.key || null,
      k: config.k,
      acceptInferred: config.acceptInferred
    }),
    generatedInMs: Date.now() - started,
    input: {
      idea: context.idea,
      industry,
      industryDecidedBy: context.industry?.decidedBy || context.industry?.source || 'unknown',
      businessModel: context.businessModel?.key || null,
      platform: context.platform?.targets || [],
      personas: (context.personas || []).map(({ id, label, role }) => ({ id, label, role })),
      features: stated,
      inferredFeatures: inferred,
      acceptedInferred: accepted
    },
    neighbours: neighbours.map(({ structure, parts, ...rest }) => ({ ...rest, parts })),
    recommendations,
    coverage: {
      neighbourCount: neighbours.length,
      observedNeighbours,
      meanNeighbourScore: neighbours.length
        ? Number((neighbours.reduce((s, n) => s + n.score, 0) / neighbours.length).toFixed(4))
        : 0,
      byType,
      warnings
    }
  };
}

export const ENGINE_INFO = {
  ...INDEX_INFO,
  similarityWeights: SIMILARITY_WEIGHTS,
  usesLlmAtRuntime: false,
  usesNetworkAtRuntime: false
};

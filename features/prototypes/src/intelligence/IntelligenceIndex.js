import structureIndex from '../../intelligence/artifacts/structure-index.json' with { type: 'json' };
import featurePriors from '../../intelligence/artifacts/feature-priors.json' with { type: 'json' };
import cooccurrence from '../../intelligence/artifacts/feature-cooccurrence.json' with { type: 'json' };

/**
 * The runtime's entire knowledge base: three JSON artifacts compiled by the
 * intelligence pipelines. Loaded once at import, never refetched.
 *
 * There is deliberately no database client, no HTTP client and no model runtime
 * in this module. If the engine cannot answer from these three files, it says so
 * rather than reaching for anything.
 */

const SUPPORTED = {
  'valwithproof/structure-index@1': structureIndex,
  'valwithproof/feature-priors@1': featurePriors,
  'valwithproof/feature-cooccurrence@1': cooccurrence
};

for (const [schema, artifact] of Object.entries(SUPPORTED)) {
  if (artifact.schema !== schema) {
    throw new Error(
      `Intelligence artifact schema mismatch: expected ${schema}, found ${artifact.schema}. ` +
      'Re-run the intelligence pipelines.'
    );
  }
}

// The three artifacts must come from the same graph build, otherwise a structure
// could reference a feature the priors have never heard of.
if (structureIndex.graphBuildId !== featurePriors.graphBuildId) {
  throw new Error(
    'Intelligence artifacts are from different graph builds ' +
    `(${structureIndex.graphBuildId} vs ${featurePriors.graphBuildId}). Re-run stage 05.`
  );
}

export const STRUCTURES = structureIndex.structures;
export const GRAPH_BUILD_ID = structureIndex.graphBuildId;

/** industry -> ordered feature priors, P(feature | industry). */
export const PRIORS = featurePriors.priors;

/** feature -> associated features with P(b|a) and lift, mined from tag data. */
export const ASSOCIATIONS = cooccurrence.associations;

export const INDEX_INFO = {
  graphBuildId: GRAPH_BUILD_ID,
  builtAt: structureIndex.builtAt,
  structures: structureIndex.counts.structures,
  withEvidence: structureIndex.counts.withEvidence,
  archetypes: structureIndex.counts.archetypes,
  industriesWithPriors: Object.keys(PRIORS).length,
  associations: Object.keys(ASSOCIATIONS).length,
  companiesBehindAssociations: cooccurrence.companiesWithFeatures
};

/** Every element of a type across all structures, for coverage reporting. */
export function elementUniverse(type) {
  const keys = new Set();
  for (const structure of STRUCTURES) {
    for (const element of structure.elements?.[type] || []) {
      const key = element.key || element.path;
      if (key) keys.add(key);
    }
  }
  return keys;
}

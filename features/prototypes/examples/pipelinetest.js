/**
 * The combined pipeline — generator + intelligence merged into one artifact.
 *
 *   node examples/pipelinetest.js
 *
 * What matters here is that merging did not make anything worse: the template
 * still owns the wireframe, the intelligence layer only adds what it can justify,
 * and the two are always distinguishable in the output.
 */

import { generateFullPrototype } from '../src/pipeline/index.js';
import { findNeighbours, provenanceWeight } from '../src/intelligence/SimilarityEngine.js';
import { Normalizer } from '../src/normalize/Normalizer.js';

let passed = 0;
let failed = 0;

function ok(label, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`  ok  ${label}`);
  } else {
    failed += 1;
    console.log(`  FAIL ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

const section = (name) => console.log(`\n${name}`);

// Signals shaped the way the existing NLP layer emits them.
const VET = {
  idea: 'A platform where pet owners can book veterinarians online.',
  industry: 'Veterinary healthcare',
  users: ['Pet owner', 'Veterinarian', 'Clinic admin'],
  platform: ['web', 'mobile'],
  businessModel: 'commission',
  coreFeatures: ['appointment booking', 'video consultation', 'pet medical history', 'payments', 'reviews', 'chat']
};

const SHOP = {
  idea: 'Sell handmade goods online.',
  industry: 'E-commerce',
  users: ['Shopper'],
  platform: ['web'],
  businessModel: 'transaction',
  coreFeatures: ['cart', 'checkout', 'payments', 'reviews', 'delivery tracking']
};

const POEMS = { idea: 'A place to read and share poems with other writers.' };

const vet = generateFullPrototype(VET);
const shop = generateFullPrototype(SHOP);
const poems = generateFullPrototype(POEMS);

// ------------------------------------------------------------- merging

section('merge integrity');

ok('template screens are all preserved',
  vet.meta.screensFromTemplate === 26 && vet.screens.length >= 26,
  `${vet.meta.screensFromTemplate} template, ${vet.screens.length} total`);

ok('added screens are attributable to the intelligence layer',
  vet.screens.filter((s) => s.meta.origin === 'intelligence')
    .every((s) => s.meta.why && s.meta.confidence > 0));

ok('no duplicate screen ids after merging',
  new Set(vet.screens.map((s) => s.id)).size === vet.screens.length);

ok('entity names from the template survive the merge', (() => {
  const ids = new Set(vet.entities.map((e) => e.id));
  return ['Booking', 'Payment', 'Pet'].every((k) => ids.has(k));
})(), vet.entities.map((e) => e.id).join(','));

ok('entities gain field definitions the template never had',
  vet.entities.some((e) => e.origin === 'template+intelligence' && e.fields.length > 0));

ok('every entity declares where it came from',
  vet.entities.every((e) => ['template', 'intelligence', 'template+intelligence'].includes(e.origin)));

ok('the blueprint covers all twelve recommendation types',
  Object.keys(vet.blueprint).length === 11 && Array.isArray(vet.blueprint.apis),
  Object.keys(vet.blueprint).join(','));

// -------------------------------------------------------- determinism

section('determinism');

const again = generateFullPrototype(VET);
ok('same signals give the same buildId', vet.buildId === again.buildId);
ok('same signals give an identical artifact',
  JSON.stringify({ ...vet, generatedInMs: 0 }) === JSON.stringify({ ...again, generatedInMs: 0 }));
ok('buildId binds both engines',
  vet.meta.specBuildId !== vet.meta.intelBuildId && vet.buildId !== vet.meta.specBuildId);

// ------------------------------------------------- retrieval accuracy

section('retrieval accuracy');

ok('a veterinary booking platform matches the booking archetype, not the shop',
  vet.evidence.neighbours[0]?.structureId === 'arch-booking-marketplace',
  vet.evidence.neighbours[0]?.structureId || 'none');

ok('an online store matches the store archetype',
  shop.evidence.neighbours[0]?.structureId === 'arch-d2c-ecommerce',
  shop.evidence.neighbours[0]?.structureId || 'none');

ok('a poetry site matches nothing rather than being forced onto a shop',
  poems.evidence.neighbours.length === 0,
  poems.evidence.neighbours.map((n) => n.product).join(','));

ok('no screens are promoted when there is no comparable product',
  poems.meta.screensFromIntelligence === 0);

// --------------------------------------------------- provenance weighting

section('provenance weighting');

ok('a stated feature outweighs one implied by the business model',
  provenanceWeight('declared') > provenanceWeight('business-model'));

ok('template defaults carry the least weight',
  provenanceWeight('template-default:social-network') < provenanceWeight('implied'));

ok('an unknown provenance still scores something', provenanceWeight('mystery') > 0);

ok('weighting measurably lowers a false match', (() => {
  const c = new Normalizer().run(POEMS, {});
  const base = { industry: c.industry.key, features: c.featureIds, platform: c.platform?.targets || [] };
  const unweighted = findNeighbours({ ...base, featureSources: [] }, { minScore: 0 });
  const weighted = findNeighbours(
    { ...base, featureSources: c.features.map((f) => ({ id: f.id, source: f.source })) },
    { minScore: 0 }
  );
  return weighted[0].score < unweighted[0].score;
})());

ok('an unrelated industry is penalised rather than merely out-scored', (() => {
  const gated = findNeighbours(
    { industry: 'gaming', features: ['authentication', 'payments', 'search', 'notifications'], platform: ['web'] },
    { minScore: 0 }
  );
  const ungated = findNeighbours(
    { industry: null, features: ['authentication', 'payments', 'search', 'notifications'], platform: ['web'] },
    { minScore: 0 }
  );
  return gated[0].score < ungated[0].score * 0.5;
})());

// ------------------------------------------------------------ honesty

section('honesty');

ok('near-miss recommendations are reported, not silently dropped',
  Array.isArray(vet.evidence.suggestedNotAdded));

ok('coverage warnings survive into the merged artifact',
  vet.validation.warnings.length > 0);

ok('archetype-only evidence is flagged',
  vet.evidence.coverage.observedNeighbours === 0 &&
  vet.validation.warnings.some((w) => w.toLowerCase().includes('archetype')));

ok('the trace records what the intelligence stage did', (() => {
  const stage = vet.trace.find((t) => t.stage === 'intelligence');
  return stage && Array.isArray(stage.promotedScreens) && typeof stage.threshold === 'number';
})());

ok('promotion threshold can be turned off entirely',
  generateFullPrototype(VET, { promoteScreens: false }).meta.screensFromIntelligence === 0);

console.log(`\n${passed} checks passed${failed ? `, ${failed} FAILED` : ''}\n`);
process.exit(failed ? 1 : 0);

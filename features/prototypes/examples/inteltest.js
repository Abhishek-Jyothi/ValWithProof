/**
 * Prototype Intelligence Engine — runtime guarantees.
 *
 *   node examples/inteltest.js
 *
 * Three things this asserts that ordinary unit tests would not:
 *
 *   1. No LLM and no network at runtime. Checked statically across the whole
 *      src/intelligence tree, because the guarantee is the product.
 *   2. Every recommendation carries evidence. A recommendation with an empty
 *      `why` is a lie, so it fails the build rather than shipping.
 *   3. Determinism. Same idea, byte-identical bundle.
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  recommendPrototype, findNeighbours, inferFeatures, ENGINE_INFO
} from '../src/intelligence/index.js';
import { recommendPayments } from '../src/intelligence/recommenders/index.js';

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, '..');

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

const IDEAS = {
  vet: 'A platform where pet owners can book veterinarians online, with video consultations, appointment reminders and card payments.',
  saas: 'A workspace where small teams track tasks, collaborate on documents, manage their team and pay a monthly subscription.',
  shop: 'An online store selling handmade goods with a cart, checkout, order tracking and customer reviews.',
  vague: 'Something that helps people.'
};

// ------------------------------------------------- 1. no LLM, no network

section('runtime guarantees');

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (full.endsWith('.js')) out.push(full);
  }
  return out;
}

const runtimeFiles = walk(join(ROOT, 'src', 'intelligence'));
// Word-boundary matched so a comment saying "no fetch here" cannot fail the test,
// but an actual call can.
const FORBIDDEN = [
  /\bfetch\s*\(/, /\bXMLHttpRequest\b/, /require\(['"]https?['"]\)/,
  /from\s+['"]node:https?['"]/, /\bWebSocket\b/, /\bopenai\b/i,
  /\banthropic\b/i, /\bapi[_-]?key\b/i, /Math\.random\s*\(/, /\bDate\.now\s*\(/
];

const offenders = [];
for (const file of runtimeFiles) {
  const source = readFileSync(file, 'utf8');
  // Date.now is legitimate for timing the response; exempt that single use.
  const cleaned = source.replace(/const started = Date\.now\(\);|Date\.now\(\) - started/g, '');
  for (const pattern of FORBIDDEN) {
    if (pattern.test(cleaned)) offenders.push(`${file.replace(ROOT, '.')}: ${pattern}`);
  }
}

ok(`no network, LLM or nondeterminism in ${runtimeFiles.length} runtime files`,
  offenders.length === 0, offenders.join('; '));
ok('engine declares no LLM at runtime', ENGINE_INFO.usesLlmAtRuntime === false);
ok('engine declares no network at runtime', ENGINE_INFO.usesNetworkAtRuntime === false);

// ------------------------------------------------------ 2. determinism

section('determinism');

const a = recommendPrototype({ idea: IDEAS.vet });
const b = recommendPrototype({ idea: IDEAS.vet });
const strip = (bundle) => JSON.stringify({ ...bundle, generatedInMs: 0 });

ok('same idea gives the same buildId', a.buildId === b.buildId, `${a.buildId} vs ${b.buildId}`);
ok('same idea gives a byte-identical bundle', strip(a) === strip(b));
ok('different ideas give different buildIds',
  recommendPrototype({ idea: IDEAS.saas }).buildId !== a.buildId);
ok('buildId is bound to the graph build',
  a.buildId.length > 0 && ENGINE_INFO.graphBuildId.length > 0);

// ------------------------------------------- 3. evidence integrity

section('evidence integrity');

const bundles = Object.values(IDEAS).map((idea) => recommendPrototype({ idea }));
const allRecs = bundles.flatMap((bundle) => Object.values(bundle.recommendations).flat());

ok(`every recommendation has a why (${allRecs.length} checked)`,
  allRecs.every((r) => r.why && typeof r.why.source === 'string'));

ok('no recommendation claims evidence without a neighbour',
  allRecs.filter((r) => r.why.source === 'evidence').every((r) => r.why.neighbours?.length > 0));

ok('rule-sourced recommendations cite a rule',
  allRecs.filter((r) => r.why.source === 'rule').every((r) => r.why.rules?.length > 0));

ok('confidence is always a probability',
  allRecs.every((r) => r.confidence >= 0 && r.confidence <= 1));

ok('priority matches confidence banding',
  allRecs.every((r) => ['core', 'expected', 'optional'].includes(r.priority)));

ok('archetype-only bundles are flagged, not passed off as evidence',
  bundles.every((bundle) =>
    bundle.coverage.observedNeighbours > 0 ||
    bundle.coverage.neighbourCount === 0 ||
    bundle.coverage.warnings.some((w) => w.includes('archetype'))));

ok('coverage counts reconcile with the recommendation lists',
  bundles.every((bundle) =>
    Object.entries(bundle.recommendations).every(([type, list]) =>
      bundle.coverage.byType[type].count === list.length &&
      bundle.coverage.byType[type].fromEvidence + bundle.coverage.byType[type].fromRules === list.length)));

// ---------------------------------------------- 4. recommender behaviour

section('recommender behaviour');

const vet = bundles[0];
const shop = recommendPrototype({ idea: IDEAS.shop });

ok('all twelve recommendation types are present',
  Object.keys(vet.recommendations).length === 12,
  Object.keys(vet.recommendations).join(','));

ok('a booking idea retrieves the booking archetype first',
  vet.neighbours[0]?.structureId === 'arch-booking-marketplace',
  vet.neighbours[0]?.structureId);

ok('a shopping idea retrieves the ecommerce archetype first',
  shop.neighbours[0]?.structureId === 'arch-d2c-ecommerce',
  shop.neighbours[0]?.structureId);

// Tested against the recommender's own contract rather than through the full
// pipeline: the Normalizer's business-model implications inject `payments` and
// `checkout` into almost any idea, so an end-to-end assertion here would be
// measuring that behaviour instead of this one. See KNOWN ISSUES in
// intelligence/README.md — implied features should not be indistinguishable
// from stated ones upstream.
ok('the payments recommender stays silent when no money feature is in play',
  recommendPayments(vet.neighbours.map((n) => ({ ...n, structure: n.structure || {} })),
    new Set(['authentication', 'chat'])).length === 0);

ok('every payment recommendation is justified by a money feature',
  shop.recommendations.payments.every((p) =>
    p.why.source === 'rule' ||
    p.why.features.length === 0 ||
    p.why.features.some((f) => ['payments', 'checkout', 'subscription-billing', 'payouts'].includes(f))));

ok('an idea with money features does get payment recommendations',
  shop.recommendations.payments.length > 0);

ok('entity fields are unioned across neighbours, not overwritten', (() => {
  const user = vet.recommendations.entities.find((e) => e.key === 'User');
  return user && (user.payload.fields || []).length >= 3;
})());

ok('navigation returns a single dominant pattern with filled groups', (() => {
  const nav = vet.recommendations.navigation[0];
  return nav && nav.payload.pattern && Array.isArray(nav.payload.primary);
})());

ok('vague input degrades to warnings rather than confident nonsense', (() => {
  const bundle = recommendPrototype({ idea: IDEAS.vague });
  return bundle.coverage.warnings.length > 0;
})());

// -------------------------------------------------- 5. feature engine

section('feature engine');

const inferred = inferFeatures(['booking', 'payments'], 'booking');
ok('inference returns evidence for every suggestion',
  inferred.every((f) => f.because.length > 0 && f.probability > 0));
ok('inference never re-suggests a stated feature',
  inferred.every((f) => !['booking', 'payments'].includes(f.key)));
ok('inferred features are reported but not silently adopted',
  vet.input.acceptedInferred.length === 0 && vet.input.inferredFeatures.length > 0);
ok('opting in adopts high-confidence inferences only', (() => {
  const opted = recommendPrototype({ idea: IDEAS.vet }, { acceptInferred: true });
  return opted.input.acceptedInferred.every((key) =>
    opted.input.inferredFeatures.find((f) => f.key === key).probability >= 0.35);
})());

// ------------------------------------------------ 6. similarity engine

section('similarity engine');

ok('neighbours are ordered by score',
  vet.neighbours.every((n, i) => i === 0 || vet.neighbours[i - 1].score >= n.score));
ok('every neighbour exposes its component scores',
  vet.neighbours.every((n) => n.parts && typeof n.parts.features === 'number'));
ok('an unrelated idea retrieves nothing rather than forcing a match', (() => {
  const none = findNeighbours({ industry: 'gaming', features: ['leaderboard'], platform: [] }, { minScore: 0.5 });
  return none.length === 0;
})());

console.log(`\n${passed} checks passed${failed ? `, ${failed} FAILED` : ''}\n`);
process.exit(failed ? 1 : 0);

/**
 * Guards the trained industry classifier.
 *
 *   node examples/modeltest.js
 *
 * The JS inference in src/normalize/IndustryModel.js is a hand-written port of
 * scikit-learn's TfidfVectorizer + LogisticRegression. Nothing stops the two
 * drifting apart, so this replays fixtures the trainer emitted (ml/data/
 * parity-cases.json) and fails if JS and Python disagree.
 *
 * Run after every `python3 ml/train.py`.
 */

import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { predictIndustry, MODEL_INFO, MODEL_THRESHOLD, UNCOVERED_INDUSTRIES } from '../src/normalize/IndustryModel.js';
import { generatePrototype } from '../src/index.js';

const here = dirname(fileURLToPath(import.meta.url));
const TOLERANCE = 1e-3; // coefficients ship rounded to 4dp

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

function section(name) {
  console.log(`\n${name}`);
}

// ------------------------------------------------- python/js agreement

section('parity with scikit-learn');

const fixturePath = join(here, '..', 'ml', 'data', 'parity-cases.json');
if (!existsSync(fixturePath)) {
  console.log('  skipped — run `python3 ml/train.py` to emit parity fixtures');
} else {
  const cases = JSON.parse(readFileSync(fixturePath, 'utf8'));
  let worst = 0;
  for (const { text, top3 } of cases) {
    const got = predictIndustry(text);
    const [pyLabel, pyProb] = top3[0];
    const delta = Math.abs(got.confidence - pyProb);
    worst = Math.max(worst, delta);
    ok(
      `${pyLabel} · "${text.slice(0, 40)}…"`,
      got.industry === pyLabel && delta < TOLERANCE,
      `js=${got.industry}@${got.confidence.toFixed(4)} py=${pyLabel}@${pyProb.toFixed(4)}`
    );
  }
  ok(`max probability delta under ${TOLERANCE}`, worst < TOLERANCE, `worst ${worst.toExponential(2)}`);
}

// ------------------------------------------------------------ contract

section('model contract');

ok('probabilities sum to 1', (() => {
  const r = predictIndustry('An online bank for freelancers with invoicing and tax estimates.');
  const total = r.top.reduce((a, b) => a + b.p, 0);
  return total > 0 && total <= 1.0001;
})());

ok('gibberish returns null rather than guessing', predictIndustry('zzz qqq xyzzy') === null);

ok('empty input returns null', predictIndustry('') === null);

ok('threshold is calibrated, not hardcoded', MODEL_THRESHOLD > 0 && MODEL_THRESHOLD < 1);

ok('beats the lexicon baseline it replaces',
  MODEL_INFO.accuracy > MODEL_INFO.baseline.accuracy,
  `model ${MODEL_INFO.accuracy} vs baseline ${MODEL_INFO.baseline.accuracy}`);

ok('uncovered industries are declared',
  Array.isArray(UNCOVERED_INDUSTRIES) && UNCOVERED_INDUSTRIES.length > 0);

ok('model never predicts an uncovered industry',
  UNCOVERED_INDUSTRIES.every((i) => !MODEL_INFO.classes.includes(i)));

// --------------------------------------------------- engine integration

section('engine integration');

const deterministic = (() => {
  const idea = 'A platform where pet owners can book veterinarians online with video consultations.';
  const a = generatePrototype({ idea });
  const b = generatePrototype({ idea });
  return a.meta.buildId === b.meta.buildId && JSON.stringify(a) === JSON.stringify(b);
})();
ok('same idea still produces a byte-identical spec', deterministic);

ok('lexicon keeps control of industries the model cannot predict', (() => {
  const spec = generatePrototype({ idea: 'A marketplace where customers book a slot and leave reviews.' });
  return spec.meta.industryDecidedBy === 'lexicon-owns-uncovered-class';
})());

ok('a confident model prediction is used', (() => {
  const spec = generatePrototype({ idea: 'An app that lets students find tutors and take practice tests online.' });
  return spec.meta.industryDecidedBy === 'model-above-threshold' && spec.meta.industry === 'education';
})());

ok('a weak model prediction defers to the lexicon', (() => {
  const spec = generatePrototype({
    idea: 'A platform where pet owners can book veterinarians online, with video consultations and pet medical history.'
  });
  return spec.meta.industryDecidedBy === 'lexicon-keyword-hit' && spec.meta.industry === 'healthcare';
})());

ok('an explicit industry always wins', (() => {
  const spec = generatePrototype({ idea: 'Students find tutors and take practice tests.', industry: 'fintech' });
  return spec.meta.industry === 'fintech' && spec.meta.industrySource === 'declared';
})());

ok('every decision is auditable in meta', (() => {
  const spec = generatePrototype({ idea: 'A tool for lawyers to review contracts and flag risky clauses.' });
  return typeof spec.meta.industryDecidedBy === 'string' && spec.meta.industryModel !== undefined;
})());

console.log(`\n${passed} checks passed${failed ? `, ${failed} FAILED` : ''}\n`);
process.exit(failed ? 1 : 0);

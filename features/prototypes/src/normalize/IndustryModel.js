import model from './model/industry-model.json' with { type: 'json' };

/**
 * Scores idea text against the industry classifier trained in `ml/train.py`.
 *
 * This is a faithful reimplementation of scikit-learn's TfidfVectorizer +
 * LogisticRegression.predict_proba, not an approximation. The vectoriser's
 * vocabulary, idf vector, stop-word list and token pattern all ship inside
 * industry-model.json, so the same string scores identically in Python and here
 * (`examples/modeltest.js` asserts that against fixtures the trainer emits).
 *
 * No network, no randomness, no floating-point ordering surprises: the loop order
 * is fixed by the exported term order, so the same input always gives the same
 * output. The engine's determinism guarantee survives.
 */

const STOP_WORDS = new Set(model.stopWords);

/** term -> column index, built once at module load. */
const VOCAB = new Map(model.terms.map((term, index) => [term, index]));

// Python's `\b\w\w+\b` under re.UNICODE picks out maximal runs of two or more
// word characters. JS `\w` is ASCII-only, so the class is spelled out.
const TOKEN_RE = /[\p{L}\p{N}_]{2,}/gu;
const COMBINING_RE = /[̀-ͯ]/g;

/** scikit-learn's strip_accents='unicode': NFKD, then drop combining marks. */
function stripAccents(text) {
  return text.normalize('NFKD').replace(COMBINING_RE, '');
}

/**
 * Tokenise exactly as the trainer did: lowercase, strip accents, split, then
 * remove stop words BEFORE forming bigrams. The ordering matters — filtering
 * after n-gram construction would produce different bigrams and silently
 * mismatch the trained vocabulary.
 */
export function analyze(text) {
  const cleaned = stripAccents(String(text || '').toLowerCase());
  const tokens = (cleaned.match(TOKEN_RE) || []).filter((t) => !STOP_WORDS.has(t));

  const grams = tokens.slice();
  if (model.ngramMax >= 2) {
    for (let i = 0; i + 1 < tokens.length; i += 1) grams.push(`${tokens[i]} ${tokens[i + 1]}`);
  }
  return grams;
}

/** L2-normalised sublinear tf-idf over the fixed vocabulary. Returns a sparse map. */
function vectorize(text) {
  const counts = new Map();
  for (const gram of analyze(text)) {
    const index = VOCAB.get(gram);
    if (index === undefined) continue; // out-of-vocabulary terms are simply dropped
    counts.set(index, (counts.get(index) || 0) + 1);
  }
  if (counts.size === 0) return null;

  const vector = new Map();
  let sumSquares = 0;
  for (const [index, count] of counts) {
    const tf = model.sublinearTf ? 1 + Math.log(count) : count;
    const value = tf * model.idf[index];
    vector.set(index, value);
    sumSquares += value * value;
  }

  if (model.norm === 'l2' && sumSquares > 0) {
    const norm = Math.sqrt(sumSquares);
    for (const [index, value] of vector) vector.set(index, value / norm);
  }
  return vector;
}

/** Numerically stable softmax — subtracting the max stops exp() overflowing. */
function softmax(scores) {
  const max = Math.max(...scores);
  const exps = scores.map((s) => Math.exp(s - max));
  const total = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / total);
}

/**
 * @param {string} text
 * @returns {{industry: string, confidence: number, top: Array<{industry: string, p: number}>, covered: boolean}|null}
 *   null when the text contains no known vocabulary at all, which is the honest
 *   answer for gibberish or a language the model was never trained on.
 */
export function predictIndustry(text) {
  const vector = vectorize(text);
  if (!vector) return null;

  const scores = model.classes.map((_, c) => {
    const row = model.coef[c];
    let sum = model.intercept[c];
    for (const [index, value] of vector) sum += row[index] * value;
    return sum;
  });

  const probabilities = softmax(scores);
  const ranked = model.classes
    .map((industry, i) => ({ industry, p: probabilities[i] }))
    .sort((a, b) => b.p - a.p || a.industry.localeCompare(b.industry));

  return {
    industry: ranked[0].industry,
    confidence: ranked[0].p,
    top: ranked.slice(0, 3),
    covered: true
  };
}

/** Confidence below which the engine keeps the lexicon's answer. */
export const MODEL_THRESHOLD = model.threshold;

/** Engine industries the training taxonomies never labelled — lexicon owns these. */
export const UNCOVERED_INDUSTRIES = model.uncoveredIndustries;

export const MODEL_INFO = {
  schema: model.schema,
  algorithm: model.algorithm,
  classes: model.classes,
  terms: model.terms.length,
  threshold: model.threshold,
  accuracy: model.metrics.accuracy,
  macroF1: model.metrics.macroF1,
  baseline: model.metrics.baseline,
  uncoveredIndustries: model.uncoveredIndustries
};

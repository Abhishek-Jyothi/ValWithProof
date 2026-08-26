import { PrototypeGenerator } from '../core/PrototypeGenerator.js';
import { renderPrototypeToHtml } from '../renderers/html/HtmlRenderer.js';
import { recommendPrototype } from '../intelligence/index.js';
import { hash, slug } from '../core/utils.js';

/**
 * ValWithProof — the combined prototype pipeline.
 *
 * Two engines were built separately and, run alone, each is half an answer:
 *
 *   PrototypeGenerator   turns signals into screens, navigation, flows and a
 *                        theme. Deep on UI, silent on everything behind it.
 *   Intelligence engine  says which pages, entities, APIs, integrations and
 *                        events comparable products actually have, with the
 *                        evidence for each. Broad, but produces no UI.
 *
 * This module runs both from one input and merges them into a single artifact:
 * a wireframe you can look at, plus the blueprint underneath it. Nothing is
 * invented in the merge — every added element carries where it came from.
 *
 * Still no LLM, no network, no randomness. Same input, same output.
 */

const generator = new PrototypeGenerator();

// A recommendation weaker than this is reported but not turned into a screen.
// Below ~0.3 the evidence is one distant neighbour, which is not enough to put a
// page in front of a founder as though their product needs it.
const SCREEN_PROMOTION_THRESHOLD = 0.34;

// Recommended pages map onto the generator's archetypes by shape.
const SHAPE_TO_ARCHETYPE = {
  landing: 'marketing', list: 'list', detail: 'detail', form: 'form',
  wizard: 'wizard', dashboard: 'dashboard', settings: 'settings',
  search: 'search', feed: 'feed', calendar: 'calendar', chat: 'chat',
  editor: 'editor', checkout: 'checkout', auth: 'auth', report: 'report'
};

function normalizeKey(value) {
  return slug(String(value || '')).replace(/-+/g, '-');
}

/**
 * Turn a recommended page into a screen the renderer can draw.
 *
 * Deliberately minimal: a header, an empty-state body and a note explaining why
 * the screen exists. A synthesized screen should look unfinished, because it is —
 * it is a gap the template did not cover, not a designed experience.
 */
function synthesizeScreen(recommendation, order) {
  const payload = recommendation.payload || {};
  const shape = SHAPE_TO_ARCHETYPE[payload.shape] ? payload.shape : 'list';
  const why = recommendation.why || {};

  return {
    id: normalizeKey(recommendation.key),
    title: recommendation.label || recommendation.key,
    route: payload.route || `/app/${normalizeKey(recommendation.key)}`,
    shape,
    chrome: payload.public ? 'public' : 'app',
    persona: payload.persona || 'all',
    nav: recommendation.priority === 'core' ? 'primary' : 'secondary',
    public: Boolean(payload.public),
    device: 'all',
    regionOrder: ['header', 'main'],
    mobileOrder: ['header', 'main'],
    regions: {
      header: [{
        type: 'PageHeader',
        props: { title: recommendation.label || recommendation.key, subtitle: 'Suggested by comparable products' },
        key: `${normalizeKey(recommendation.key)}.header.0`
      }],
      main: [{
        type: 'EmptyState',
        props: {
          title: `${recommendation.label || recommendation.key} — not in the ${'template'} baseline`,
          body: why.neighbours?.length
            ? `Products like yours have this: ${why.neighbours.join(', ')}.`
            : 'Added because a rule requires it.'
        },
        key: `${normalizeKey(recommendation.key)}.main.0`
      }]
    },
    meta: {
      goal: `Cover ${recommendation.label || recommendation.key}, which comparable products have but this template does not.`,
      sources: [`intelligence:${why.source || 'evidence'}`],
      injections: [],
      order,
      // The distinguishing mark: this screen came from evidence, not the template.
      origin: 'intelligence',
      confidence: recommendation.confidence,
      why
    }
  };
}

/**
 * Union both engines' entities.
 *
 * The generator emits entity *names* only (`["Booking", "Payment", ...]`) — it
 * knows what exists but not what is in it. The intelligence layer emits fields
 * with types. Merging the two is the whole point: names from the template,
 * columns from comparable products.
 */
function mergeEntities(generated = [], recommended = []) {
  const byKey = new Map();

  for (const entity of generated) {
    const isString = typeof entity === 'string';
    const key = isString ? entity : (entity.id || entity.key || entity.name);
    if (!key) continue;
    byKey.set(key, {
      id: key,
      label: isString ? entity : (entity.label || key),
      fields: isString ? [] : [...(entity.fields || [])],
      relations: isString ? [] : (entity.relations || []),
      origin: 'template'
    });
  }

  for (const rec of recommended) {
    const key = rec.key;
    const fields = rec.payload?.fields || [];
    const existing = byKey.get(key);

    if (!existing) {
      byKey.set(key, {
        id: key,
        label: rec.label || key,
        fields,
        relations: rec.payload?.relations || [],
        origin: 'intelligence',
        confidence: rec.confidence,
        why: rec.why
      });
      continue;
    }

    const seen = new Set((existing.fields || []).map((f) => f.name));
    const added = [];
    for (const field of fields) {
      if (!seen.has(field.name)) {
        added.push({ ...field, origin: 'intelligence' });
        seen.add(field.name);
      }
    }
    existing.fields = [...existing.fields, ...added];
    existing.origin = added.length ? 'template+intelligence' : 'template';
    existing.confidence = rec.confidence;
    existing.why = rec.why;
  }

  return [...byKey.values()];
}

/**
 * @param {object} signals   whatever the NLP layer extracted
 * @param {object} [options]
 * @param {boolean} [options.promoteScreens=true]  turn confident page
 *   recommendations into real screens
 * @param {number}  [options.screenThreshold]      override the promotion bar
 * @param {boolean} [options.acceptInferred=false] let inferred features drive
 *   retrieval as well as be reported
 * @param {boolean} [options.html=false]           also render the HTML preview
 */
export function generateFullPrototype(signals = {}, options = {}) {
  const started = process.hrtime.bigint();
  const threshold = options.screenThreshold ?? SCREEN_PROMOTION_THRESHOLD;

  // ---- 1. the wireframe
  const spec = generator.generate(signals, options);

  // ---- 2. the blueprint, retrieved using the same resolved signals.
  //         featureSources is passed through so a stated feature outweighs one
  //         the normalizer merely implied.
  const intel = recommendPrototype(signals, {
    acceptInferred: options.acceptInferred ?? false,
    featureSources: spec.meta.featureSources
  });

  // ---- 3. promote confident page recommendations the template missed
  const existing = new Set(spec.screens.map((s) => s.id));
  const promoted = [];
  const reported = [];

  for (const page of intel.recommendations.pages) {
    const id = normalizeKey(page.key);
    if (existing.has(id)) continue;
    if (options.promoteScreens === false || page.confidence < threshold) {
      reported.push({ key: page.key, label: page.label, confidence: page.confidence, why: page.why });
      continue;
    }
    promoted.push(synthesizeScreen(page, spec.screens.length + promoted.length));
    existing.add(id);
  }

  const screens = [...spec.screens, ...promoted];

  // ---- 4. merge the layers that overlap, attach the ones that do not
  const entities = mergeEntities(spec.entities, intel.recommendations.entities);

  const blueprint = {
    entities,
    apis: intel.recommendations.apis,
    auth: intel.recommendations.auth,
    payments: intel.recommendations.payments,
    notifications: intel.recommendations.notifications,
    analytics: intel.recommendations.analytics,
    adminPanels: intel.recommendations.adminPanels,
    dashboards: intel.recommendations.dashboards,
    widgets: intel.recommendations.widgets,
    flows: intel.recommendations.flows,
    navigation: intel.recommendations.navigation
  };

  const elapsedMs = Number(process.hrtime.bigint() - started) / 1e6;

  return {
    schema: 'valwithproof/full-prototype@1',
    // Bound to both engines: change either and the id changes.
    buildId: hash({ spec: spec.meta.buildId, intel: intel.buildId, threshold }),
    generatedInMs: Number(elapsedMs.toFixed(1)),

    meta: {
      ...spec.meta,
      specBuildId: spec.meta.buildId,
      intelBuildId: intel.buildId,
      screensFromTemplate: spec.screens.length,
      screensFromIntelligence: promoted.length,
      inferredFeatures: intel.input.inferredFeatures
    },

    theme: spec.theme,
    navigation: spec.navigation,
    screens,
    flows: spec.flows,
    sitemap: spec.sitemap,
    entities,
    blueprint,

    evidence: {
      neighbours: intel.neighbours,
      // Recommendations that were real but not confident enough to become
      // screens. Shown rather than dropped — a founder should see the near-misses.
      suggestedNotAdded: reported,
      coverage: intel.coverage
    },

    trace: [
      ...spec.trace,
      {
        stage: 'intelligence',
        neighbours: intel.neighbours.map((n) => `${n.structureId}@${n.score}`),
        promotedScreens: promoted.map((s) => s.id),
        suggestedNotAdded: reported.map((r) => r.key),
        threshold
      }
    ],

    validation: {
      ...spec.validation,
      warnings: [...(spec.validation.warnings || []), ...intel.coverage.warnings]
    },

    html: options.html ? renderPrototypeToHtml({ ...spec, screens }) : undefined
  };
}

export { renderPrototypeToHtml };

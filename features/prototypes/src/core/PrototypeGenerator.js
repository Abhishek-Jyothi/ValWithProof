import { Normalizer } from '../normalize/Normalizer.js';
import { FeatureRegistry } from '../features/FeatureRegistry.js';
import { RuleEngine, emptyBlueprint } from '../rules/RuleEngine.js';
import { TemplateRegistry } from '../templates/TemplateRegistry.js';
import { ScreenGenerator } from '../screens/ScreenGenerator.js';
import { NavigationGenerator } from '../navigation/NavigationGenerator.js';
import { SitemapGenerator } from '../navigation/SitemapGenerator.js';
import { FlowGenerator } from '../navigation/FlowGenerator.js';
import { ThemeEngine } from '../theme/ThemeEngine.js';
import { IndustryThemeEngine } from '../theme/IndustryThemeEngine.js';
import { CopyEngine } from '../copy/CopyEngine.js';
import { validatePrototype } from '../schema/validate.js';
import { interpolate, unionBy } from './utils.js';

export const SPEC_VERSION = '1.0.0';

/**
 * The Prototype Generator.
 *
 * Deterministic pipeline, no network and no model calls:
 *
 *   signals -> normalize -> rules(pass 1) -> template -> rules(pass 2)
 *           -> screens -> navigation -> flows -> sitemap -> theme -> spec
 *
 * Pass 1 exists to choose a template. Pass 2 re-runs the same rules after the
 * template's default features have been merged in, so rules can react to
 * features the template implies but the founder never said out loud.
 */
export class PrototypeGenerator {
  constructor(options = {}) {
    this.features = options.featureRegistry || new FeatureRegistry(options.extraFeatures || []);
    this.normalizer = options.normalizer || new Normalizer({ featureRegistry: this.features });
    this.rules = options.ruleEngine || new RuleEngine(options.ruleSets || null);
    this.templates = options.templateRegistry || new TemplateRegistry(options.extraTemplates || []);
    this.themes = options.themeEngine || new ThemeEngine(options.extraThemes || {});
    this.industryThemes = options.industryThemeEngine || new IndustryThemeEngine();
  }

  /**
   * @param {object} signals output of the existing ValWithProof NLP extractor
   * @param {object} [buildOptions] { theme, templateId, device, maxScreens }
   * @returns {object} PrototypeSpec
   */
  generate(signals = {}, buildOptions = {}) {
    const started = { stage: [] };

    // 1. Canonicalise the extracted signals.
    let context = this.normalizer.run(signals, buildOptions);
    started.stage.push({ stage: 'normalize', features: context.featureIds, industry: context.industry.key });

    // 2. First rule pass: enough to pick a template.
    const first = this.rules.run(context);

    // 3. Template selection.
    const selection = this.templates.select(context, first.blueprint);
    const template = this.templates.resolve(selection.id);
    started.stage.push({ stage: 'template', chosen: selection.id, reasons: selection.reasons, ranking: selection.ranking });

    // 4. Merge template default features, then re-run rules over the richer context.
    context = this.#applyTemplateDefaults(context, template);
    const { blueprint, trace } = this.rules.run(context, emptyBlueprint());

    // 4b. Thin extraction: keep the prototype small rather than padding it out
    // with template defaults the founder never mentioned.
    if (blueprint.tags.includes('thin-input') && buildOptions.maxScreens === undefined) {
      context = { ...context, options: { ...context.options, maxScreens: Math.min(context.options.maxScreens, 14) } };
    }

    // 5. Vocabulary and copy: everything the UI says comes from here.
    const vocab = this.#resolveVocabulary(template, blueprint, context);
    const scope = { product: { name: context.productName, industry: context.industry.label }, vocab, context };
    const copy = new CopyEngine(scope, context.buildId).build();

    // 6. Screens, then everything derived from screens.
    const screenGenerator = new ScreenGenerator({ featureRegistry: this.features, template, context, blueprint, vocab, copy });
    const screens = screenGenerator.generate();

    const navigation = new NavigationGenerator({ screens, template, blueprint, context, vocab }).generate();
    const flows = new FlowGenerator({ screens, template, blueprint, context }).generate();
    const sitemap = new SitemapGenerator({ screens, navigation, template }).generate();
    const { theme, themeSelection } = this.#theme(context, blueprint, template, buildOptions);

    // 7. Assemble.
    const spec = {
      meta: {
        specVersion: SPEC_VERSION,
        buildId: context.buildId,
        productName: context.productName,
        templateId: template.id,
        templateLabel: template.label,
        templateReasons: selection.reasons,
        industry: context.industry.key,
        industryConfidence: context.industry.confidence,
        // Which evidence won, and what the classifier thought regardless. This is
        // the "proof" half of ValWithProof: an industry call you can audit.
        industrySource: context.industry.source,
        industryDecidedBy: context.industry.decidedBy || context.industry.source,
        industryModel: context.industry.model || null,
        businessModel: context.businessModel.key,
        platform: context.platform.targets,
        device: context.options.device,
        personas: context.personas.map(({ id, label, role, primary }) => ({ id, label, role, primary })),
        features: context.featureIds,
        featureSources: context.features.map(({ id, source }) => ({ id, source })),
        vocabulary: vocab,
        copy,
        tags: blueprint.tags,
        notes: blueprint.notes,
        themeSelection,
        warnings: context.warnings,
        generatedFrom: {
          idea: signals.idea || '',
          problem: signals.problem || '',
          industry: signals.industry || '',
          users: signals.users || [],
          platform: [].concat(signals.platform || []),
          businessModel: signals.businessModel || '',
          coreFeatures: signals.coreFeatures || []
        }
      },
      theme,
      navigation,
      screens,
      flows,
      sitemap,
      entities: this.#entities(template, blueprint, context),
      trace: [...started.stage, ...trace.map((entry) => ({ stage: 'rule', ...entry })), ...screenGenerator.trace, { stage: 'flows', dropped: flows.dropped }]
    };

    spec.validation = validatePrototype(spec);
    return spec;
  }

  /* --------------------------------------------------------------- helpers */

  /**
   * Resolve the theme, preferring the 1,000-theme industry pack.
   *
   * Three ways in, in descending order of authority:
   *
   *   1. `buildOptions.themeId` names a pack theme — the user picked it in the
   *      gallery, so no scoring runs and the choice is recorded as `user`.
   *   2. `buildOptions.theme` names one of the seven original built-ins. Kept
   *      working because it is a published API and specs already reference it.
   *   3. Nothing named — the pack scores the industry's themes and picks.
   *
   * The selection object rides along in `meta` so the Proof tab can show which
   * of the thousand was chosen and what evidence moved it.
   */
  #theme(context, blueprint, template, buildOptions) {
    if (buildOptions.themeId && this.industryThemes.has(buildOptions.themeId)) {
      const theme = this.industryThemes.resolve(buildOptions.themeId, { device: context.options.device });
      const record = this.industryThemes.get(buildOptions.themeId);
      return {
        theme,
        themeSelection: {
          mode: 'user',
          themeId: theme.id,
          industry: record.industry,
          reasons: [{ points: 0, why: 'chosen from the theme gallery' }],
          penalties: [],
          ranking: []
        }
      };
    }

    if (buildOptions.theme) {
      const legacy = this.themes.resolve(buildOptions.theme, buildOptions.themeOverrides || {});
      return { theme: legacy, themeSelection: { mode: 'legacy', themeId: legacy.id, reasons: [], penalties: [], ranking: [] } };
    }

    const picked = this.industryThemes.select(context, blueprint);
    const theme = this.industryThemes.resolve(picked.theme.id, { device: context.options.device });
    return {
      theme,
      themeSelection: {
        mode: 'auto',
        themeId: theme.id,
        industry: picked.csvIndustry.name,
        engineIndustry: picked.csvIndustry.engineIndustry,
        industryDecidedBy: picked.csvIndustry.decidedBy,
        matchedTerms: picked.csvIndustry.matchedTerms,
        industryRanking: picked.csvIndustry.ranking,
        overrodeClassifier: picked.csvIndustry.overrode,
        borrowed: picked.csvIndustry.borrowed,
        reasons: picked.reasons,
        penalties: picked.penalties,
        ranking: picked.ranking,
        // Kept for reference: what the pre-pack pipeline would have chosen.
        supersededLegacyTheme: blueprint.themeId || template.theme || null
      }
    };
  }

  #applyTemplateDefaults(context, template) {
    const features = context.features.slice();
    for (const id of template.defaultFeatures || []) {
      if (features.some((f) => f.id === id)) continue;
      const feature = this.features.get(id);
      if (feature) features.push({ ...feature, source: `template-default:${template.id}` });
    }
    const expanded = this.features.expandDependencies(unionBy(features, 'id'));
    return {
      ...context,
      features: expanded,
      featureIds: expanded.map((f) => f.id),
      featureCategories: unionBy(expanded.map((f) => f.category))
    };
  }

  /** Template vocabulary < rule vocabulary; then resolved twice for nested tokens. */
  #resolveVocabulary(template, blueprint, context) {
    const merged = { ...(template.vocabulary || {}), ...blueprint.vocabulary };
    const scope = { vocab: merged, product: { name: context.productName }, context };
    const once = interpolate(merged, scope);
    return interpolate(once, { ...scope, vocab: once });
  }

  #entities(template, blueprint, context) {
    const fromFeatures = context.features.flatMap((f) => f.entities || []);
    return unionBy([...(template.entities || []), ...blueprint.entities, ...fromFeatures]).sort();
  }
}

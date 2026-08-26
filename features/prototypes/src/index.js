export { PrototypeGenerator, SPEC_VERSION } from './core/PrototypeGenerator.js';
export { Normalizer } from './normalize/Normalizer.js';
export { FeatureRegistry, featureRegistry } from './features/FeatureRegistry.js';
export { RuleEngine, ACTIONS, emptyBlueprint } from './rules/RuleEngine.js';
export { OPERATORS, evaluate, factScope } from './rules/conditions.js';
export { TemplateRegistry, templateRegistry } from './templates/TemplateRegistry.js';
export { ScreenGenerator } from './screens/ScreenGenerator.js';
export { NavigationGenerator } from './navigation/NavigationGenerator.js';
export { SitemapGenerator } from './navigation/SitemapGenerator.js';
export { FlowGenerator } from './navigation/FlowGenerator.js';
export { ThemeEngine, themeEngine } from './theme/ThemeEngine.js';
export { IndustryThemeEngine, industryThemeEngine, THEME_PACK_INFO } from './theme/IndustryThemeEngine.js';
export { CopyEngine } from './copy/CopyEngine.js';
export { validatePrototype } from './schema/validate.js';
export { renderPrototypeToHtml } from './renderers/html/HtmlRenderer.js';

import { PrototypeGenerator } from './core/PrototypeGenerator.js';

const singleton = new PrototypeGenerator();

/** Convenience wrapper: one call from extracted signals to a prototype spec. */
export function generatePrototype(signals, options = {}) {
  return singleton.generate(signals, options);
}

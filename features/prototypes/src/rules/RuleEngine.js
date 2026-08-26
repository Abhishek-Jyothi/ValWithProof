import { evaluate, factScope } from './conditions.js';
import industryRules from './rulesets/industry.rules.json' with { type: 'json' };
import personaRules from './rulesets/persona.rules.json' with { type: 'json' };
import featureRules from './rulesets/feature.rules.json' with { type: 'json' };
import modelRules from './rulesets/model.rules.json' with { type: 'json' };
import { unionBy } from '../core/utils.js';

/** A fresh, empty accumulator. Every action mutates only this object. */
export function emptyBlueprint() {
  return {
    templateCandidates: [],
    themeId: null,
    screens: [],
    injections: [],
    navItems: [],
    entities: [],
    flows: [],
    vocabulary: {},
    personaDashboards: [],
    tags: [],
    notes: []
  };
}

/**
 * Action handlers. Each returns a short human-readable string for the trace,
 * which is what ValWithProof shows the founder as "why your prototype looks
 * like this".
 */
export const ACTIONS = {
  useTemplate(blueprint, action, ruleId) {
    blueprint.templateCandidates.push({ id: action.template, weight: action.weight ?? 100, source: ruleId });
    return `template candidate "${action.template}" (+${action.weight ?? 100})`;
  },
  setTheme(blueprint, action) {
    blueprint.themeId = action.theme;
    return `theme set to "${action.theme}"`;
  },
  addScreen(blueprint, action, ruleId) {
    const screen = typeof action.screen === 'string' ? { id: action.screen } : action.screen;
    blueprint.screens.push({ ...screen, source: ruleId, order: action.order ?? 50 });
    return `screen "${screen.id}" added`;
  },
  addScreens(blueprint, action, ruleId) {
    for (const id of action.screens || []) blueprint.screens.push({ id, source: ruleId, order: action.order ?? 50 });
    return `screens added: ${(action.screens || []).join(', ')}`;
  },
  inject(blueprint, action, ruleId) {
    blueprint.injections.push({
      screen: action.screen,
      region: action.region || 'main',
      component: action.component,
      props: action.props || {},
      order: action.order ?? 50,
      source: ruleId
    });
    return `${action.component} injected into ${action.screen}:${action.region || 'main'}`;
  },
  addNavItem(blueprint, action, ruleId) {
    blueprint.navItems.push({ screen: action.screen, group: action.group || 'primary', label: action.label, persona: action.persona || 'all', order: action.order ?? 50, source: ruleId });
    return `nav item for "${action.screen}" in ${action.group || 'primary'}`;
  },
  addEntity(blueprint, action) {
    for (const entity of [].concat(action.entity || action.entities || [])) blueprint.entities.push(entity);
    return `entities: ${[].concat(action.entity || action.entities || []).join(', ')}`;
  },
  addFlow(blueprint, action, ruleId) {
    blueprint.flows.push({ id: action.id, label: action.label || action.id, steps: action.steps || [], persona: action.persona || 'all', source: ruleId });
    return `flow "${action.id}" added`;
  },
  setVocabulary(blueprint, action) {
    Object.assign(blueprint.vocabulary, action.vocabulary || {});
    return `vocabulary: ${Object.keys(action.vocabulary || {}).join(', ')}`;
  },
  addPersonaDashboard(blueprint, action, ruleId) {
    blueprint.personaDashboards.push({ persona: action.persona, title: action.title, widgets: action.widgets || [], source: ruleId });
    return `dashboard for persona "${action.persona}"`;
  },
  tag(blueprint, action) {
    blueprint.tags.push(action.tag);
    return `tagged "${action.tag}"`;
  },
  note(blueprint, action) {
    blueprint.notes.push(action.message);
    return `note: ${action.message}`;
  }
};

export class RuleEngine {
  constructor(ruleSets = null) {
    this.rules = (ruleSets || [...industryRules, ...personaRules, ...featureRules, ...modelRules])
      .slice()
      .sort((a, b) => (a.priority ?? 50) - (b.priority ?? 50) || a.id.localeCompare(b.id));
  }

  /** Adds rules at runtime (e.g. tenant-specific overrides loaded from Supabase). */
  register(rules) {
    this.rules = [...this.rules, ...rules].sort((a, b) => (a.priority ?? 50) - (b.priority ?? 50) || a.id.localeCompare(b.id));
    return this;
  }

  run(context, blueprint = emptyBlueprint()) {
    const scope = factScope(context);
    const trace = [];
    for (const rule of this.rules) {
      // Rules run low priority first so a high-priority rule's vocabulary and
      // theme win, and later rules can react to tags earlier rules set.
      scope.tags = blueprint.tags;
      scope.themeId = blueprint.themeId;
      scope.templateCandidates = blueprint.templateCandidates.map((c) => c.id);
      let matched = false;
      try {
        matched = evaluate(rule.when, scope);
      } catch (error) {
        trace.push({ rule: rule.id, matched: false, error: error.message });
        continue;
      }
      if (!matched) continue;
      const effects = [];
      for (const action of rule.then || []) {
        const handler = ACTIONS[action.action];
        if (!handler) {
          effects.push(`unknown action "${action.action}" skipped`);
          continue;
        }
        effects.push(handler(blueprint, action, rule.id));
      }
      trace.push({ rule: rule.id, description: rule.description, priority: rule.priority ?? 50, matched: true, effects });
    }
    blueprint.entities = unionBy(blueprint.entities);
    blueprint.tags = unionBy(blueprint.tags);
    return { blueprint, trace };
  }
}

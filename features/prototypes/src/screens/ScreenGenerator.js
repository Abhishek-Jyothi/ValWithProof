import archetypes from './archetypes.json' with { type: 'json' };
import coreScreens from './blueprints/core.screens.json' with { type: 'json' };
import sections from './sections.json' with { type: 'json' };
import { evaluate, factScope } from '../rules/conditions.js';
import { clone, deepMerge, hash, interpolate, slug, titleCase } from '../core/utils.js';

const DEFAULT_SHAPE = 'list';

/** Where each role's dashboard widgets land. */
const PERSONA_HOME = {
  consumer: 'dashboard',
  internal: 'admin',
  provider: 'provider-dashboard',
  organisation: 'team-dashboard'
};
const ALWAYS_KEEP = new Set(['landing', 'login', 'signup', 'dashboard', 'settings', 'profile', 'help', 'notifications', 'admin', 'analytics']);

/** Shape guesses for screen ids that arrive without a definition. */
const ID_SHAPE_HINTS = [
  [/(dashboard|overview|console|home)$/, 'dashboard'],
  [/(detail|profile|summary)$/, 'detail'],
  [/(editor|builder|composer|write)$/, 'editor'],
  [/(calendar|availability|schedule)$/, 'calendar'],
  [/(board|pipeline|dispatch|kitchen)$/, 'board'],
  [/(map|routes)$/, 'map'],
  [/(tracking|track)$/, 'tracker'],
  [/(checkout|payment|billing-checkout)$/, 'checkout'],
  [/(analytics|report|impact|predictions|portfolio)$/, 'report'],
  [/(settings|privacy|branding|billing)$/, 'settings'],
  [/(chat|messages|assistant|inbox)$/, 'chat'],
  [/(gallery|media|photos)$/, 'gallery'],
  [/(feed|announcements)$/, 'feed'],
  [/(quiz|onboarding|wizard|verification|request-service|transfer|booking)$/, 'wizard'],
  [/(form|enquiry|feedback|checklist|donate|intake-form)$/, 'form'],
  [/(lesson|live|call|player)$/, 'player'],
  [/(timeline|care-plan)$/, 'timeline'],
  [/(workspace|playground|consultation|extraction|project-detail)$/, 'split'],
  [/(wallet)$/, 'wallet'],
  [/(table|log|orders|users|invoices|payouts|inventory|transactions|records|documents)$/, 'table'],
  [/(grid|courses|groups|events|properties|templates|prompts|integrations|saved|rewards|pets)$/, 'grid']
];

export class ScreenGenerator {
  constructor({ featureRegistry, template, context, blueprint, vocab, copy }) {
    this.features = featureRegistry;
    this.template = template;
    this.context = context;
    this.blueprint = blueprint;
    this.scope = {
      product: { name: context.productName, industry: context.industry.label },
      vocab,
      copy,
      context
    };
    this.factScope = { ...factScope(context), tags: blueprint.tags };
    this.trace = [];
  }

  generate() {
    const descriptors = this.#collectDescriptors();
    const kept = this.#applyBudget(descriptors);
    const injections = this.#collectInjections(kept);
    return kept.map((descriptor) => this.#buildScreen(descriptor, injections));
  }

  /* ---------------------------------------------------------------- collect */

  #collectDescriptors() {
    const map = new Map();
    const put = (descriptor, source) => {
      if (!descriptor?.id) return;
      const existing = map.get(descriptor.id);
      const merged = deepMerge(existing || {}, descriptor);
      merged.sources = [...(existing?.sources || []), source];
      map.set(descriptor.id, merged);
    };

    for (const screen of this.template.screens || []) put(clone(screen), `template:${this.template.id}`);

    for (const feature of this.context.features) {
      if (feature.screen) put({ ...clone(feature.screen), feature: feature.id }, `feature:${feature.id}`);
      for (const id of feature.extraScreens || []) put(this.#stub(id, { feature: feature.id }), `feature:${feature.id}`);
    }

    for (const screen of this.blueprint.screens || []) {
      const base = screen.shape || screen.title ? clone(screen) : this.#stub(screen.id);
      put({ ...base, ...clone(screen) }, screen.source || 'rule');
    }

    // Persona dashboards fold into the surface that role already has, so a
    // four-persona product does not end up with four near-identical dashboards.
    for (const dashboard of this.blueprint.personaDashboards || []) {
      const id = PERSONA_HOME[dashboard.persona] || `${dashboard.persona}-dashboard`;
      const existing = map.get(id);
      if (existing) {
        put({ id, widgets: [...(existing.widgets || []), ...(dashboard.widgets || [])] }, dashboard.source || 'rule:persona');
        continue;
      }
      put(
        {
          id,
          title: dashboard.title || `${titleCase(dashboard.persona)} dashboard`,
          shape: 'dashboard',
          nav: 'sidebar',
          persona: dashboard.persona,
          widgets: dashboard.widgets,
          order: 21
        },
        dashboard.source || 'rule:persona'
      );
    }

    return [...map.values()].map((descriptor) => this.#finalise(descriptor));
  }

  /** Builds a usable descriptor for a screen id referenced without a definition. */
  #stub(id, extra = {}) {
    const fromTemplate = (this.template.screens || []).find((s) => s.id === id);
    if (fromTemplate) return { ...clone(fromTemplate), ...extra };
    const fromFeature = this.features.all().find((f) => f.screen?.id === id);
    if (fromFeature) return { ...clone(fromFeature.screen), feature: fromFeature.id, ...extra };
    const fromCore = coreScreens[id];
    if (fromCore) return { id, title: titleCase(id), shape: fromCore.shape || DEFAULT_SHAPE, nav: 'secondary', ...extra };
    return { id, title: titleCase(id), shape: this.#guessShape(id), nav: 'secondary', ...extra };
  }

  #guessShape(id) {
    for (const [pattern, shape] of ID_SHAPE_HINTS) if (pattern.test(id)) return shape;
    return DEFAULT_SHAPE;
  }

  #finalise(descriptor) {
    const shape = descriptor.shape || coreScreens[descriptor.id]?.shape || this.#guessShape(descriptor.id);
    const isPublic = descriptor.public ?? coreScreens[descriptor.id]?.public ?? false;
    return {
      ...descriptor,
      shape,
      title: descriptor.title || titleCase(descriptor.id),
      nav: descriptor.nav || 'secondary',
      persona: descriptor.persona || coreScreens[descriptor.id]?.persona || 'all',
      order: descriptor.order ?? 50,
      public: isPublic,
      route: descriptor.route || (isPublic ? `/${slug(descriptor.id)}` : `/app/${slug(descriptor.id)}`)
    };
  }

  /** Keeps the prototype navigable: caps screen count without dropping essentials. */
  #applyBudget(descriptors) {
    const limit = this.context.options.maxScreens;
    const sorted = descriptors.slice().sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
    if (sorted.length <= limit) return sorted;
    // Anything a user flow walks through is load-bearing: dropping it would
    // leave a dead end in the prototype.
    const inFlows = new Set([...(this.template.flows || []), ...(this.blueprint.flows || [])].flatMap((f) => f.steps || []));
    /* Screens backed by something the founder actually asked for outrank
       screens the template merely suggests.

       `archetype` belongs in this list and was the reason a mechanic could be
       detected, turned into features, and still not appear: an archetype
       feature came from a word in the founder's own sentence — "reserve",
       "marketplace", "dashboard" — so its screens are asked-for, not
       suggested. Left out of this set they landed in the optional bucket and
       were the first thing the budget dropped, which is how an idea about
       buying and selling books produced a prototype with no listings in it. */
    const declared = new Set(
      this.context.features
        .filter((f) => ['declared', 'inferred', 'synthesized', 'archetype'].includes(f.source))
        .map((f) => f.id)
    );
    const essential = sorted.filter(
      (s) => ALWAYS_KEEP.has(s.id) || s.id === this.template.mainScreen || inFlows.has(s.id) || (s.feature && declared.has(s.feature))
    );
    const optional = sorted.filter((s) => !essential.includes(s));
    const kept = [...essential, ...optional.slice(0, Math.max(0, limit - essential.length))];
    this.trace.push({ stage: 'budget', dropped: optional.slice(Math.max(0, limit - essential.length)).map((s) => s.id) });
    return kept.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  }

  /* -------------------------------------------------------------- injection */

  /** Resolves alias targets (@all, @main, @detail, @form, @table) to real screen ids. */
  #resolveTargets(target, screens) {
    if (!target) return [];
    if (!target.startsWith('@')) return [target];
    if (target === '@all') return screens.map((s) => s.id);
    if (target === '@main') return [this.template.mainScreen || 'main'];
    const shape = target.slice(1);
    return screens.filter((s) => s.shape === shape).map((s) => s.id);
  }

  #collectInjections(screens) {
    const byScreen = new Map();
    const add = (target, injection, source) => {
      for (const id of this.#resolveTargets(target, screens)) {
        if (!byScreen.has(id)) byScreen.set(id, []);
        byScreen.get(id).push({ ...injection, source });
      }
    };

    for (const feature of this.context.features) {
      for (const injection of feature.inject || []) add(injection.screen, injection, `feature:${feature.id}`);
    }
    for (const injection of this.blueprint.injections || []) add(injection.screen, injection, injection.source || 'rule');
    return byScreen;
  }

  /* ------------------------------------------------------------------ build */

  #buildScreen(rawDescriptor, injections) {
    // Titles carry vocabulary tokens ("Find {{vocab.providerPlural}}"), and
    // nodes reference {{screen.title}}, so the descriptor is resolved first.
    const descriptor = interpolate(rawDescriptor, this.scope);
    const archetype = archetypes[descriptor.shape] || archetypes[DEFAULT_SHAPE];
    const blueprint = coreScreens[descriptor.id] || {};
    const override = (this.template.screenOverrides || {})[descriptor.id] || {};

    let regions = clone(archetype.nodes);

    // 1. Screen blueprint replaces whole regions.
    for (const [region, nodes] of Object.entries(blueprint.regions || {})) regions[region] = clone(nodes);

    // 2. Section-driven marketing screens are assembled from a section list.
    const sectionList = override.sections || descriptor.sections || blueprint.sections;
    if ((blueprint.sectionDriven || descriptor.sectionDriven) && sectionList) {
      regions.main = sectionList.map((name) => clone(sections[name] || { type: name, props: {} }));
    }

    // 3. Widget lists append cards to the main region (persona dashboards use this).
    const widgets = override.widgets || descriptor.widgets;
    if (widgets?.length) {
      regions.main = widgets.map((widget) => (typeof widget === 'string' ? { type: widget, props: {} } : clone(widget)));
    }

    // 4. Explicit region overrides from the template.
    for (const [region, nodes] of Object.entries(override.regions || {})) regions[region] = clone(nodes);

    // 5. Component injection from features and rules.
    const injected = (injections.get(descriptor.id) || []).slice().sort((a, b) => (a.order ?? 50) - (b.order ?? 50));
    const applied = [];
    for (const injection of injected) {
      const region = injection.region || 'main';
      if (!regions[region]) regions[region] = [];
      if (regions[region].some((node) => node.type === injection.component)) continue;
      regions[region].push({ type: injection.component, props: injection.props || {}, injectedBy: injection.source });
      applied.push(`${injection.component}->${region} (${injection.source})`);
    }

    // 6. Conditional pruning, then token interpolation.
    const screenScope = { ...this.scope, screen: descriptor };
    const resolved = {};
    for (const [region, nodes] of Object.entries(regions)) {
      const visible = this.#prune(nodes).map((node, index) => this.#decorate(node, descriptor, region, index));
      if (visible.length) resolved[region] = visible;
    }

    return interpolate(
      {
        id: descriptor.id,
        title: descriptor.title,
        route: descriptor.route,
        shape: descriptor.shape,
        chrome: archetype.chrome || 'app',
        persona: descriptor.persona,
        nav: descriptor.nav,
        public: descriptor.public,
        device: descriptor.device || 'all',
        // Regions an archetype declares but leaves empty still render when a
        // feature injects into them, so order comes from `regions`, not `nodes`.
        regionOrder: (archetype.regions || Object.keys(archetype.nodes)).filter((region) => resolved[region]),
        mobileOrder: (archetype.mobileOrder || archetype.regions || Object.keys(archetype.nodes)).filter((region) => resolved[region]),
        regions: resolved,
        meta: {
          goal: blueprint.meta?.goal || `Primary surface for ${descriptor.title}.`,
          sources: descriptor.sources || [],
          feature: descriptor.feature || null,
          injections: applied
        }
      },
      screenScope
    );
  }

  #prune(nodes) {
    const out = [];
    for (const node of nodes || []) {
      if (node.when && !evaluate(node.when, this.factScope)) continue;
      const copyNode = { ...node };
      delete copyNode.when;
      if (copyNode.children) copyNode.children = this.#prune(copyNode.children);
      out.push(copyNode);
    }
    return out;
  }

  #decorate(node, descriptor, region, index) {
    const decorated = {
      ...node,
      key: `${descriptor.id}.${region}.${index}.${hash(node.type + index)}`,
      props: node.props || {}
    };
    if (decorated.children) {
      decorated.children = decorated.children.map((child, childIndex) => this.#decorate(child, descriptor, `${region}.${index}`, childIndex));
    }
    return decorated;
  }
}

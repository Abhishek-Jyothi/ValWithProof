import coreFeatures from './feature-map.core.json' with { type: 'json' };
import domainFeatures from './feature-map.domain.json' with { type: 'json' };
import implications from './implications.json' with { type: 'json' };
import { slug, titleCase, unionBy } from '../core/utils.js';

/**
 * The Feature Mapping Engine.
 *
 * One place that answers: "given the word the founder used, what should the
 * prototype actually contain?" Every entry maps a feature to screens,
 * component injections, entities and flow steps. Adding a feature is a JSON
 * edit; no engine code changes.
 */
export class FeatureRegistry {
  constructor(extraFeatures = []) {
    this.list = unionBy([...coreFeatures, ...domainFeatures, ...extraFeatures], 'id');
    this.byId = new Map(this.list.map((f) => [f.id, Object.freeze(f)]));
    this.aliasIndex = new Map();
    for (const feature of this.list) {
      const terms = [feature.id, feature.label, ...(feature.aliases || [])];
      for (const term of terms) {
        const key = this.#key(term);
        if (!this.aliasIndex.has(key)) this.aliasIndex.set(key, feature.id);
      }
    }
    // Longest aliases first so "live chat support" wins over "chat".
    this.scanTerms = [...this.aliasIndex.entries()]
      .map(([term, id]) => ({ term, id, length: term.length }))
      .sort((a, b) => b.length - a.length || a.term.localeCompare(b.term));
  }

  #key(term) {
    return String(term).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  get(id) {
    return this.byId.get(id) || null;
  }

  all() {
    return this.list;
  }

  categories() {
    return implications.categoryLabels;
  }

  /** Exact / alias match for a single extracted feature phrase. */
  resolve(raw) {
    const key = this.#key(raw);
    if (!key) return null;
    if (this.aliasIndex.has(key)) return this.get(this.aliasIndex.get(key));
    // Contained-phrase match: "in-app chat for doctors" -> chat
    for (const candidate of this.scanTerms) {
      if (candidate.term.length < 4) continue;
      if (key.includes(candidate.term)) return this.get(candidate.id);
    }
    return null;
  }

  /** Free-text sweep over the idea + problem statement. */
  scan(text) {
    const haystack = this.#key(text);
    if (!haystack) return [];
    const found = [];
    for (const candidate of this.scanTerms) {
      if (candidate.term.length < 5) continue;
      if (haystack.includes(candidate.term) && !found.some((f) => f.id === candidate.id)) {
        found.push(this.get(candidate.id));
      }
    }
    return found;
  }

  /**
   * Unknown feature -> still produce something useful and deterministic:
   * a generic list screen named after the phrase the founder used.
   */
  synthesize(raw) {
    const id = slug(raw) || 'custom-feature';
    const label = titleCase(raw);
    return {
      id,
      label,
      category: 'custom',
      aliases: [raw],
      synthetic: true,
      source: 'synthesized',
      screen: { id, title: label, shape: 'list', nav: 'secondary' },
      entities: [titleCase(raw).replace(/\s+/g, '')]
    };
  }

  impliedByModel(businessModelKey) {
    return implications.businessModel[businessModelKey] || [];
  }

  impliedByPlatform(platformKey) {
    return implications.platform[platformKey] || [];
  }

  /**
   * The features a product archetype implies.
   *
   * A template is a starting point, not the whole answer. "Reserve a table at
   * restaurants" resolves to the food vertical — correctly, it is a restaurant
   * product — and the food template has a menu, a cart and a rider tracker in
   * it, none of which this product has. What it does have is a reservation
   * flow, and nothing in the pipeline was adding one, because the word
   * "reserve" only ever competed for the template and then lost.
   *
   * So the mechanic adds capability instead of fighting over the base. The
   * founder said "reserve"; the prototype gets booking, availability and
   * rescheduling screens on top of whichever template the vertical chose. That
   * is a better answer than either template alone in every mixed case, and
   * mixed is what most real ideas are.
   */
  impliedByArchetype(archetypeKey) {
    return implications.archetype?.[archetypeKey] || [];
  }

  /** Pulls in `requires` chains so injected components never target missing screens. */
  expandDependencies(features, depth = 0) {
    if (depth > 6) return features;
    const added = [];
    for (const feature of features) {
      for (const dependency of feature.requires || []) {
        if (!features.some((f) => f.id === dependency) && !added.some((f) => f.id === dependency)) {
          const resolved = this.get(dependency);
          if (resolved) added.push({ ...resolved, source: `required-by:${feature.id}` });
        }
      }
    }
    if (!added.length) return features;
    return this.expandDependencies([...features, ...added], depth + 1);
  }
}

export const featureRegistry = new FeatureRegistry();

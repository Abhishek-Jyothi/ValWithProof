import base from './base.template.json' with { type: 'json' };
import saasDashboard from './saas-dashboard.template.json' with { type: 'json' };
import marketplace from './marketplace.template.json' with { type: 'json' };
import socialNetwork from './social-network.template.json' with { type: 'json' };
import healthcare from './healthcare.template.json' with { type: 'json' };
import education from './education.template.json' with { type: 'json' };
import foodDelivery from './food-delivery.template.json' with { type: 'json' };
import ecommerce from './ecommerce.template.json' with { type: 'json' };
import finance from './finance.template.json' with { type: 'json' };
import aiTool from './ai-tool.template.json' with { type: 'json' };
import booking from './booking.template.json' with { type: 'json' };
import onDemand from './on-demand.template.json' with { type: 'json' };
import { clone, deepMerge, unionBy } from '../core/utils.js';

const BUILT_IN = [base, saasDashboard, marketplace, socialNetwork, healthcare, education, foodDelivery, ecommerce, finance, aiTool, booking, onDemand];

/**
 * Holds the 11 concrete templates plus the abstract base they inherit from.
 * Templates are data, so a new vertical is a new JSON file - no code change.
 */
export class TemplateRegistry {
  constructor(extra = []) {
    this.raw = new Map([...BUILT_IN, ...extra].map((t) => [t.id, t]));
    this.cache = new Map();
  }

  ids() {
    return [...this.raw.keys()].filter((id) => !this.raw.get(id).abstract);
  }

  /** Resolves `extends` chains: base screens are merged with template screens by id. */
  resolve(id, depth = 0) {
    if (this.cache.has(id)) return this.cache.get(id);
    const template = this.raw.get(id);
    if (!template) throw new Error(`Unknown template: ${id}`);
    if (!template.extends || depth > 5) {
      const flat = clone(template);
      this.cache.set(id, flat);
      return flat;
    }

    const parent = this.resolve(template.extends, depth + 1);
    const merged = deepMerge(parent, { ...clone(template), screens: undefined, navigation: undefined, flows: undefined, screenOverrides: undefined });

    // Screens: child wins per id, order preserved by `order` field later.
    const screenMap = new Map((parent.screens || []).map((s) => [s.id, s]));
    for (const screen of template.screens || []) {
      screenMap.set(screen.id, deepMerge(screenMap.get(screen.id) || {}, screen));
    }
    // A template that names its own main screen does not also inherit the
    // generic `main` placeholder from base.
    if (merged.mainScreen && merged.mainScreen !== 'main') screenMap.delete('main');
    merged.screens = [...screenMap.values()];

    // Navigation: child groups replace parent groups wholesale, unlisted groups inherited.
    merged.navigation = { ...clone(parent.navigation || {}), ...clone(template.navigation || {}) };

    // Flows: union by id, child wins.
    merged.flows = unionBy([...(template.flows || []), ...(parent.flows || [])], 'id');

    merged.screenOverrides = deepMerge(parent.screenOverrides || {}, template.screenOverrides || {});
    merged.abstract = false;
    merged.inheritsFrom = template.extends;
    this.cache.set(id, merged);
    return merged;
  }

  /**
   * Deterministic scoring used when no rule pinned a template.
   * Industry match dominates; features and keywords break ties.
   */
  score(context) {
    const text = [context.idea, context.problem].join(' ').toLowerCase();
    const results = [];
    for (const id of this.ids()) {
      const template = this.raw.get(id);
      const match = template.match || {};
      const reasons = [];
      let score = 0;

      if (context.industry?.key && (match.industries || []).includes(context.industry.key)) {
        score += 60;
        reasons.push(`industry:${context.industry.key}`);
      }

      /* ── the mechanic, weighed against the market ─────────────────────────
         An industry match alone used to decide this outright at 60 points,
         and that is how "reserve a table at a restaurant and manage waitlists"
         became a food-DELIVERY app: the vertical is food, the food template
         claims food, nothing else was consulted, and the founder got a
         prototype with a menu, a cart and a rider tracker for a product whose
         entire point is a seating chart.

         Each template now declares which mechanics it natively covers —
         screens it actually has, not markets it serves. The healthcare
         template has appointment booking in it, so healthcare-plus-booking is
         still healthcare. The food template has no reservations, so
         food-plus-booking is not food.

         The bonus is scaled by how sure we are of the mechanic, and the
         penalty applies only to templates that declared coverage and do not
         have it — a template with no `archetypes` at all is not making a claim
         either way and is left alone. 44 and −26 are set so that a confident
         mechanic can overturn an industry match (60 + −26 = 34 against
         0 + 44 = 44) while a hedged one cannot. */
      const archetype = context.archetype?.key;
      const declared = match.archetypes || [];
      if (archetype && declared.length) {
        const sureness = Number(context.archetype?.confidence ?? 0.5);
        if (declared.includes(archetype)) {
          const bonus = Math.round(44 * sureness);
          score += bonus;
          reasons.push(`archetype:${archetype}+${bonus}`);
        } else {
          const penalty = Math.round(26 * sureness);
          score -= penalty;
          reasons.push(`archetype-miss:${archetype}-${penalty}`);
        }
      }
      if (context.businessModel?.key && (match.businessModels || []).includes(context.businessModel.key)) {
        score += 12;
        reasons.push(`model:${context.businessModel.key}`);
      }
      for (const feature of match.features || []) {
        if (context.featureIds?.includes(feature)) {
          score += 8;
          reasons.push(`feature:${feature}`);
        }
      }
      for (const keyword of match.keywords || []) {
        if (text.includes(keyword)) {
          score += 4;
          reasons.push(`keyword:${keyword}`);
        }
      }
      results.push({ id, score, reasons });
    }
    return results.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  }

  /** Picks the winning template and explains the choice. */
  select(context, blueprint) {
    const explicit = context.options?.templateId;
    if (explicit && this.raw.has(explicit)) {
      return { id: explicit, score: Infinity, reasons: ['explicit-override'], ranking: [] };
    }

    const ruleWeights = new Map();
    for (const candidate of blueprint.templateCandidates || []) {
      ruleWeights.set(candidate.id, (ruleWeights.get(candidate.id) || 0) + candidate.weight);
    }

    const ranking = this.score(context).map((entry) => {
      const boost = ruleWeights.get(entry.id) || 0;
      return { ...entry, ruleBoost: boost, total: entry.score + boost, reasons: boost ? [...entry.reasons, `rule-boost:+${boost}`] : entry.reasons };
    });
    ranking.sort((a, b) => b.total - a.total || a.id.localeCompare(b.id));

    const winner = ranking[0];
    if (!winner || winner.total === 0) {
      return { id: 'saas-dashboard', score: 0, reasons: ['fallback:no-signal'], ranking };
    }
    return { id: winner.id, score: winner.total, reasons: winner.reasons, ranking: ranking.slice(0, 5) };
  }
}

export const templateRegistry = new TemplateRegistry();

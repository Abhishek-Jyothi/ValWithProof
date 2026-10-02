/**
 * The orchestrator. Idea in, structured recommendation out.
 *
 *   idea
 *     -> extract features            (LLM constrained to the enum + rules)
 *     -> map features to candidates  (capability index over the catalogue)
 *     -> rank candidates             (deterministic, weighted, explainable)
 *     -> explain and offer alternatives
 *     -> cost, stack, roadmap
 *
 * The invariant that matters: every API in the response was read out of the
 * catalogue. Not one is produced by a model. If the catalogue has no entry for
 * a capability, the response says so instead of filling the gap.
 */
import { randomUUID } from 'node:crypto';

import {
  CAPABILITY_LABELS,
  type ApiRecord,
  type CapabilityId,
  type ExtractedFeature,
  type Recommendation,
  type RecommendationRequest,
  type RecommendationResponse,
  type RecommendedApi,
} from '@vwp/shared';

import { config } from '../config.js';
import { logger } from '../lib/logger.js';
import { getRepo } from '../repo/index.js';
import { estimateCost } from './cost.js';
import { explainAll, explanationKey, type ExplainInput } from './explain.js';
import { extractFeatures } from './extract.js';
import { llmAvailable } from './llm.js';
import { explainRuledOut, rankForCapability, type RankedApi, type RankingContext } from './rank.js';
import { buildRoadmap, recommendStack } from './stack.js';

/**
 * A feature is asked for when the idea's own words triggered it, strongly
 * enough to be more than one generic word ("save", "history", "profile"), or
 * when the founder added it by hand.
 */
const MIN_CONFIDENCE_FOR_MENTIONED = 0.6;
function isAskedFor(f: ExtractedFeature): boolean {
  if (f.reason === 'Added by you.') return true;
  return f.evidence !== null && f.confidence >= MIN_CONFIDENCE_FOR_MENTIONED;
}

/** How many alternatives to return per feature. */
const ALTERNATIVES = 3;
/** Ruled-out entries shown beneath the alternatives. */
const RULED_OUT = 3;
/** Features below this confidence are extracted but not turned into cards. */
const MIN_CONFIDENCE_FOR_CARD = 0.34;

export async function recommend(
  request: RecommendationRequest,
): Promise<RecommendationResponse> {
  const started = Date.now();
  const repo = getRepo();

  const catalogue = await repo.listAll();
  const byCapability = indexByCapability(catalogue);

  const extraction = await extractFeatures(request);
  const warnings = [...extraction.warnings];

  const stage = request.stage ?? 'mvp';
  const budget = request.budget ?? 'balanced';
  const region = request.region ?? extraction.detectedRegion;
  const languages =
    request.preferredLanguages?.length
      ? request.preferredLanguages
      : ['TypeScript', 'JavaScript', 'React'];

  const mentioned = findMentionedProviders(request.idea, catalogue);

  // Only what the founder's text actually asks for becomes a card (2 Oct
  // 2026). Baseline plumbing ("every product needs a database") and features
  // implied by another feature used to become cards too, so database, auth and
  // hosting appeared on every idea and Supabase won them every time, whatever
  // was typed. They are still extracted and listed; they just are not
  // recommended unless the text mentions them.
  const cardWorthy = extraction.features.filter(
    (f) => f.confidence >= MIN_CONFIDENCE_FOR_CARD && isAskedFor(f),
  );
  if (cardWorthy.length === 0) {
    warnings.push(
      'Nothing in the text maps to a feature we can recommend an API for yet. Describe what the product does — payments, video calls, maps, uploads, chat — and the matching APIs appear.',
    );
  }

  // Ranking happens in dependency order so that consolidation bonuses can see
  // earlier decisions. Picking Supabase for the database should make Supabase
  // Auth genuinely more attractive for auth, and that only works if database
  // is decided first.
  const ordered = orderForRanking(cardWorthy);

  const alreadyChosen = new Set<string>();
  const winners = new Map<string, RankedApi>();
  const staged: {
    feature: ExtractedFeature;
    ranked: RankedApi[];
  }[] = [];

  for (const feature of ordered) {
    const candidates = byCapability.get(feature.capability) ?? [];
    if (candidates.length === 0) {
      warnings.push(
        `No API in the catalogue covers "${feature.label}". Nothing was recommended for it rather than guessing.`,
      );
      continue;
    }

    const ctx: RankingContext = {
      capability: feature.capability,
      stage,
      budget,
      preferredLanguages: languages,
      region,
      audience: extraction.audience,
      isMobile: extraction.isMobile,
      alreadyChosen,
      mentioned,
    };

    const ranked = rankForCapability(candidates, ctx);
    const winner = ranked[0];
    if (!winner) continue;

    alreadyChosen.add(winner.api.slug);
    winners.set(feature.capability, winner);
    staged.push({ feature, ranked });
  }

  // One model call for every explanation in the response.
  const noun = projectNoun(request.idea);
  const explainInputs: ExplainInput[] = staged.map(({ feature, ranked }) => ({
    idea: request.idea,
    capability: feature.capability,
    capabilityLabel: feature.label,
    projectNoun: noun,
    evidence: feature.evidence,
    winner: ranked[0]!,
    runnersUp: ranked.slice(1, 1 + ALTERNATIVES),
  }));

  const explanations = await explainAll(request.idea, explainInputs);

  const recommendations: Recommendation[] = staged.map(({ feature, ranked }) => {
    const winner = ranked[0]!;
    const alternatives = ranked.slice(1, 1 + ALTERNATIVES);
    const ruledOut = ranked
      .slice(1 + ALTERNATIVES, 1 + ALTERNATIVES + RULED_OUT)
      .map((loser) => explainRuledOut(winner, loser));

    return {
      feature: feature.label,
      capability: feature.capability,
      priority: feature.priority,
      confidence: feature.confidence,
      recommended: toRecommended(winner, feature.capability, explanations),
      alternatives: alternatives.map((alt) => toRecommended(alt, feature.capability, explanations)),
      ruledOut,
    };
  });

  // Cards come back in priority order, which is not the order they were ranked
  // in. Nobody wants "Caching" above "Payments" because caching was decided
  // first.
  recommendations.sort(byPriorityThenConfidence);

  const expectedUsers = request.expectedUsers ?? defaultUsersFor(stage);
  const costEstimate = estimateCost({
    expectedUsers,
    selections: staged.map((s) => ({ capability: s.feature.capability, ranked: s.ranked[0]! })),
  });

  const stack = recommendStack({
    audience: extraction.audience,
    isMobile: extraction.isMobile,
    stage,
    region,
    winners,
  });

  const roadmap = buildRoadmap(winners);
  const durationMs = Date.now() - started;

  const response: RecommendationResponse = {
    requestId: randomUUID(),
    idea: request.idea.trim(),
    generatedAt: new Date().toISOString(),
    features: extraction.features.map((f) => f.label),
    extracted: extraction.features,
    recommendations,
    costEstimate,
    stack,
    roadmap,
    meta: {
      catalogueSize: catalogue.length,
      llmUsed: llmAvailable(),
      extractionSource: extraction.source,
      explanationSource: explanations.source,
      durationMs,
      cached: false,
      warnings,
    },
  };

  if (config.logRequests) {
    void repo
      .logRecommendation({
        idea: request.idea,
        stage,
        region: region ?? undefined,
        expectedUsers,
        features: response.features,
        recommendedSlugs: recommendations.map((r) => r.recommended.slug),
        llmUsed: llmAvailable(),
        durationMs,
      })
      .catch((error) => logger.warn({ error }, 'recommendation logging failed'));
  }

  return response;
}

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

function indexByCapability(catalogue: ApiRecord[]): Map<CapabilityId, ApiRecord[]> {
  const index = new Map<CapabilityId, ApiRecord[]>();
  for (const api of catalogue) {
    for (const capability of api.capabilities) {
      const list = index.get(capability);
      if (list) list.push(api);
      else index.set(capability, [api]);
    }
  }
  return index;
}

function toRecommended(
  ranked: RankedApi,
  capability: CapabilityId,
  explanations: {
    why: Map<string, string>;
    purpose: Map<string, string>;
    source: string;
    purposeSource: string;
  },
): RecommendedApi {
  // Keyed by capability *and* slug: one vendor can win several capabilities,
  // and each card must explain the capability it is actually on.
  const key = explanationKey(capability, ranked.api.slug);
  return {
    ...ranked.api,
    score: ranked.score,
    signals: ranked.signals,
    why: explanations.why.get(key) ?? ranked.api.bestFor,
    whyGenerated: explanations.source === 'llm',
    purpose: explanations.purpose.get(key) ?? ranked.api.description,
    purposeGenerated: explanations.purposeSource === 'llm',
  };
}

/**
 * How to name the user's product inside a sentence.
 *
 * A short idea is already a noun phrase - "Food Delivery App" becomes "food
 * delivery app" and reads correctly in "your food delivery app needs...". A
 * long idea is a description, not a name, and splicing it into a sentence
 * produces nonsense, so it falls back to the neutral word. Guessing a shorter
 * name out of a paragraph is the kind of cleverness that fails loudly on the
 * one input nobody tested.
 */
function projectNoun(idea: string): string {
  const cleaned = idea.trim().replace(/[.!?]+$/, '').replace(/\s+/g, ' ');
  const words = cleaned.split(' ');

  if (words.length === 0 || words.length > 6 || cleaned.length > 48) return 'project';
  // A sentence, not a title: "I want to build a shop for..." names nothing.
  if (/^(i|we|a|an|the|this|it|building|build|create|make|need|looking)\b/i.test(cleaned)) {
    return 'project';
  }
  return cleaned.toLowerCase();
}

/**
 * Foundational capabilities are ranked first so later ones can consolidate
 * onto them. This is ordering for the *engine*, not for display.
 */
const RANKING_ORDER: CapabilityId[] = [
  'database', 'hosting', 'auth', 'storage', 'file_upload', 'llm',
  'payments', 'subscriptions', 'email',
];

function orderForRanking(features: ExtractedFeature[]): ExtractedFeature[] {
  const rank = (f: ExtractedFeature): number => {
    const i = RANKING_ORDER.indexOf(f.capability);
    return i === -1 ? RANKING_ORDER.length : i;
  };
  return [...features].sort((a, b) => rank(a) - rank(b) || b.confidence - a.confidence);
}

const PRIORITY_RANK = { core: 0, supporting: 1, optional: 2 } as const;

function byPriorityThenConfidence(a: Recommendation, b: Recommendation): number {
  return (
    PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
    b.confidence - a.confidence ||
    b.recommended.score - a.recommended.score
  );
}

/**
 * "We already use Firebase" is a constraint, not a preference to be overruled.
 * Matching is whole-word so "Render" in "render the page" does not count.
 */
function findMentionedProviders(idea: string, catalogue: ApiRecord[]): Set<string> {
  const hay = ` ${idea.toLowerCase().replace(/[^a-z0-9.\s-]/g, ' ').replace(/\s+/g, ' ')} `;
  const found = new Set<string>();
  for (const api of catalogue) {
    const name = api.name.toLowerCase();
    // Skip names that are ordinary English words on their own.
    if (name.length < 5) continue;
    if (hay.includes(` ${name} `)) found.add(api.slug);
  }
  return found;
}

function defaultUsersFor(stage: string): number {
  switch (stage) {
    case 'prototype':
      return 100;
    case 'growth':
      return 10_000;
    case 'scale':
      return 100_000;
    default:
      return 1_000;
  }
}

export const CAPABILITY_LABEL_LOOKUP = CAPABILITY_LABELS;

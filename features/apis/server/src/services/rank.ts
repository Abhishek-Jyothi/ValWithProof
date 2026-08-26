/**
 * Step 3: score every candidate API for one capability, 0-100.
 *
 * The score is a weighted sum of eight signals, and every signal returns the
 * sentence that justifies it. That is not decoration - it is the difference
 * between a card that says "Stripe, 97" and one a founder can argue with. The
 * frontend renders these directly, and `verify` asserts that the published
 * score equals the arithmetic of its own parts.
 *
 * Three properties this deliberately has:
 *
 *   Deterministic. Same catalogue plus same request always gives the same
 *   ranking. No model, no randomness, no time dependence.
 *
 *   Context sensitive. Weights shift with project stage and budget: a
 *   prototype should not be told to adopt the most scalable option, and a
 *   product billing Indian customers should not be handed a processor that
 *   cannot take UPI.
 *
 *   Auditable. Change a weight in one place and every explanation updates with
 *   it, because the prose is generated from the same numbers.
 */
import type {
  ApiRecord,
  BudgetPreference,
  CapabilityId,
  Difficulty,
  ProjectStage,
  ScoreSignal,
} from '@vwp/shared';

import { CAPABILITY_STRENGTH } from '../domain/capabilityStrength.js';

export interface RankingContext {
  capability: CapabilityId;
  stage: ProjectStage;
  budget: BudgetPreference;
  preferredLanguages: string[];
  region: string | null;
  audience: 'b2b' | 'b2c' | 'mixed';
  isMobile: boolean;
  /** Slugs already chosen for other capabilities, for consolidation bonuses. */
  alreadyChosen: Set<string>;
  /** Providers named in the idea itself ("we already use Firebase"). */
  mentioned: Set<string>;
}

export interface RankedApi {
  api: ApiRecord;
  score: number;
  signals: ScoreSignal[];
}

/**
 * Signal weights per project stage.
 *
 * A prototype cares that it is free and fast to wire up. A product at scale
 * cares that it stays up and keeps working at ten times the volume. Using one
 * weight set for both is how recommendation engines end up telling a student
 * with no users to adopt Kubernetes.
 */
const STAGE_WEIGHTS: Record<ProjectStage, Record<string, number>> = {
  prototype: {
    fit: 0.24, ease: 0.20, pricing: 0.18, documentation: 0.13,
    popularity: 0.09, sdk: 0.08, reliability: 0.05, scalability: 0.03,
  },
  mvp: {
    fit: 0.24, ease: 0.16, pricing: 0.14, documentation: 0.12,
    popularity: 0.11, sdk: 0.08, reliability: 0.09, scalability: 0.06,
  },
  growth: {
    fit: 0.22, ease: 0.10, pricing: 0.11, documentation: 0.11,
    popularity: 0.12, sdk: 0.07, reliability: 0.15, scalability: 0.12,
  },
  scale: {
    fit: 0.20, ease: 0.06, pricing: 0.10, documentation: 0.10,
    popularity: 0.12, sdk: 0.06, reliability: 0.19, scalability: 0.17,
  },
};

const BUDGET_MULTIPLIER: Record<BudgetPreference, { pricing: number; reliability: number }> = {
  free_first: { pricing: 1.7, reliability: 0.75 },
  balanced: { pricing: 1.0, reliability: 1.0 },
  performance_first: { pricing: 0.5, reliability: 1.35 },
};

const DIFFICULTY_SCORE: Record<Difficulty, number> = {
  Easy: 100,
  Moderate: 68,
  Advanced: 38,
};

/** Free tiers are worth more the earlier you are. */
function pricingScore(api: ApiRecord, stage: ProjectStage): { value: number; detail: string } {
  const model = api.pricingModel;
  const hasFree = Boolean(api.freeTier) && !/no free tier|trial/i.test(api.freeTier ?? '');

  let base: number;
  if (model === 'Free' || model === 'Open Source') base = 100;
  else if (model === 'Free Tier' || model === 'Free + Usage' || model === 'Freemium') base = hasFree ? 86 : 70;
  else if (model === 'Usage Based') base = 64;
  else base = 46; // Subscription: a fixed bill before the first user

  if ((stage === 'prototype' || stage === 'mvp') && !hasFree) base -= 14;
  if (stage === 'scale' && model === 'Usage Based') base += 6;

  const value = clamp(base);
  const detail = api.freeTier
    ? `${model} — free tier: ${api.freeTier}.`
    : `${model}. No meaningful free tier, so this costs money from day one.`;
  return { value, detail };
}

/**
 * How central this capability is to the product, not merely whether it is
 * offered. This is what stops the widest provider winning every category it
 * happens to touch.
 */
function fitScore(
  api: ApiRecord,
  ctx: RankingContext,
): { value: number; detail: string } {
  const strength = CAPABILITY_STRENGTH[api.slug]?.[ctx.capability] ?? 1.0;
  let value = 55 + strength * 45;
  const notes: string[] = [];

  if (strength >= 0.95) notes.push('this is the product’s core job');
  else if (strength >= 0.7) notes.push('a well-supported secondary capability');
  else notes.push('offered, but not what this provider is built for');

  if (ctx.audience === 'b2b' && api.tags.includes('enterprise')) {
    value += 6;
    notes.push('carries the enterprise features B2B buyers ask for');
  }
  if (ctx.isMobile && api.tags.includes('mobile')) {
    value += 8;
    notes.push('strong mobile SDKs');
  }

  return { value: clamp(value), detail: capitalise(notes.join('; ')) + '.' };
}

function sdkScore(
  api: ApiRecord,
  languages: string[],
): { value: number; detail: string } {
  if (api.sdkLanguages.length === 0) {
    return { value: 40, detail: 'No official SDK; you would call the REST API directly.' };
  }
  const owned = api.sdkLanguages.map((l) => l.toLowerCase());
  const wanted = languages.map((l) => l.toLowerCase());
  const matches = wanted.filter((w) => owned.some((o) => o.includes(w) || w.includes(o)));

  if (matches.length === 0) {
    return {
      value: 52,
      detail: `SDKs for ${api.sdkLanguages.slice(0, 4).join(', ')}, but none for your stack.`,
    };
  }
  const value = clamp(70 + (matches.length / Math.max(1, wanted.length)) * 30);
  return {
    value,
    detail: `Official SDK for ${matches.join(', ')}${api.installCommand ? ` — ${api.installCommand}` : ''}.`,
  };
}

const clamp = (n: number, lo = 0, hi = 100): number => Math.max(lo, Math.min(hi, n));
const capitalise = (s: string): string => (s ? s[0]!.toUpperCase() + s.slice(1) : s);

export function scoreApi(api: ApiRecord, ctx: RankingContext): RankedApi {
  const weights = { ...STAGE_WEIGHTS[ctx.stage] };
  const multiplier = BUDGET_MULTIPLIER[ctx.budget];
  weights.pricing = (weights.pricing ?? 0) * multiplier.pricing;
  weights.reliability = (weights.reliability ?? 0) * multiplier.reliability;

  // Renormalise so the total is still 1 after the budget adjustment, otherwise
  // a "free first" request would inflate every score rather than reorder them.
  const totalWeight = Object.values(weights).reduce((a, b) => a + b, 0);
  for (const key of Object.keys(weights)) weights[key] = weights[key]! / totalWeight;

  const fit = fitScore(api, ctx);
  const pricing = pricingScore(api, ctx.stage);
  const sdk = sdkScore(api, ctx.preferredLanguages);

  const parts: { key: string; label: string; value: number; detail: string }[] = [
    { key: 'fit', label: 'Fit for this feature', value: fit.value, detail: fit.detail },
    {
      key: 'ease',
      label: 'Ease of integration',
      value: DIFFICULTY_SCORE[api.difficulty],
      detail: `${api.difficulty} to integrate.`,
    },
    { key: 'pricing', label: 'Pricing fit', value: pricing.value, detail: pricing.detail },
    {
      key: 'documentation',
      label: 'Documentation quality',
      value: api.documentationScore,
      detail: `Documentation rated ${api.documentationScore}/100.`,
    },
    {
      key: 'popularity',
      label: 'Popularity',
      value: api.popularityScore,
      detail: `Adoption rated ${api.popularityScore}/100 — how likely your next hire has used it.`,
    },
    { key: 'sdk', label: 'SDK availability', value: sdk.value, detail: sdk.detail },
    {
      key: 'reliability',
      label: 'Reliability',
      value: api.reliabilityScore,
      detail: `Track record rated ${api.reliabilityScore}/100.`,
    },
    {
      key: 'scalability',
      label: 'Scalability',
      value: api.scalabilityScore,
      detail: `Headroom rated ${api.scalabilityScore}/100.`,
    },
  ];

  let score = parts.reduce((sum, part) => sum + part.value * (weights[part.key] ?? 0), 0);

  const signals: ScoreSignal[] = parts.map((part) => ({
    key: part.key,
    label: part.label,
    value: Math.round(part.value),
    weight: Math.round((weights[part.key] ?? 0) * 100) / 100,
    detail: part.detail,
  }));

  // Contextual adjustments sit outside the weighted sum because they are
  // reasons to prefer a choice, not qualities of the API in isolation.
  const bonuses: ScoreSignal[] = [];

  /**
   * Regional fit deliberately sits outside the weighted sum.
   *
   * Inside it, this was worth about three points and a global incumbent with
   * high scores everywhere still beat the local provider - which is the wrong
   * answer, not a close one. A processor that cannot accept UPI is not a
   * slightly worse choice for an Indian product; it is unusable. Modelling
   * that as a large, visible adjustment is both more honest and easier to
   * argue with than burying it in a weight.
   */
  if (ctx.region && api.regions.length > 0) {
    const matches = api.regions.includes(ctx.region);
    const delta = matches ? 16 : -14;
    score += delta;
    bonuses.push({
      key: 'region',
      label: matches ? `Built for ${ctx.region}` : `Not focused on ${ctx.region}`,
      value: matches ? 100 : 0,
      weight: 0,
      detail: matches
        ? `+${delta}: this provider is specifically strong in ${ctx.region}, which is your stated market.`
        : `${delta}: optimised for ${api.regions.join(', ')} rather than ${ctx.region}. Check it supports local payment rails and compliance before committing.`,
    });
  }

  if (ctx.alreadyChosen.has(api.slug)) {
    const bonus = 6;
    score += bonus;
    bonuses.push({
      key: 'consolidation',
      label: 'Already in your stack',
      value: 100,
      weight: 0,
      detail: `+${bonus}: you are already using ${api.name} for another feature, so this adds no new vendor, bill or set of credentials.`,
    });
  }

  if (ctx.mentioned.has(api.slug)) {
    const bonus = 10;
    score += bonus;
    bonuses.push({
      key: 'mentioned',
      label: 'Named in your idea',
      value: 100,
      weight: 0,
      detail: `+${bonus}: you mentioned ${api.name} yourself, so it is treated as a stated preference.`,
    });
  }

  /**
   * Imported rows are ranked, but they do not get to win a close call.
   *
   * A curated row has a key page someone opened and sub-scores someone
   * argued about. A directory row has five numbers derived from one, and
   * capabilities inferred from a regex over its description. Those are not
   * the same evidence, and a tie between them is not really a tie.
   *
   * Modelled as a visible adjustment rather than a hidden sort key for the
   * same reason regional fit is: the card can show it, and you can disagree
   * with it.
   */
  if (api.source === 'directory') {
    const penalty = -5;
    score += penalty;
    bonuses.push({
      key: 'unreviewed',
      label: 'Directory entry, not hand-reviewed',
      value: 0,
      weight: 0,
      detail: `${penalty}: imported in bulk from the API directory. Its documentation, reliability and scalability scores are derived from one popularity number rather than reviewed individually, so a hand-vetted API wins a close call.`,
    });
  }

  if (!api.requiresApiKey) {
    const bonus = 3;
    score += bonus;
    bonuses.push({
      key: 'no_key',
      label: 'No signup required',
      value: 100,
      weight: 0,
      detail: `+${bonus}: works with no account and no API key, so there is nothing to provision before you can try it.`,
    });
  }

  return {
    api,
    score: Math.round(clamp(score) * 10) / 10,
    signals: [...signals, ...bonuses],
  };
}

export function rankForCapability(
  candidates: ApiRecord[],
  ctx: RankingContext,
): RankedApi[] {
  const curatedFirst = (a: RankedApi, b: RankedApi): number =>
    Number(a.api.source === 'directory') - Number(b.api.source === 'directory');

  return candidates
    .map((api) => scoreApi(api, ctx))
    .sort(
      (a, b) =>
        b.score - a.score || curatedFirst(a, b) || a.api.name.localeCompare(b.api.name),
    );
}

/**
 * Reasons a catalogue entry did not win, in plain English.
 *
 * Shown in the UI under "also considered". A recommendation you cannot
 * interrogate is just an assertion, and the whole product is called
 * ValWithProof.
 */
export function explainRuledOut(
  winner: RankedApi,
  loser: RankedApi,
): { name: string; reason: string } {
  const gap = Math.round(winner.score - loser.score);
  const worst = [...loser.signals]
    .filter((s) => s.weight > 0)
    .sort((a, b) => a.value * a.weight - b.value * b.weight)[0];

  const reason = worst
    ? `Scored ${loser.score} against ${winner.score}. Weakest signal: ${worst.label.toLowerCase()} — ${worst.detail}`
    : `Scored ${gap} points lower overall.`;

  return { name: loser.api.name, reason };
}

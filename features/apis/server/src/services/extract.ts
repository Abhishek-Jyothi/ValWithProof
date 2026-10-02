/**
 * Step 1 of the flow: understand the idea and extract required features.
 *
 * Two extractors produce the same shape:
 *
 *   deterministic  weighted phrase evidence + implication chaining + baselines.
 *                  Runs with no credentials, no network and no cost, and is
 *                  the reason the product still demos when a key expires.
 *
 *   llm            asks a model to map the idea onto the capability enum. The
 *                  model returns capability *ids*, never product names, and
 *                  anything outside the enum is discarded before it can reach
 *                  the recommender.
 *
 * When the LLM runs, the deterministic pass still runs and is merged in. The
 * model is better at reading intent; the rule engine is better at remembering
 * the boring infrastructure nobody writes down. Neither alone is as good as
 * both, and the merge means an LLM outage degrades the answer instead of
 * breaking it.
 */
import {
  CAPABILITIES,
  CAPABILITY_LABELS,
  isCapabilityId,
  type CapabilityId,
  type ExtractedFeature,
  type RecommendationRequest,
} from '@vwp/shared';

import {
  AUDIENCE_HINTS,
  BASELINE,
  IMPLICATIONS,
  REGION_HINTS,
  SIGNALS,
} from '../domain/lexicon.js';
import { chatJson, llmAvailable } from './llm.js';
import { logger } from '../lib/logger.js';

export interface ExtractionResult {
  features: ExtractedFeature[];
  source: 'llm' | 'deterministic';
  detectedRegion: string | null;
  audience: 'b2b' | 'b2c' | 'mixed';
  isMobile: boolean;
  warnings: string[];
}

/* ------------------------------------------------------------------ */
/* text helpers                                                        */
/* ------------------------------------------------------------------ */

const normalise = (text: string): string =>
  ` ${text.toLowerCase().replace(/[^a-z0-9+#/\s-]/g, ' ').replace(/\s+/g, ' ').trim()} `;

/**
 * Whole-phrase containment, so "pay" does not match "paypal" or "display".
 *
 * Plurals are handled by trying the inflected forms rather than by stemming
 * the whole document: a founder writes "candidates attend video interviews",
 * and a matcher that only knows "video interview" silently loses the single
 * most important feature in the idea. Stemming everything would instead make
 * "pay" match "paying" *and* re-introduce the substring problem, so this stays
 * narrow on purpose.
 */
function findPhrase(haystack: string, phrase: string): boolean {
  const base = phrase.toLowerCase();
  if (haystack.includes(` ${base} `)) return true;
  if (base.endsWith('s') || base.endsWith('y')) return false;
  return haystack.includes(` ${base}s `) || haystack.includes(` ${base}es `);
}

/** Pull the surrounding words so the UI can show what triggered a feature. */
function evidenceSpan(original: string, phrase: string): string | null {
  const idx = original.toLowerCase().indexOf(phrase.toLowerCase());
  if (idx < 0) return null;
  const start = Math.max(0, original.lastIndexOf(' ', Math.max(0, idx - 24)));
  const end = Math.min(original.length, original.indexOf(' ', idx + phrase.length + 24));
  const slice = original.slice(start, end < 0 ? original.length : end).trim();
  return slice.length > 4 ? slice : phrase;
}

/* ------------------------------------------------------------------ */
/* deterministic extractor                                             */
/* ------------------------------------------------------------------ */

interface Hit {
  score: number;
  evidence: string | null;
  matched: string[];
}

export function extractDeterministic(idea: string): ExtractionResult {
  const hay = normalise(idea);
  const direct = new Map<CapabilityId, Hit>();

  for (const capability of CAPABILITIES) {
    const signals = SIGNALS[capability];
    if (!signals) continue;
    let score = 0;
    const matched: string[] = [];
    let best: { phrase: string; weight: number } | null = null;

    for (const signal of signals) {
      if (!findPhrase(hay, signal.phrase)) continue;
      // Diminishing returns: the fifth synonym for "payment" adds much less
      // than the first, otherwise verbose ideas dominate terse ones.
      score += signal.weight / (1 + matched.length * 0.6);
      matched.push(signal.phrase);
      if (!best || signal.weight > best.weight) best = signal;
    }

    if (score > 0 && best) {
      direct.set(capability, {
        score,
        evidence: evidenceSpan(idea, best.phrase) ?? best.phrase,
        matched,
      });
    }
  }

  // Confidence from raw evidence weight. 3.0 is roughly "one strong,
  // unambiguous phrase" and saturates to a high but never absolute number.
  const confidence = new Map<CapabilityId, number>();
  for (const [cap, hit] of direct) {
    confidence.set(cap, Math.min(0.96, 0.45 + 0.5 * (1 - Math.exp(-hit.score / 3))));
  }

  const reasons = new Map<CapabilityId, string>();
  for (const [cap, hit] of direct) {
    reasons.set(
      cap,
      `The idea mentions ${hit.matched.slice(0, 3).map((m) => `"${m}"`).join(', ')}.`,
    );
  }

  // Implication chaining. Two hops is enough: uploads imply storage implies a
  // CDN, and a third hop starts pulling in things nobody asked for.
  const implied = new Map<CapabilityId, { conf: number; reason: string }>();
  let frontier = new Map<CapabilityId, number>(confidence);
  for (let hop = 0; hop < 2; hop += 1) {
    const next = new Map<CapabilityId, number>();
    for (const rule of IMPLICATIONS) {
      const source = frontier.get(rule.from);
      if (source === undefined) continue;
      const value = source * rule.factor * (hop === 0 ? 1 : 0.75);
      if (value < 0.3) continue;
      if (confidence.has(rule.to) && confidence.get(rule.to)! >= value) continue;
      const existing = implied.get(rule.to);
      if (existing && existing.conf >= value) continue;
      implied.set(rule.to, {
        conf: value,
        reason: `${rule.reason} (implied by ${CAPABILITY_LABELS[rule.from]})`,
      });
      next.set(rule.to, value);
    }
    frontier = next;
    if (frontier.size === 0) break;
  }

  const merged = new Map<CapabilityId, ExtractedFeature>();

  for (const [cap, conf] of confidence) {
    merged.set(cap, {
      capability: cap,
      label: CAPABILITY_LABELS[cap],
      evidence: direct.get(cap)?.evidence ?? null,
      confidence: round(conf),
      priority: conf >= 0.72 ? 'core' : 'supporting',
      reason: reasons.get(cap) ?? '',
    });
  }

  for (const [cap, info] of implied) {
    if (merged.has(cap)) continue;
    merged.set(cap, {
      capability: cap,
      label: CAPABILITY_LABELS[cap],
      evidence: null,
      confidence: round(info.conf),
      priority: info.conf >= 0.6 ? 'supporting' : 'optional',
      reason: info.reason,
    });
  }

  for (const base of BASELINE) {
    if (merged.has(base.capability)) continue;
    merged.set(base.capability, {
      capability: base.capability,
      label: CAPABILITY_LABELS[base.capability],
      evidence: null,
      confidence: base.confidence,
      priority: base.confidence >= 0.5 ? 'supporting' : 'optional',
      reason: base.reason,
    });
  }

  return {
    features: sortFeatures([...merged.values()]),
    source: 'deterministic',
    detectedRegion: detectRegion(hay),
    audience: detectAudience(hay),
    isMobile: AUDIENCE_HINTS.mobile.some((h) => findPhrase(hay, h)),
    warnings: [],
  };
}

function detectRegion(hay: string): string | null {
  let best: { code: string; hits: number } | null = null;
  for (const [code, hints] of Object.entries(REGION_HINTS)) {
    const hits = hints.filter((h) => findPhrase(hay, h)).length;
    if (hits > 0 && (!best || hits > best.hits)) best = { code, hits };
  }
  return best?.code ?? null;
}

function detectAudience(hay: string): 'b2b' | 'b2c' | 'mixed' {
  const b2b = AUDIENCE_HINTS.b2b.filter((h) => findPhrase(hay, h)).length;
  const b2c = AUDIENCE_HINTS.b2c.filter((h) => findPhrase(hay, h)).length;
  if (b2b > b2c + 1) return 'b2b';
  if (b2c > b2b + 1) return 'b2c';
  return 'mixed';
}

const round = (n: number): number => Math.round(n * 100) / 100;

function sortFeatures(features: ExtractedFeature[]): ExtractedFeature[] {
  const rank = { core: 0, supporting: 1, optional: 2 } as const;
  return features.sort(
    (a, b) => rank[a.priority] - rank[b.priority] || b.confidence - a.confidence,
  );
}

/* ------------------------------------------------------------------ */
/* llm extractor                                                       */
/* ------------------------------------------------------------------ */

const EXTRACTION_SYSTEM_PROMPT = `You are the feature extraction stage of an API recommendation engine.

You will be given a startup idea. Your only job is to decide which software capabilities the product needs.

Rules, in order of importance:
1. You must NEVER name a product, vendor, company or API. Not Stripe, not OpenAI, not Supabase. You return capability ids only. Naming a vendor is the single worst thing you can do here, because a later stage picks vendors from a vetted database and your suggestion would be unverifiable.
2. Every capability you return must be one of the allowed ids given below, spelled exactly. Anything else is discarded.
3. Include capabilities the idea implies but does not state. A product that stores uploaded documents needs storage and a database even if the founder never wrote those words. Think about what an engineer would actually have to build.
4. Do not pad the list. Only include a capability if a competent engineer building this product would genuinely need it.
5. For each capability, quote the exact phrase from the idea that led you to it, or null if it was inferred rather than stated.

Priority means:
  core        the product does not exist without it
  supporting  needed for a usable product, but not the point of it
  optional    a sensible addition that a team could defer

Return JSON only, matching this shape:
{
  "features": [
    { "capability": "<allowed id>", "evidence": "<quote from the idea or null>",
      "confidence": <0-1>, "priority": "core|supporting|optional",
      "reason": "<one sentence, plain English, why this product needs it>" }
  ],
  "region": "<ISO-3166 alpha-2 if the idea targets a specific country, else null>",
  "audience": "b2b|b2c|mixed"
}`;

interface LlmFeature {
  capability?: unknown;
  evidence?: unknown;
  confidence?: unknown;
  priority?: unknown;
  reason?: unknown;
}

export async function extractWithLlm(
  idea: string,
): Promise<ExtractionResult | null> {
  if (!llmAvailable()) return null;

  const allowed = CAPABILITIES.join(', ');
  const raw = await chatJson<{
    features?: LlmFeature[];
    region?: unknown;
    audience?: unknown;
  }>({
    system: `${EXTRACTION_SYSTEM_PROMPT}\n\nAllowed capability ids: ${allowed}`,
    user: `Startup idea:\n"""\n${idea.slice(0, 4000)}\n"""`,
    temperature: 0.1,
    maxTokens: 1600,
  });

  if (!raw || !Array.isArray(raw.features)) return null;

  const warnings: string[] = [];
  const seen = new Set<CapabilityId>();
  const features: ExtractedFeature[] = [];

  for (const item of raw.features) {
    const cap = item.capability;
    if (!isCapabilityId(cap)) {
      // This is the guard that makes hallucination impossible rather than
      // merely discouraged. If the model invents "stripe_payments" or
      // "video_api", it lands here and is dropped.
      warnings.push(`Discarded unknown capability from model: ${String(cap)}`);
      continue;
    }
    if (seen.has(cap)) continue;
    seen.add(cap);

    const priority =
      item.priority === 'core' || item.priority === 'supporting' || item.priority === 'optional'
        ? item.priority
        : 'supporting';
    const confidence =
      typeof item.confidence === 'number' && item.confidence >= 0 && item.confidence <= 1
        ? round(item.confidence)
        : 0.6;

    features.push({
      capability: cap,
      label: CAPABILITY_LABELS[cap],
      evidence: typeof item.evidence === 'string' && item.evidence.trim() ? item.evidence.trim() : null,
      confidence,
      priority,
      reason: typeof item.reason === 'string' && item.reason.trim() ? item.reason.trim() : '',
    });
  }

  if (features.length === 0) return null;

  const region = typeof raw.region === 'string' && /^[A-Z]{2}$/.test(raw.region) ? raw.region : null;
  const audience =
    raw.audience === 'b2b' || raw.audience === 'b2c' ? raw.audience : 'mixed';

  return {
    features: sortFeatures(features),
    source: 'llm',
    detectedRegion: region,
    audience,
    isMobile: AUDIENCE_HINTS.mobile.some((h) => findPhrase(normalise(idea), h)),
    warnings,
  };
}

/* ------------------------------------------------------------------ */
/* public entry point                                                  */
/* ------------------------------------------------------------------ */

export async function extractFeatures(
  request: RecommendationRequest,
): Promise<ExtractionResult> {
  const deterministic = extractDeterministic(request.idea);

  let result = deterministic;
  if (llmAvailable()) {
    try {
      const llm = await extractWithLlm(request.idea);
      if (llm) result = mergeExtractions(llm, deterministic);
    } catch (error) {
      logger.warn({ error }, 'LLM extraction failed, using deterministic result');
      result = {
        ...deterministic,
        warnings: [...deterministic.warnings, 'Language model unavailable; features were extracted by rules only.'],
      };
    }
  }

  return applyOverrides(result, request);
}

/**
 * The model's reading of intent, plus the rule engine's memory for plumbing.
 *
 * LLM features win on confidence and wording because they read the idea in
 * context. Deterministic-only features are kept at a reduced confidence: they
 * are usually the infrastructure the model skipped, which is worth surfacing
 * but not worth ranking above something the founder actually asked for.
 */
export function mergeExtractions(
  llm: ExtractionResult,
  deterministic: ExtractionResult,
): ExtractionResult {
  const byCapability = new Map<CapabilityId, ExtractedFeature>();
  for (const f of llm.features) byCapability.set(f.capability, f);

  for (const f of deterministic.features) {
    const existing = byCapability.get(f.capability);
    if (existing) {
      // Both agreed. Agreement is itself evidence, so nudge confidence up.
      byCapability.set(f.capability, {
        ...existing,
        confidence: round(Math.min(0.98, Math.max(existing.confidence, f.confidence) + 0.05)),
        evidence: existing.evidence ?? f.evidence,
      });
      continue;
    }
    byCapability.set(f.capability, {
      ...f,
      confidence: round(f.confidence * 0.8),
      priority: f.priority === 'core' ? 'supporting' : f.priority,
      reason: f.reason,
    });
  }

  return {
    features: sortFeatures([...byCapability.values()]),
    source: 'llm',
    detectedRegion: llm.detectedRegion ?? deterministic.detectedRegion,
    audience: llm.audience === 'mixed' ? deterministic.audience : llm.audience,
    isMobile: llm.isMobile || deterministic.isMobile,
    warnings: [...llm.warnings, ...deterministic.warnings],
  };
}

function applyOverrides(
  result: ExtractionResult,
  request: RecommendationRequest,
): ExtractionResult {
  const overrides = request.capabilityOverrides;
  if (!overrides) return result;

  let features = [...result.features];

  if (overrides.remove?.length) {
    const drop = new Set(overrides.remove);
    features = features.filter((f) => !drop.has(f.capability));
  }

  for (const cap of overrides.add ?? []) {
    if (features.some((f) => f.capability === cap)) continue;
    features.push({
      capability: cap,
      label: CAPABILITY_LABELS[cap],
      evidence: null,
      confidence: 0.95,
      priority: 'core',
      reason: 'Added by you.',
    });
  }

  return { ...result, features: sortFeatures(features) };
}

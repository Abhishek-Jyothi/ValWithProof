import { Router } from 'express';

import {
  CAPABILITIES,
  isCapabilityId,
  type RecommendationRequest,
  type RecommendationResponse,
} from '@vwp/shared';

import { config } from '../config.js';
import { TtlCache, stableKey } from '../lib/cache.js';
import { HttpError } from '../lib/errors.js';
import { asyncRoute, rateLimit } from '../middleware/index.js';
import { recommend } from '../services/recommend.js';
import { extractDeterministic } from '../services/extract.js';

export const recommendRouter = Router();

const cache = new TtlCache<RecommendationResponse>(config.cache.ttlMs, config.cache.maxEntries);

const MIN_IDEA_LENGTH = 15;
const MAX_IDEA_LENGTH = 4000;

const STAGES = ['prototype', 'mvp', 'growth', 'scale'] as const;
const BUDGETS = ['free_first', 'balanced', 'performance_first'] as const;

/**
 * Validation is hand-written rather than schema-driven.
 *
 * The request has eight fields. A schema library would add a dependency, a
 * build step and a second place for the types to live, in exchange for
 * validating eight fields. The error messages here are also better than
 * generated ones, and this endpoint is the product's front door.
 */
function parseRequest(body: unknown): RecommendationRequest {
  if (!body || typeof body !== 'object') {
    throw HttpError.badRequest('Send a JSON body with an "idea" field.');
  }
  const raw = body as Record<string, unknown>;

  const idea = typeof raw.idea === 'string' ? raw.idea.trim() : '';
  if (idea.length < MIN_IDEA_LENGTH) {
    throw HttpError.badRequest(
      `Describe the idea in at least ${MIN_IDEA_LENGTH} characters. One sentence about who it is for and what it does is enough.`,
    );
  }
  if (idea.length > MAX_IDEA_LENGTH) {
    throw HttpError.badRequest(`Keep the idea under ${MAX_IDEA_LENGTH} characters.`);
  }

  const stage = STAGES.includes(raw.stage as never) ? (raw.stage as RecommendationRequest['stage']) : undefined;
  const budget = BUDGETS.includes(raw.budget as never) ? (raw.budget as RecommendationRequest['budget']) : undefined;

  const region =
    typeof raw.region === 'string' && /^[A-Za-z]{2}$/.test(raw.region)
      ? raw.region.toUpperCase()
      : undefined;

  const expectedUsers =
    typeof raw.expectedUsers === 'number' && Number.isFinite(raw.expectedUsers)
      ? Math.max(1, Math.min(10_000_000, Math.round(raw.expectedUsers)))
      : undefined;

  const preferredLanguages = Array.isArray(raw.preferredLanguages)
    ? raw.preferredLanguages.filter((l): l is string => typeof l === 'string').slice(0, 10)
    : undefined;

  let capabilityOverrides: RecommendationRequest['capabilityOverrides'];
  if (raw.capabilityOverrides && typeof raw.capabilityOverrides === 'object') {
    const o = raw.capabilityOverrides as Record<string, unknown>;
    const clean = (value: unknown) =>
      Array.isArray(value) ? value.filter(isCapabilityId).slice(0, 40) : undefined;
    capabilityOverrides = { add: clean(o.add), remove: clean(o.remove) };
  }

  return { idea, stage, budget, region, expectedUsers, preferredLanguages, capabilityOverrides };
}

/**
 * POST /api/recommend
 *
 * The endpoint the whole product exists for.
 */
recommendRouter.post(
  '/recommend',
  rateLimit(),
  asyncRoute(async (req, res) => {
    const request = parseRequest(req.body);
    const key = stableKey(request);

    const hit = cache.get(key);
    if (hit) {
      res.json({ ...hit, meta: { ...hit.meta, cached: true } });
      return;
    }

    const result = await recommend(request);
    cache.set(key, result);
    res.json(result);
  }),
);

/**
 * POST /api/recommend/features
 *
 * Feature extraction on its own, without ranking. Fast, free, and what the
 * frontend calls while the user is still typing so the feature chips can
 * appear before they commit to a full run.
 */
recommendRouter.post(
  '/recommend/features',
  rateLimit(120),
  asyncRoute(async (req, res) => {
    const request = parseRequest(req.body);
    const extraction = extractDeterministic(request.idea);
    res.json({
      features: extraction.features.map((f) => f.label),
      extracted: extraction.features,
      detectedRegion: extraction.detectedRegion,
      audience: extraction.audience,
      source: 'deterministic',
    });
  }),
);

/** GET /api/capabilities — the closed vocabulary, for the admin UI pickers. */
recommendRouter.get('/capabilities', (_req, res) => {
  res.json({ capabilities: CAPABILITIES });
});

/**
 * Catalogue routes.
 *
 * Reads are public - the frontend browses the catalogue with no credentials.
 * Writes require the admin token, and every write runs the same URL validation
 * the admin UI shows live, so the check cannot be bypassed by posting directly.
 */
import { Router } from 'express';

import {
  isCapabilityId,
  type ApiListQuery,
  type ApiUpsert,
  type CapabilityId,
  type Difficulty,
} from '@vwp/shared';

import { HttpError } from '../lib/errors.js';
import { validateApiKeyUrl, validateHttpsUrl } from '../lib/urls.js';
import { asyncRoute, requireAdmin } from '../middleware/index.js';
import { getRepo } from '../repo/index.js';

export const apisRouter = Router();

const DIFFICULTIES: Difficulty[] = ['Easy', 'Moderate', 'Advanced'];
const PRICING_MODELS = [
  'Free', 'Free Tier', 'Free + Usage', 'Usage Based', 'Subscription',
  'Freemium', 'Open Source',
];

/* ------------------------------------------------------------------ */
/* reads                                                               */
/* ------------------------------------------------------------------ */

apisRouter.get(
  '/apis',
  asyncRoute(async (req, res) => {
    const q = req.query;
    const capability = typeof q.capability === 'string' && isCapabilityId(q.capability)
      ? (q.capability as CapabilityId)
      : undefined;

    const query: ApiListQuery = {
      q: typeof q.q === 'string' ? q.q : undefined,
      categoryId: typeof q.categoryId === 'string' ? q.categoryId : undefined,
      capability,
      difficulty: DIFFICULTIES.includes(q.difficulty as Difficulty)
        ? (q.difficulty as Difficulty)
        : undefined,
      requiresApiKey:
        q.requiresApiKey === undefined ? undefined : q.requiresApiKey === 'true',
      page: q.page ? Number(q.page) : 1,
      pageSize: q.pageSize ? Number(q.pageSize) : 20,
      sort: (['name', 'popularity', 'updated'] as const).includes(q.sort as never)
        ? (q.sort as ApiListQuery['sort'])
        : 'popularity',
    };

    res.json(await getRepo().search(query));
  }),
);

apisRouter.get(
  '/apis/:id',
  asyncRoute(async (req, res) => {
    const repo = getRepo();
    const id = req.params.id!;
    const api = (await repo.getById(id)) ?? (await repo.getBySlug(id));
    if (!api) throw HttpError.notFound(`No API with id or slug "${id}".`);
    res.json(api);
  }),
);

/* ------------------------------------------------------------------ */
/* url validation - used by the admin UI before it lets you save        */
/* ------------------------------------------------------------------ */

apisRouter.post(
  '/apis/validate-url',
  requireAdmin,
  asyncRoute(async (req, res) => {
    const body = req.body as { url?: unknown; website?: unknown };
    if (typeof body.website !== 'string' || !body.website.trim()) {
      throw HttpError.badRequest('Provide the provider website so the domain can be checked against it.');
    }
    const url = typeof body.url === 'string' ? body.url : null;
    res.json(validateApiKeyUrl(url, { website: body.website }));
  }),
);

/* ------------------------------------------------------------------ */
/* writes                                                              */
/* ------------------------------------------------------------------ */

function parseUpsert(body: unknown, partial: boolean): Partial<ApiUpsert> {
  if (!body || typeof body !== 'object') throw HttpError.badRequest('Expected a JSON body.');
  const raw = body as Record<string, unknown>;
  const problems: string[] = [];
  const out: Record<string, unknown> = {};

  const str = (key: string, required: boolean): void => {
    const value = raw[key];
    if (value === undefined) {
      if (required && !partial) problems.push(`"${key}" is required.`);
      return;
    }
    if (typeof value !== 'string' || !value.trim()) {
      problems.push(`"${key}" must be a non-empty string.`);
      return;
    }
    out[key] = value.trim();
  };

  const int = (key: string, min: number, max: number): void => {
    const value = raw[key];
    if (value === undefined) return;
    const n = Number(value);
    if (!Number.isFinite(n) || n < min || n > max) {
      problems.push(`"${key}" must be a number between ${min} and ${max}.`);
      return;
    }
    out[key] = Math.round(n);
  };

  const strArray = (key: string): void => {
    const value = raw[key];
    if (value === undefined) return;
    if (!Array.isArray(value) || value.some((v) => typeof v !== 'string')) {
      problems.push(`"${key}" must be an array of strings.`);
      return;
    }
    out[key] = value.map((v) => (v as string).trim()).filter(Boolean);
  };

  str('name', true);
  str('slug', true);
  str('categoryId', true);
  str('website', true);
  str('documentationUrl', true);
  str('description', true);
  str('bestFor', false);
  str('pricingModel', true);
  str('difficulty', true);

  if (raw.slug !== undefined && typeof raw.slug === 'string' && !/^[a-z0-9-]+$/.test(raw.slug)) {
    problems.push('"slug" may only contain lowercase letters, numbers and hyphens.');
  }
  if (out.pricingModel && !PRICING_MODELS.includes(out.pricingModel as string)) {
    problems.push(`"pricingModel" must be one of: ${PRICING_MODELS.join(', ')}.`);
  }
  if (out.difficulty && !DIFFICULTIES.includes(out.difficulty as Difficulty)) {
    problems.push(`"difficulty" must be one of: ${DIFFICULTIES.join(', ')}.`);
  }

  int('popularityScore', 0, 100);
  int('documentationScore', 0, 100);
  int('communityScore', 0, 100);
  int('reliabilityScore', 0, 100);
  int('scalabilityScore', 0, 100);

  strArray('sdkLanguages');
  strArray('alternatives');
  strArray('regions');
  strArray('tags');

  for (const key of ['freeTier', 'pricingNotes', 'logoUrl', 'installCommand'] as const) {
    if (raw[key] === null) out[key] = null;
    else if (typeof raw[key] === 'string') out[key] = (raw[key] as string).trim() || null;
  }

  if (raw.capabilities !== undefined) {
    if (!Array.isArray(raw.capabilities)) {
      problems.push('"capabilities" must be an array.');
    } else {
      const unknown = raw.capabilities.filter((c) => !isCapabilityId(c));
      if (unknown.length > 0) {
        problems.push(
          `Unknown capabilities: ${unknown.join(', ')}. Use GET /api/capabilities for the allowed list.`,
        );
      }
      out.capabilities = raw.capabilities.filter(isCapabilityId);
    }
  }

  if (raw.costModel !== undefined) out.costModel = raw.costModel;
  if (raw.isActive !== undefined) out.isActive = Boolean(raw.isActive);

  // URLs last, because api_key_url validation needs the website.
  const website = (out.website as string) ?? (typeof raw.website === 'string' ? raw.website : '');
  if (out.website) problems.push(...validateHttpsUrl(out.website as string, 'website'));
  if (out.documentationUrl) {
    problems.push(...validateHttpsUrl(out.documentationUrl as string, 'documentationUrl'));
  }

  if (raw.apiKeyUrl !== undefined) {
    const apiKeyUrl = raw.apiKeyUrl === null || raw.apiKeyUrl === '' ? null : String(raw.apiKeyUrl);
    if (apiKeyUrl && website) {
      const result = validateApiKeyUrl(apiKeyUrl, { website });
      if (!result.ok) problems.push(...result.problems);
      out.apiKeyUrl = result.normalised ?? apiKeyUrl;
    } else {
      out.apiKeyUrl = apiKeyUrl;
    }
    // requiresApiKey is derived, never supplied. Letting a curator set both
    // independently is how you end up with a card that promises a key page
    // and a null URL.
    out.requiresApiKey = out.apiKeyUrl !== null;
  }

  if (problems.length > 0) {
    throw HttpError.badRequest('The submitted API record is not valid.', { problems });
  }
  return out as Partial<ApiUpsert>;
}

/**
 * Sensible values for everything a curator did not supply. Kept as a constant
 * rather than inline so a new field cannot be forgotten in one of the two
 * create paths (single insert and bulk import).
 */
const CREATE_DEFAULTS = {
  capabilities: [],
  alternatives: [],
  regions: [],
  tags: [],
  sdkLanguages: [],
  popularityScore: 50,
  documentationScore: 50,
  communityScore: 50,
  reliabilityScore: 50,
  scalabilityScore: 50,
  freeTier: null,
  pricingNotes: null,
  costModel: null,
  logoUrl: null,
  installCommand: null,
  apiKeyUrl: null,
  requiresApiKey: false,
  isActive: true,
} satisfies Partial<ApiUpsert>;

apisRouter.post(
  '/apis',
  requireAdmin,
  asyncRoute(async (req, res) => {
    const input = parseUpsert(req.body, false) as ApiUpsert;
    const created = await getRepo().create({ ...CREATE_DEFAULTS, ...input });
    res.status(201).json(created);
  }),
);

apisRouter.patch(
  '/apis/:id',
  requireAdmin,
  asyncRoute(async (req, res) => {
    const input = parseUpsert(req.body, true);
    res.json(await getRepo().update(req.params.id!, input));
  }),
);

apisRouter.delete(
  '/apis/:id',
  requireAdmin,
  asyncRoute(async (req, res) => {
    await getRepo().remove(req.params.id!);
    res.status(204).end();
  }),
);

/**
 * Bulk import.
 *
 * Validates every row before writing any of them. A half-applied import leaves
 * a catalogue nobody can reason about, and rolling one back by hand is worse
 * than rejecting the file.
 */
apisRouter.post(
  '/apis/import',
  requireAdmin,
  asyncRoute(async (req, res) => {
    const body = req.body as { apis?: unknown };
    if (!Array.isArray(body.apis)) {
      throw HttpError.badRequest('Expected { "apis": [ ... ] }.');
    }
    if (body.apis.length > 500) {
      throw HttpError.badRequest('Import at most 500 APIs at a time.');
    }

    const parsed: ApiUpsert[] = [];
    const failures: { index: number; problems: unknown }[] = [];

    body.apis.forEach((row, index) => {
      try {
        parsed.push(parseUpsert(row, false) as ApiUpsert);
      } catch (error) {
        failures.push({
          index,
          problems: error instanceof HttpError ? error.details ?? error.message : String(error),
        });
      }
    });

    if (failures.length > 0) {
      throw HttpError.badRequest(
        `${failures.length} of ${body.apis.length} rows are invalid. Nothing was imported.`,
        { failures },
      );
    }

    const repo = getRepo();
    const created = [];
    for (const row of parsed) {
      const existing = await repo.getBySlug(row.slug);
      created.push(
        existing
          ? await repo.update(existing.id, row)
          : await repo.create({ ...CREATE_DEFAULTS, ...row }),
      );
    }
    res.json({ imported: created.length, apis: created });
  }),
);

/* ------------------------------------------------------------------ */
/* categories                                                          */
/* ------------------------------------------------------------------ */

export const categoriesRouter = Router();

categoriesRouter.get(
  '/categories',
  asyncRoute(async (_req, res) => {
    res.json({ categories: await getRepo().listCategories() });
  }),
);

categoriesRouter.post(
  '/categories',
  requireAdmin,
  asyncRoute(async (req, res) => {
    const body = req.body as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
    if (!name || !slug) throw HttpError.badRequest('"name" and "slug" are required.');
    if (!/^[a-z0-9-]+$/.test(slug)) {
      throw HttpError.badRequest('"slug" may only contain lowercase letters, numbers and hyphens.');
    }
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    res.status(201).json(await getRepo().createCategory({ name, slug, description }));
  }),
);

categoriesRouter.patch(
  '/categories/:id',
  requireAdmin,
  asyncRoute(async (req, res) => {
    const body = req.body as Record<string, unknown>;
    const patch: Record<string, string> = {};
    for (const key of ['name', 'slug', 'description'] as const) {
      if (typeof body[key] === 'string') patch[key] = (body[key] as string).trim();
    }
    res.json(await getRepo().updateCategory(req.params.id!, patch));
  }),
);

categoriesRouter.delete(
  '/categories/:id',
  requireAdmin,
  asyncRoute(async (req, res) => {
    await getRepo().removeCategory(req.params.id!);
    res.status(204).end();
  }),
);

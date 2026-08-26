/**
 * In-memory catalogue.
 *
 * This is not a stub. It implements the full repository contract including
 * writes, so the admin panel works end to end with nothing provisioned - edits
 * simply do not survive a restart. That is the right trade for a demo, and it
 * means the admin UI is exercised in development rather than only in
 * production where mistakes are expensive.
 */
import { randomUUID } from 'node:crypto';

import type {
  ApiCategory,
  ApiListQuery,
  ApiRecord,
  ApiUpsert,
  CapabilityId,
  Paginated,
} from '@vwp/shared';

import { APIS, CATEGORIES, type SeedApi } from '../domain/catalogue.js';
import { HttpError } from '../lib/errors.js';
import { applyQuery, type CatalogueRepo, type RecommendationLogEntry } from './index.js';
import { logger } from '../lib/logger.js';

/** Stable ids from slugs, so a restart does not invalidate a bookmarked id. */
const idFor = (prefix: string, slug: string): string => `${prefix}_${slug}`;

function toRecord(seed: SeedApi, categoryIndex: Map<string, ApiCategory>): ApiRecord {
  const category = categoryIndex.get(seed.category);
  const now = new Date().toISOString();
  return {
    id: idFor('api', seed.slug),
    categoryId: category?.id ?? idFor('cat', seed.category),
    categoryName: category?.name ?? seed.category,
    name: seed.name,
    slug: seed.slug,
    website: seed.website,
    documentationUrl: seed.docs,
    apiKeyUrl: seed.keyUrl,
    requiresApiKey: seed.keyUrl !== null,
    pricingModel: seed.pricing,
    freeTier: seed.freeTier ?? null,
    pricingNotes: seed.pricingNotes ?? null,
    costModel: seed.cost ?? null,
    difficulty: seed.difficulty,
    popularityScore: seed.pop,
    documentationScore: seed.docsScore,
    communityScore: seed.community,
    reliabilityScore: seed.reliability,
    scalabilityScore: seed.scalability,
    logoUrl: null,
    description: seed.description,
    bestFor: seed.bestFor,
    sdkLanguages: seed.sdk,
    installCommand: seed.install ?? null,
    capabilities: seed.caps,
    alternatives: seed.alts,
    regions: seed.regions ?? [],
    tags: seed.tags ?? [],
    source: seed.source ?? 'curated',
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
}

export class MemoryRepo implements CatalogueRepo {
  readonly kind = 'memory' as const;

  private categories: ApiCategory[];
  private apis: ApiRecord[];

  constructor() {
    this.categories = CATEGORIES.map((c) => ({
      id: idFor('cat', c.slug),
      slug: c.slug,
      name: c.name,
      description: c.description,
    }));
    const index = new Map(this.categories.map((c) => [c.slug, c]));
    this.apis = APIS.map((a) => toRecord(a, index));
    logger.info(
      { apis: this.apis.length, categories: this.categories.length },
      'In-memory catalogue loaded',
    );
  }

  async listAll(): Promise<ApiRecord[]> {
    return this.apis.filter((a) => a.isActive);
  }

  async listByCapability(capability: CapabilityId): Promise<ApiRecord[]> {
    return this.apis.filter((a) => a.isActive && a.capabilities.includes(capability));
  }

  async search(query: ApiListQuery): Promise<Paginated<ApiRecord>> {
    return applyQuery(this.apis, query);
  }

  async getById(id: string): Promise<ApiRecord | null> {
    return this.apis.find((a) => a.id === id) ?? null;
  }

  async getBySlug(slug: string): Promise<ApiRecord | null> {
    return this.apis.find((a) => a.slug === slug) ?? null;
  }

  async create(input: ApiUpsert): Promise<ApiRecord> {
    if (this.apis.some((a) => a.slug === input.slug)) {
      throw new HttpError(409, 'duplicate_slug', `An API with slug "${input.slug}" already exists.`);
    }
    const now = new Date().toISOString();
    const record: ApiRecord = {
      ...input,
      id: input.id ?? `api_${randomUUID()}`,
      categoryName: this.categories.find((c) => c.id === input.categoryId)?.name,
      // Typed in by hand through the admin panel, which is the review.
      source: input.source ?? 'curated',
      createdAt: now,
      updatedAt: now,
    };
    this.apis.push(record);
    return record;
  }

  async update(id: string, input: Partial<ApiUpsert>): Promise<ApiRecord> {
    const index = this.apis.findIndex((a) => a.id === id);
    if (index < 0) throw new HttpError(404, 'not_found', `No API with id ${id}.`);
    const current = this.apis[index]!;
    const next: ApiRecord = {
      ...current,
      ...input,
      id: current.id,
      categoryName:
        this.categories.find((c) => c.id === (input.categoryId ?? current.categoryId))?.name,
      updatedAt: new Date().toISOString(),
    };
    this.apis[index] = next;
    return next;
  }

  async remove(id: string): Promise<void> {
    const index = this.apis.findIndex((a) => a.id === id);
    if (index < 0) throw new HttpError(404, 'not_found', `No API with id ${id}.`);
    this.apis.splice(index, 1);
  }

  async listCategories(): Promise<ApiCategory[]> {
    return [...this.categories];
  }

  async createCategory(input: Omit<ApiCategory, 'id'>): Promise<ApiCategory> {
    if (this.categories.some((c) => c.slug === input.slug)) {
      throw new HttpError(409, 'duplicate_slug', `Category "${input.slug}" already exists.`);
    }
    const category: ApiCategory = { ...input, id: `cat_${randomUUID()}` };
    this.categories.push(category);
    return category;
  }

  async updateCategory(id: string, input: Partial<Omit<ApiCategory, 'id'>>): Promise<ApiCategory> {
    const index = this.categories.findIndex((c) => c.id === id);
    if (index < 0) throw new HttpError(404, 'not_found', `No category with id ${id}.`);
    const next = { ...this.categories[index]!, ...input };
    this.categories[index] = next;
    return next;
  }

  async removeCategory(id: string): Promise<void> {
    if (this.apis.some((a) => a.categoryId === id)) {
      throw new HttpError(
        409,
        'category_in_use',
        'This category still has APIs in it. Move or delete them first.',
      );
    }
    this.categories = this.categories.filter((c) => c.id !== id);
  }

  async logRecommendation(entry: RecommendationLogEntry): Promise<void> {
    logger.debug(
      { features: entry.features.length, apis: entry.recommendedSlugs.length, ms: entry.durationMs },
      'recommendation served',
    );
  }
}

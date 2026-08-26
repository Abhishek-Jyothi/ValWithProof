/**
 * Supabase-backed catalogue.
 *
 * Uses the service role key, so this must only ever run server-side. The
 * frontend never talks to Supabase directly for writes - that is why the admin
 * panel goes through our Express routes and why RLS only grants public SELECT.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import type {
  ApiCategory,
  ApiListQuery,
  ApiRecord,
  ApiUpsert,
  CapabilityId,
  Paginated,
} from '@vwp/shared';

import { config } from '../config.js';
import { HttpError } from '../lib/errors.js';
import { logger } from '../lib/logger.js';
import { applyQuery, type CatalogueRepo, type RecommendationLogEntry } from './index.js';

/** Shape returned by the apis_with_capabilities view. */
interface Row {
  id: string;
  category_id: string;
  category_name?: string | null;
  slug: string;
  name: string;
  website: string;
  documentation_url: string;
  api_key_url: string | null;
  requires_api_key: boolean;
  pricing_model: string;
  free_tier: string | null;
  pricing_notes: string | null;
  cost_model: unknown;
  difficulty: string;
  popularity_score: number;
  documentation_score: number;
  community_score: number;
  reliability_score: number;
  scalability_score: number;
  logo_url: string | null;
  description: string;
  best_for: string;
  sdk_languages: string[] | null;
  install_command: string | null;
  alternatives: string[] | null;
  regions: string[] | null;
  tags: string[] | null;
  capabilities: string[] | null;
  source: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

const toRecord = (row: Row): ApiRecord => ({
  id: row.id,
  categoryId: row.category_id,
  categoryName: row.category_name ?? undefined,
  name: row.name,
  slug: row.slug,
  website: row.website,
  documentationUrl: row.documentation_url,
  apiKeyUrl: row.api_key_url,
  requiresApiKey: row.requires_api_key,
  pricingModel: row.pricing_model as ApiRecord['pricingModel'],
  freeTier: row.free_tier,
  pricingNotes: row.pricing_notes,
  costModel: (row.cost_model as ApiRecord['costModel']) ?? null,
  difficulty: row.difficulty as ApiRecord['difficulty'],
  popularityScore: row.popularity_score,
  documentationScore: row.documentation_score,
  communityScore: row.community_score,
  reliabilityScore: row.reliability_score,
  scalabilityScore: row.scalability_score,
  logoUrl: row.logo_url,
  description: row.description,
  bestFor: row.best_for,
  sdkLanguages: row.sdk_languages ?? [],
  installCommand: row.install_command,
  capabilities: (row.capabilities ?? []) as CapabilityId[],
  alternatives: row.alternatives ?? [],
  regions: row.regions ?? [],
  tags: row.tags ?? [],
  // A row written before the column existed is curated by definition: the
  // directory import is the only thing that has ever set it to anything else.
  source: row.source === 'directory' ? 'directory' : 'curated',
  isActive: row.is_active,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const toColumns = (input: Partial<ApiUpsert>): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  const set = (key: string, value: unknown) => {
    if (value !== undefined) out[key] = value;
  };
  set('category_id', input.categoryId);
  set('slug', input.slug);
  set('name', input.name);
  set('website', input.website);
  set('documentation_url', input.documentationUrl);
  set('api_key_url', input.apiKeyUrl);
  set('requires_api_key', input.requiresApiKey);
  set('source', input.source);
  set('pricing_model', input.pricingModel);
  set('free_tier', input.freeTier);
  set('pricing_notes', input.pricingNotes);
  set('cost_model', input.costModel);
  set('difficulty', input.difficulty);
  set('popularity_score', input.popularityScore);
  set('documentation_score', input.documentationScore);
  set('community_score', input.communityScore);
  set('reliability_score', input.reliabilityScore);
  set('scalability_score', input.scalabilityScore);
  set('logo_url', input.logoUrl);
  set('description', input.description);
  set('best_for', input.bestFor);
  set('sdk_languages', input.sdkLanguages);
  set('install_command', input.installCommand);
  set('alternatives', input.alternatives);
  set('regions', input.regions);
  set('tags', input.tags);
  set('is_active', input.isActive);
  return out;
};

export class SupabaseRepo implements CatalogueRepo {
  readonly kind = 'supabase' as const;
  private readonly client: SupabaseClient;
  /** The catalogue is read on every recommendation and changes rarely. */
  private cache: { rows: ApiRecord[]; at: number } | null = null;
  private readonly cacheTtlMs = 60_000;

  constructor() {
    this.client = createClient(config.supabase.url, config.supabase.serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  private invalidate(): void {
    this.cache = null;
  }

  async listAll(): Promise<ApiRecord[]> {
    if (this.cache && Date.now() - this.cache.at < this.cacheTtlMs) return this.cache.rows;

    const { data, error } = await this.client
      .from('apis_with_capabilities')
      .select('*')
      .eq('is_active', true);

    if (error) {
      logger.error({ error }, 'Failed to load catalogue from Supabase');
      throw new HttpError(502, 'catalogue_unavailable', 'Could not read the API catalogue.');
    }
    const rows = (data as Row[]).map(toRecord);
    this.cache = { rows, at: Date.now() };
    return rows;
  }

  async listByCapability(capability: CapabilityId): Promise<ApiRecord[]> {
    const all = await this.listAll();
    return all.filter((a) => a.capabilities.includes(capability));
  }

  async search(query: ApiListQuery): Promise<Paginated<ApiRecord>> {
    // Filtering in the application keeps behaviour identical to the in-memory
    // repository. At catalogue scale - hundreds of rows, not millions - the
    // cost is a rounding error and the consistency is worth more.
    const all = await this.listAllIncludingInactive();
    return applyQuery(all, query);
  }

  private async listAllIncludingInactive(): Promise<ApiRecord[]> {
    const { data, error } = await this.client.from('apis_with_capabilities').select('*');
    if (error) throw new HttpError(502, 'catalogue_unavailable', error.message);
    return (data as Row[]).map(toRecord);
  }

  async getById(id: string): Promise<ApiRecord | null> {
    const { data, error } = await this.client
      .from('apis_with_capabilities')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new HttpError(502, 'catalogue_unavailable', error.message);
    return data ? toRecord(data as Row) : null;
  }

  async getBySlug(slug: string): Promise<ApiRecord | null> {
    const { data, error } = await this.client
      .from('apis_with_capabilities')
      .select('*')
      .eq('slug', slug)
      .maybeSingle();
    if (error) throw new HttpError(502, 'catalogue_unavailable', error.message);
    return data ? toRecord(data as Row) : null;
  }

  async create(input: ApiUpsert): Promise<ApiRecord> {
    const { data, error } = await this.client
      .from('apis')
      .insert(toColumns(input))
      .select('id')
      .single();
    if (error) {
      if (error.code === '23505') throw HttpError.conflict(`Slug "${input.slug}" is already taken.`);
      throw new HttpError(400, 'insert_failed', error.message);
    }
    await this.replaceCapabilities(data.id as string, input.capabilities);
    this.invalidate();
    const created = await this.getById(data.id as string);
    if (!created) throw new HttpError(500, 'insert_failed', 'Row vanished after insert.');
    return created;
  }

  async update(id: string, input: Partial<ApiUpsert>): Promise<ApiRecord> {
    const columns = toColumns(input);
    if (Object.keys(columns).length > 0) {
      const { error } = await this.client.from('apis').update(columns).eq('id', id);
      if (error) throw new HttpError(400, 'update_failed', error.message);
    }
    if (input.capabilities) await this.replaceCapabilities(id, input.capabilities);
    this.invalidate();
    const updated = await this.getById(id);
    if (!updated) throw HttpError.notFound(`No API with id ${id}.`);
    return updated;
  }

  private async replaceCapabilities(apiId: string, capabilities: CapabilityId[]): Promise<void> {
    await this.client.from('api_capabilities').delete().eq('api_id', apiId);
    if (capabilities.length === 0) return;
    const { error } = await this.client
      .from('api_capabilities')
      .insert(capabilities.map((capability) => ({ api_id: apiId, capability, strength: 1.0 })));
    if (error) throw new HttpError(400, 'update_failed', error.message);
  }

  async remove(id: string): Promise<void> {
    const { error } = await this.client.from('apis').delete().eq('id', id);
    if (error) throw new HttpError(400, 'delete_failed', error.message);
    this.invalidate();
  }

  async listCategories(): Promise<ApiCategory[]> {
    const { data, error } = await this.client
      .from('api_categories')
      .select('id, slug, name, description')
      .order('sort_order');
    if (error) throw new HttpError(502, 'catalogue_unavailable', error.message);
    return data as ApiCategory[];
  }

  async createCategory(input: Omit<ApiCategory, 'id'>): Promise<ApiCategory> {
    const { data, error } = await this.client
      .from('api_categories')
      .insert({ slug: input.slug, name: input.name, description: input.description })
      .select('id, slug, name, description')
      .single();
    if (error) throw new HttpError(400, 'insert_failed', error.message);
    return data as ApiCategory;
  }

  async updateCategory(
    id: string,
    input: Partial<Omit<ApiCategory, 'id'>>,
  ): Promise<ApiCategory> {
    const { data, error } = await this.client
      .from('api_categories')
      .update(input)
      .eq('id', id)
      .select('id, slug, name, description')
      .single();
    if (error) throw new HttpError(400, 'update_failed', error.message);
    return data as ApiCategory;
  }

  async removeCategory(id: string): Promise<void> {
    const { error } = await this.client.from('api_categories').delete().eq('id', id);
    if (error) {
      if (error.code === '23503') {
        throw HttpError.conflict('This category still has APIs in it. Move or delete them first.');
      }
      throw new HttpError(400, 'delete_failed', error.message);
    }
  }

  async logRecommendation(entry: RecommendationLogEntry): Promise<void> {
    if (!config.logRequests) return;
    // Never let analytics break a user-facing request.
    const { error } = await this.client.from('recommendation_requests').insert({
      idea: entry.idea.slice(0, 4000),
      stage: entry.stage ?? null,
      region: entry.region ?? null,
      expected_users: entry.expectedUsers ?? null,
      extracted_features: entry.features,
      recommended_slugs: entry.recommendedSlugs,
      llm_used: entry.llmUsed,
      duration_ms: entry.durationMs,
    });
    if (error) logger.warn({ error }, 'Could not log recommendation request');
  }
}

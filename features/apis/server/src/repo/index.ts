/**
 * Data access.
 *
 * One interface, two implementations. The engine never learns which one it is
 * talking to, which is what lets the whole product run with no credentials and
 * still behave identically once Supabase is configured.
 */
import type {
  ApiCategory,
  ApiListQuery,
  ApiRecord,
  ApiUpsert,
  CapabilityId,
  Paginated,
} from '@vwp/shared';

import { config } from '../config.js';
import { logger } from '../lib/logger.js';
import { MemoryRepo } from './memory.js';
import { SupabaseRepo } from './supabase.js';

export interface CatalogueRepo {
  readonly kind: 'memory' | 'supabase';
  /** Every active API. Cached by callers; the catalogue changes rarely. */
  listAll(): Promise<ApiRecord[]>;
  listByCapability(capability: CapabilityId): Promise<ApiRecord[]>;
  search(query: ApiListQuery): Promise<Paginated<ApiRecord>>;
  getById(id: string): Promise<ApiRecord | null>;
  getBySlug(slug: string): Promise<ApiRecord | null>;
  create(input: ApiUpsert): Promise<ApiRecord>;
  update(id: string, input: Partial<ApiUpsert>): Promise<ApiRecord>;
  remove(id: string): Promise<void>;
  listCategories(): Promise<ApiCategory[]>;
  createCategory(input: Omit<ApiCategory, 'id'>): Promise<ApiCategory>;
  updateCategory(id: string, input: Partial<Omit<ApiCategory, 'id'>>): Promise<ApiCategory>;
  removeCategory(id: string): Promise<void>;
  logRecommendation(entry: RecommendationLogEntry): Promise<void>;
}

export interface RecommendationLogEntry {
  idea: string;
  stage?: string;
  region?: string;
  expectedUsers?: number;
  features: string[];
  recommendedSlugs: string[];
  llmUsed: boolean;
  durationMs: number;
}

let instance: CatalogueRepo | null = null;

export function getRepo(): CatalogueRepo {
  if (instance) return instance;
  if (config.supabase.enabled) {
    logger.info('Catalogue backed by Supabase');
    instance = new SupabaseRepo();
  } else {
    logger.info('No Supabase credentials found, using the bundled in-memory catalogue');
    instance = new MemoryRepo();
  }
  return instance;
}

/** Tests need to swap the repository without touching module state elsewhere. */
export function setRepo(repo: CatalogueRepo | null): void {
  instance = repo;
}

/* ------------------------------------------------------------------ */
/* shared filtering, used by both implementations                      */
/* ------------------------------------------------------------------ */

export function applyQuery(
  rows: ApiRecord[],
  query: ApiListQuery,
): Paginated<ApiRecord> {
  let items = rows;

  if (query.q?.trim()) {
    const needle = query.q.trim().toLowerCase();
    items = items.filter((api) =>
      [api.name, api.description, api.bestFor, ...api.tags, ...api.capabilities]
        .join(' ')
        .toLowerCase()
        .includes(needle),
    );
  }
  if (query.categoryId) items = items.filter((a) => a.categoryId === query.categoryId);
  if (query.capability) items = items.filter((a) => a.capabilities.includes(query.capability!));
  if (query.difficulty) items = items.filter((a) => a.difficulty === query.difficulty);
  if (query.requiresApiKey !== undefined) {
    items = items.filter((a) => a.requiresApiKey === query.requiresApiKey);
  }

  const sort = query.sort ?? 'popularity';
  items = [...items].sort((a, b) => {
    if (sort === 'name') return a.name.localeCompare(b.name);
    if (sort === 'updated') return (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '');
    return b.popularityScore - a.popularityScore || a.name.localeCompare(b.name);
  });

  const page = Math.max(1, query.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, query.pageSize ?? 20));
  const total = items.length;

  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    page,
    pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

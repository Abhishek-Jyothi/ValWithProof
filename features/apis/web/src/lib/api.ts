/**
 * Typed HTTP client.
 *
 * Every response type comes from @vwp/shared, the same file the server builds
 * against, so a change to the wire format breaks the build here rather than
 * producing undefined at runtime in front of a user.
 */
import type {
  ApiCategory,
  ApiListQuery,
  ApiRecord,
  ApiUpsert,
  CapabilityId,
  Paginated,
  RecommendationRequest,
  RecommendationResponse,
  UrlValidationResult,
} from '@vwp/shared';

const BASE_URL: string =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ??
  'http://localhost:4000';

export class ApiClientError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  adminToken?: string;
  signal?: AbortSignal;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.adminToken) headers.Authorization = `Bearer ${options.adminToken}`;

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    // A network failure is the most likely error in development, and "Failed
    // to fetch" tells the user nothing actionable.
    throw new ApiClientError(
      0,
      'network_error',
      `Could not reach the API at ${BASE_URL}. Is the server running?`,
    );
  }

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  const payload: unknown = text ? safeParse(text) : null;

  if (!response.ok) {
    const body = (payload ?? {}) as { error?: string; message?: string; details?: unknown };
    throw new ApiClientError(
      response.status,
      body.error ?? 'request_failed',
      body.message ?? `Request failed with status ${response.status}.`,
      body.details,
    );
  }

  return payload as T;
}

function safeParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return { message: text.slice(0, 300) };
  }
}

/* ------------------------------------------------------------------ */

export const api = {
  health: () =>
    request<{
      status: string;
      mode: string;
      storage: string;
      llm: { enabled: boolean; model?: string };
      adminWrites: boolean;
    }>('/health'),

  recommend: (body: RecommendationRequest, signal?: AbortSignal) =>
    request<RecommendationResponse>('/api/recommend', { method: 'POST', body, signal }),

  /** Cheap preview used while the user is still typing. */
  previewFeatures: (idea: string, signal?: AbortSignal) =>
    request<{ features: string[]; detectedRegion: string | null; audience: string }>(
      '/api/recommend/features',
      { method: 'POST', body: { idea }, signal },
    ),

  capabilities: () => request<{ capabilities: CapabilityId[] }>('/api/capabilities'),

  listApis: (query: ApiListQuery = {}) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') params.set(key, String(value));
    }
    const qs = params.toString();
    return request<Paginated<ApiRecord>>(`/api/apis${qs ? `?${qs}` : ''}`);
  },

  getApi: (id: string) => request<ApiRecord>(`/api/apis/${encodeURIComponent(id)}`),

  categories: () => request<{ categories: ApiCategory[] }>('/api/categories'),

  /* ---- admin ------------------------------------------------------- */

  validateKeyUrl: (url: string | null, website: string, adminToken: string) =>
    request<UrlValidationResult>('/api/apis/validate-url', {
      method: 'POST',
      body: { url, website },
      adminToken,
    }),

  createApi: (body: ApiUpsert, adminToken: string) =>
    request<ApiRecord>('/api/apis', { method: 'POST', body, adminToken }),

  updateApi: (id: string, body: Partial<ApiUpsert>, adminToken: string) =>
    request<ApiRecord>(`/api/apis/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body,
      adminToken,
    }),

  deleteApi: (id: string, adminToken: string) =>
    request<void>(`/api/apis/${encodeURIComponent(id)}`, { method: 'DELETE', adminToken }),

  importApis: (apis: ApiUpsert[], adminToken: string) =>
    request<{ imported: number; apis: ApiRecord[] }>('/api/apis/import', {
      method: 'POST',
      body: { apis },
      adminToken,
    }),

  createCategory: (body: Omit<ApiCategory, 'id'>, adminToken: string) =>
    request<ApiCategory>('/api/categories', { method: 'POST', body, adminToken }),

  deleteCategory: (id: string, adminToken: string) =>
    request<void>(`/api/categories/${encodeURIComponent(id)}`, { method: 'DELETE', adminToken }),
};

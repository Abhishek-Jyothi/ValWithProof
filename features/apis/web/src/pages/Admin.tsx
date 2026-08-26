import { useCallback, useEffect, useState } from 'react';

import {
  CAPABILITIES,
  CAPABILITY_LABELS,
  type ApiCategory,
  type ApiRecord,
  type ApiUpsert,
  type CapabilityId,
  type Difficulty,
  type UrlValidationResult,
} from '@vwp/shared';

import { GetApiKeyButton } from '../components/GetApiKeyButton';
import { Badge, EmptyState, ErrorBox, Monogram, Spinner } from '../components/ui';
import { ApiClientError, api } from '../lib/api';

const DIFFICULTIES: Difficulty[] = ['Easy', 'Moderate', 'Advanced'];
const PRICING_MODELS = [
  'Free', 'Free Tier', 'Free + Usage', 'Usage Based', 'Subscription', 'Freemium', 'Open Source',
] as const;

const emptyDraft = (categoryId: string): ApiUpsert => ({
  categoryId,
  name: '',
  slug: '',
  website: 'https://',
  documentationUrl: 'https://',
  apiKeyUrl: null,
  requiresApiKey: false,
  pricingModel: 'Free Tier',
  freeTier: null,
  pricingNotes: null,
  costModel: null,
  difficulty: 'Easy',
  popularityScore: 50,
  documentationScore: 50,
  communityScore: 50,
  reliabilityScore: 50,
  scalabilityScore: 50,
  logoUrl: null,
  description: '',
  bestFor: '',
  sdkLanguages: [],
  installCommand: null,
  capabilities: [],
  alternatives: [],
  regions: [],
  tags: [],
  isActive: true,
});

export function Admin(): JSX.Element {
  const [token, setToken] = useState<string>(
    () => localStorage.getItem('vwp_admin_token') ?? (import.meta.env.VITE_ADMIN_TOKEN as string) ?? '',
  );
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [rows, setRows] = useState<ApiRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [keyFilter, setKeyFilter] = useState<'' | 'true' | 'false'>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [draft, setDraft] = useState<ApiUpsert | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const pageSize = 20;

  useEffect(() => {
    localStorage.setItem('vwp_admin_token', token);
  }, [token]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, cats] = await Promise.all([
        api.listApis({
          q: search || undefined,
          categoryId: categoryFilter || undefined,
          requiresApiKey: keyFilter === '' ? undefined : keyFilter === 'true',
          page,
          pageSize,
        }),
        api.categories(),
      ]);
      setRows(list.items);
      setTotal(list.total);
      setCategories(cats.categories);
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught : null);
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, keyFilter, page]);

  // Debounced so typing in the search box does not fire a request per keystroke.
  useEffect(() => {
    const timer = setTimeout(() => void load(), 250);
    return () => clearTimeout(timer);
  }, [load]);

  const startCreate = (): void => {
    setEditingId(null);
    setDraft(emptyDraft(categories[0]?.id ?? ''));
  };

  const startEdit = (record: ApiRecord): void => {
    setEditingId(record.id);
    const { id, categoryName, createdAt, updatedAt, ...rest } = record;
    void id;
    void categoryName;
    void createdAt;
    void updatedAt;
    setDraft(rest);
  };

  const save = async (): Promise<void> => {
    if (!draft) return;
    setSaving(true);
    setError(null);
    try {
      if (editingId) await api.updateApi(editingId, draft, token);
      else await api.createApi(draft, token);
      setDraft(null);
      setEditingId(null);
      await load();
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught : null);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (record: ApiRecord): Promise<void> => {
    if (!window.confirm(`Delete ${record.name}? This cannot be undone.`)) return;
    try {
      await api.deleteApi(record.id, token);
      await load();
    } catch (caught) {
      setError(caught instanceof ApiClientError ? caught : null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Catalogue admin</h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {total} APIs. The engine can only ever recommend what is in here, so this list is the
            product's ceiling.
          </p>
        </div>
        <div className="flex items-end gap-2">
          <div>
            <label htmlFor="token" className="block text-[11px] font-medium text-slate-600">
              Admin token
            </label>
            <input
              id="token"
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="ADMIN_TOKEN"
              className="mt-1 w-52 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs focus:border-slate-400 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={startCreate}
            disabled={!token}
            className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-40"
          >
            Add API
          </button>
        </div>
      </header>

      {!token ? (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          Reads work without a token. Paste the server's ADMIN_TOKEN to create, edit or delete.
        </div>
      ) : null}

      {/* ---- filters ------------------------------------------------ */}
      <div className="mt-5 flex flex-wrap gap-2">
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search name, description, tags or capability…"
          className="min-w-[16rem] flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-400 focus:outline-none"
        />
        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 px-2.5 py-2 text-sm"
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={keyFilter}
          onChange={(e) => {
            setKeyFilter(e.target.value as typeof keyFilter);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 px-2.5 py-2 text-sm"
        >
          <option value="">Key: any</option>
          <option value="true">Needs an API key</option>
          <option value="false">No key required</option>
        </select>
      </div>

      {error ? (
        <div className="mt-4">
          <ErrorBox
            title="Request failed"
            message={error.message}
            details={
              error.details ? (
                <pre className="overflow-x-auto whitespace-pre-wrap">
                  {JSON.stringify(error.details, null, 1)}
                </pre>
              ) : null
            }
          />
        </div>
      ) : null}

      {/* ---- table -------------------------------------------------- */}
      <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-6">
            <Spinner label="Loading catalogue…" />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-6">
            <EmptyState title="Nothing matches" message="Try clearing the filters." />
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2 font-medium">API</th>
                <th className="px-4 py-2 font-medium">Capabilities</th>
                <th className="px-4 py-2 font-medium">Key page</th>
                <th className="px-4 py-2 text-right font-medium">Score</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((record) => (
                <tr key={record.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <Monogram name={record.name} logoUrl={record.logoUrl} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">{record.name}</p>
                        <p className="truncate text-[11px] text-slate-500">
                          {record.categoryName} · {record.difficulty} · {record.pricingModel}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {record.capabilities.slice(0, 3).map((c) => (
                        <Badge key={c}>{CAPABILITY_LABELS[c]}</Badge>
                      ))}
                      {record.capabilities.length > 3 ? (
                        <Badge>+{record.capabilities.length - 3}</Badge>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <GetApiKeyButton api={record} size="sm" />
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-slate-600">
                    {record.popularityScore}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => startEdit(record)}
                      className="rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void remove(record)}
                      disabled={!token}
                      className="rounded px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-30"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {totalPages > 1 ? (
        <div className="mt-3 flex items-center justify-between text-xs text-slate-600">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="rounded-lg px-3 py-1.5 ring-1 ring-inset ring-slate-200 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="rounded-lg px-3 py-1.5 ring-1 ring-inset ring-slate-200 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      ) : null}

      {draft ? (
        <ApiEditor
          draft={draft}
          categories={categories}
          token={token}
          saving={saving}
          isEdit={Boolean(editingId)}
          onChange={setDraft}
          onCancel={() => {
            setDraft(null);
            setEditingId(null);
          }}
          onSave={() => void save()}
        />
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* editor                                                              */
/* ------------------------------------------------------------------ */

function ApiEditor({
  draft,
  categories,
  token,
  saving,
  isEdit,
  onChange,
  onCancel,
  onSave,
}: {
  draft: ApiUpsert;
  categories: ApiCategory[];
  token: string;
  saving: boolean;
  isEdit: boolean;
  onChange: (next: ApiUpsert) => void;
  onCancel: () => void;
  onSave: () => void;
}): JSX.Element {
  const [validation, setValidation] = useState<UrlValidationResult | null>(null);
  const [validating, setValidating] = useState(false);

  const set = <K extends keyof ApiUpsert>(key: K, value: ApiUpsert[K]): void =>
    onChange({ ...draft, [key]: value });

  /**
   * Live URL validation.
   *
   * Runs against the server rather than duplicating the rule in the browser,
   * so what the admin sees while typing is exactly what will be enforced on
   * save. A client-side copy would drift.
   */
  useEffect(() => {
    if (!draft.apiKeyUrl || !token) {
      setValidation(null);
      return;
    }
    const timer = setTimeout(async () => {
      setValidating(true);
      try {
        setValidation(await api.validateKeyUrl(draft.apiKeyUrl, draft.website, token));
      } catch {
        setValidation(null);
      } finally {
        setValidating(false);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [draft.apiKeyUrl, draft.website, token]);

  const keyUrlOk = !draft.apiKeyUrl || validation?.ok === true;
  const canSave = Boolean(
    token && draft.name && draft.slug && draft.categoryId && draft.description && keyUrlOk && !saving,
  );

  const csv = (values: string[]): string => values.join(', ');
  const parseCsv = (value: string): string[] =>
    value.split(',').map((v) => v.trim()).filter(Boolean);

  return (
    <div className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4 backdrop-blur-sm">
      <div className="my-8 w-full max-w-3xl rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            {isEdit ? `Edit ${draft.name}` : 'Add an API'}
          </h2>
          <button type="button" onClick={onCancel} className="text-sm text-slate-500 hover:text-slate-900">
            Close
          </button>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Name">
            <input
              value={draft.name}
              onChange={(e) => {
                const name = e.target.value;
                onChange({
                  ...draft,
                  name,
                  slug: isEdit ? draft.slug : name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
                });
              }}
              className={inputClass}
            />
          </Field>

          <Field label="Slug" hint="Lowercase, hyphens only. Used as a stable id.">
            <input value={draft.slug} onChange={(e) => set('slug', e.target.value)} className={inputClass} />
          </Field>

          <Field label="Category">
            <select
              value={draft.categoryId}
              onChange={(e) => set('categoryId', e.target.value)}
              className={inputClass}
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Difficulty">
            <select
              value={draft.difficulty}
              onChange={(e) => set('difficulty', e.target.value as Difficulty)}
              className={inputClass}
            >
              {DIFFICULTIES.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </Field>

          <Field label="Website">
            <input value={draft.website} onChange={(e) => set('website', e.target.value)} className={inputClass} />
          </Field>

          <Field label="Documentation URL">
            <input
              value={draft.documentationUrl}
              onChange={(e) => set('documentationUrl', e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>

        {/* ---- api key url, the part that needs care ----------------- */}
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-800">API key page</label>
            <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
              <input
                type="checkbox"
                checked={!draft.requiresApiKey && !draft.apiKeyUrl}
                onChange={(e) =>
                  onChange({
                    ...draft,
                    apiKeyUrl: e.target.checked ? null : draft.apiKeyUrl,
                    requiresApiKey: !e.target.checked,
                  })
                }
              />
              This service needs no API key
            </label>
          </div>

          {draft.requiresApiKey || draft.apiKeyUrl ? (
            <>
              <input
                value={draft.apiKeyUrl ?? ''}
                onChange={(e) =>
                  onChange({
                    ...draft,
                    apiKeyUrl: e.target.value || null,
                    requiresApiKey: true,
                  })
                }
                placeholder="https://dashboard.provider.com/api-keys"
                className={`${inputClass} mt-2`}
              />

              <div className="mt-2 min-h-[1.5rem] text-[11px]">
                {validating ? (
                  <span className="text-slate-500">Checking the domain…</span>
                ) : validation ? (
                  validation.ok ? (
                    <span className="text-emerald-700">
                      ✓ On {validation.expectedDomains.join(' / ')}. This is the provider's own page.
                    </span>
                  ) : (
                    <ul className="list-disc space-y-0.5 pl-4 text-rose-700">
                      {validation.problems.map((p) => (
                        <li key={p}>{p}</li>
                      ))}
                    </ul>
                  )
                ) : !token ? (
                  <span className="text-amber-700">Enter the admin token to validate this URL.</span>
                ) : null}
              </div>

              {/* Preview: exactly the component the user will see on a card. */}
              <div className="mt-3 flex items-center gap-3 border-t border-slate-200 pt-3">
                <span className="text-[11px] font-medium text-slate-500">Preview</span>
                <GetApiKeyButton
                  api={{
                    name: draft.name || 'This API',
                    website: draft.website,
                    apiKeyUrl: draft.apiKeyUrl,
                    requiresApiKey: draft.requiresApiKey,
                  }}
                  size="sm"
                />
              </div>
            </>
          ) : (
            <p className="mt-2 text-[11px] text-slate-500">
              Cards will show a “No API key required” badge instead of a button.
            </p>
          )}
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Pricing model">
            <select
              value={draft.pricingModel}
              onChange={(e) => set('pricingModel', e.target.value as ApiUpsert['pricingModel'])}
              className={inputClass}
            >
              {PRICING_MODELS.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </Field>

          <Field label="Free tier" hint="Shown verbatim on the card.">
            <input
              value={draft.freeTier ?? ''}
              onChange={(e) => set('freeTier', e.target.value || null)}
              className={inputClass}
            />
          </Field>
        </div>

        <div className="mt-4 space-y-4">
          <Field label="Description">
            <textarea
              value={draft.description}
              onChange={(e) => set('description', e.target.value)}
              rows={2}
              className={inputClass}
            />
          </Field>

          <Field label="Best for" hint="One sentence. Used in explanations when no model is available.">
            <input value={draft.bestFor} onChange={(e) => set('bestFor', e.target.value)} className={inputClass} />
          </Field>

          <Field label="Capabilities" hint="What this API can be recommended for. Nothing outside this list is possible.">
            <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 p-2">
              <div className="flex flex-wrap gap-1">
                {CAPABILITIES.map((capability) => {
                  const selected = draft.capabilities.includes(capability);
                  return (
                    <button
                      key={capability}
                      type="button"
                      onClick={() =>
                        set(
                          'capabilities',
                          selected
                            ? draft.capabilities.filter((c) => c !== capability)
                            : [...draft.capabilities, capability as CapabilityId],
                        )
                      }
                      className={`rounded-full px-2 py-0.5 text-[11px] transition ${
                        selected ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {CAPABILITY_LABELS[capability]}
                    </button>
                  );
                })}
              </div>
            </div>
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="SDK languages" hint="Comma separated.">
              <input
                value={csv(draft.sdkLanguages)}
                onChange={(e) => set('sdkLanguages', parseCsv(e.target.value))}
                className={inputClass}
              />
            </Field>
            <Field label="Install command">
              <input
                value={draft.installCommand ?? ''}
                onChange={(e) => set('installCommand', e.target.value || null)}
                className={inputClass}
              />
            </Field>
            <Field label="Alternatives" hint="Slugs, comma separated.">
              <input
                value={csv(draft.alternatives)}
                onChange={(e) => set('alternatives', parseCsv(e.target.value))}
                className={inputClass}
              />
            </Field>
            <Field label="Regions" hint="ISO codes where this is unusually strong, e.g. IN.">
              <input
                value={csv(draft.regions)}
                onChange={(e) => set('regions', parseCsv(e.target.value.toUpperCase()))}
                className={inputClass}
              />
            </Field>
          </div>

          <div>
            <span className="text-xs font-medium text-slate-700">Editorial scores</span>
            <div className="mt-2 grid gap-3 sm:grid-cols-5">
              {(
                [
                  ['popularityScore', 'Popularity'],
                  ['documentationScore', 'Docs'],
                  ['communityScore', 'Community'],
                  ['reliabilityScore', 'Reliability'],
                  ['scalabilityScore', 'Scalability'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="text-[11px] text-slate-600">
                  {label}
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={draft[key]}
                    onChange={(e) => set(key, Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1 text-xs"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" onClick={onCancel} className="rounded-lg px-3 py-2 text-sm text-slate-600">
            Cancel
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={!canSave}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
          >
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create API'}
          </button>
        </div>
      </div>
    </div>
  );
}

const inputClass =
  'w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm focus:border-slate-400 focus:outline-none';

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}): JSX.Element {
  return (
    <label className="block">
      <span className="text-xs font-medium text-slate-700">{label}</span>
      {children}
      {hint ? <span className="mt-0.5 block text-[11px] text-slate-400">{hint}</span> : null}
    </label>
  );
}

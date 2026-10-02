import { useEffect, useMemo, useState } from 'react';

import type {
  BudgetPreference,
  CapabilityId,
  ProjectStage,
  RecommendationRequest,
} from '@vwp/shared';

import { ApiCard } from '../components/ApiCard';
import { CostPanel, FeaturePanel, RoadmapPanel, StackPanel } from '../components/Panels';
import { EmptyState, ErrorBox, SkeletonCard, Spinner } from '../components/ui';
import { useRecommendation } from '../hooks/useRecommendation';
import { api } from '../lib/api';

/* The APIs page has its own idea box again (2 Oct 2026), EMPTY by default.
   It used to show the gateway's held idea (?idea=) and run it on arrival,
   which is why the same database/auth answer appeared on every visit. Now the
   founder types what they are building and the suggestions follow that text. */

const STAGES: { value: ProjectStage; label: string; hint: string }[] = [
  { value: 'prototype', label: 'Prototype', hint: 'Free tiers and speed matter most' },
  { value: 'mvp', label: 'MVP', hint: 'Balanced: ship it, but do not paint yourself in' },
  { value: 'growth', label: 'Growth', hint: 'Reliability starts to outweigh convenience' },
  { value: 'scale', label: 'Scale', hint: 'Uptime and headroom above all' },
];

const BUDGETS: { value: BudgetPreference; label: string }[] = [
  { value: 'free_first', label: 'Cheapest possible' },
  { value: 'balanced', label: 'Balanced' },
  { value: 'performance_first', label: 'Best available' },
];

export function Home(): JSX.Element {
  const [idea, setIdea] = useState('');
  const [stage, setStage] = useState<ProjectStage>('mvp');
  const [budget, setBudget] = useState<BudgetPreference>('balanced');
  const [region, setRegion] = useState('');
  const [expectedUsers, setExpectedUsers] = useState<number | undefined>(undefined);
  const [removed, setRemoved] = useState<Set<CapabilityId>>(new Set());
  const [health, setHealth] = useState<{ mode: string; llm: { enabled: boolean } } | null>(null);

  const { data, loading, error, progressLabel, run } = useRecommendation();

  useEffect(() => {
    api.health().then(setHealth).catch(() => setHealth(null));
  }, []);


  const canSubmit = idea.trim().length >= 15 && !loading;

  const buildRequest = (overrides: Partial<RecommendationRequest> = {}): RecommendationRequest => ({
    idea: idea.trim(),
    stage,
    budget,
    region: region || undefined,
    expectedUsers,
    capabilityOverrides: removed.size > 0 ? { remove: [...removed] } : undefined,
    ...overrides,
  });

  const submit = (event?: React.FormEvent): void => {
    event?.preventDefault();
    if (!canSubmit) return;
    void run(buildRequest());
  };

  const toggleFeature = (capability: CapabilityId): void => {
    const next = new Set(removed);
    if (next.has(capability)) next.delete(capability);
    else next.add(capability);
    setRemoved(next);
    if (data) void run(buildRequest({ capabilityOverrides: { remove: [...next] } }));
  };

  const grouped = useMemo(() => {
    if (!data) return { core: [], supporting: [], optional: [] };
    return {
      core: data.recommendations.filter((r) => r.priority === 'core'),
      supporting: data.recommendations.filter((r) => r.priority === 'supporting'),
      optional: data.recommendations.filter((r) => r.priority === 'optional'),
    };
  }, [data]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* ---- input ------------------------------------------------- */}
      <form onSubmit={submit} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <label htmlFor="idea-input" className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
          Your idea
        </label>
        <textarea
          id="idea-input"
          value={idea}
          autoComplete="off"
          onChange={(e) => setIdea(e.target.value.slice(0, 4000))}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit();
          }}
          rows={4}
          placeholder="e.g. A marketplace where students book tutors over video calls and pay by UPI, with reminders on WhatsApp."
          className="mt-1.5 w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
        />
        <p className="mt-1 text-[11px] leading-snug text-slate-400">
          Say what the product does — payments, video, maps, chat, uploads, login. Suggestions come only from what you write.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div>
            <span className="text-xs font-medium text-slate-700">Stage</span>
            <div className="mt-1.5 grid grid-cols-2 gap-1">
              {STAGES.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  title={option.hint}
                  onClick={() => setStage(option.value)}
                  className={`rounded-lg px-2 py-1.5 text-xs font-medium transition ${
                    stage === option.value
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="text-xs font-medium text-slate-700">Priority</span>
            <div className="mt-1.5 flex flex-col gap-1">
              {BUDGETS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setBudget(option.value)}
                  className={`rounded-lg px-2 py-1.5 text-xs font-medium transition ${
                    budget === option.value
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="region" className="text-xs font-medium text-slate-700">
              Main market (optional)
            </label>
            <input
              id="region"
              value={region}
              onChange={(e) => setRegion(e.target.value.toUpperCase().slice(0, 2))}
              placeholder="IN"
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs uppercase focus:border-slate-400 focus:outline-none"
            />
            <p className="mt-1 text-[11px] leading-snug text-slate-400">
              Two-letter country code. Changes payment and compliance ranking — IN puts UPI
              providers first.
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={!canSubmit}
            className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? 'Working…' : data ? 'Re-run with these settings' : 'Recommend APIs'}
          </button>
          {loading ? <Spinner label={progressLabel} /> : null}
          {!loading && idea.trim().length > 0 && idea.trim().length < 15 ? (
            <span className="text-xs text-slate-500">
              That idea is short. A longer description extracts more of the features you would
              actually have to build.
            </span>
          ) : null}
          {health ? (
            <span className="ml-auto text-[11px] text-slate-400" title={health.mode}>
              {health.llm.enabled ? 'LLM extraction on' : 'Deterministic mode'}
            </span>
          ) : null}
        </div>
      </form>

      {/* ---- results ------------------------------------------------ */}
      {error ? (
        <div className="mt-6">
          <ErrorBox
            title="That request did not go through"
            message={error.message}
            details={
              error.details ? (
                <pre className="overflow-x-auto whitespace-pre-wrap">
                  {JSON.stringify(error.details, null, 1)}
                </pre>
              ) : null
            }
            onRetry={submit}
          />
        </div>
      ) : null}

      {loading && !data ? (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : null}

      {data ? (
        <div className="mt-6 space-y-6">
          <FeaturePanel
            features={data.extracted}
            removed={removed as Set<string>}
            onToggle={(f) => toggleFeature(f.capability)}
          />

          {data.meta.warnings.length > 0 ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-xs font-semibold text-amber-900">Worth knowing</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-amber-800">
                {data.meta.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
            <div className="space-y-6">
              <RecommendationGroup
                title="Core — the product does not exist without these"
                items={grouped.core}
              />
              <RecommendationGroup
                title="Supporting — needed for a usable product"
                items={grouped.supporting}
              />
              <RecommendationGroup
                title="Optional — sensible additions you could defer"
                items={grouped.optional}
              />

              {data.recommendations.length === 0 ? (
                <EmptyState
                  title="No recommendations"
                  message="Nothing in the catalogue matched the features extracted from this idea. Try describing what the product does for its users rather than how it is built."
                />
              ) : null}
            </div>

            <aside className="space-y-6">
              {data.costEstimate ? (
                <CostPanel
                  estimate={data.costEstimate}
                  onUsersChange={(users) => {
                    setExpectedUsers(users);
                    void run(buildRequest({ expectedUsers: users }));
                  }}
                />
              ) : null}
              {data.stack ? <StackPanel stack={data.stack} /> : null}
              <RoadmapPanel steps={data.roadmap} />

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-[11px] leading-snug text-slate-500">
                <p className="font-medium text-slate-700">How this was produced</p>
                <p className="mt-1">
                  {data.meta.catalogueSize} APIs searched · features extracted by{' '}
                  {data.meta.extractionSource === 'llm' ? 'a language model plus rules' : 'rules only'} ·
                  explanations {data.meta.explanationSource === 'llm' ? 'written by a model' : 'generated from the score breakdown'} ·{' '}
                  {data.meta.durationMs} ms{data.meta.cached ? ' (cached)' : ''}.
                </p>
                <p className="mt-2">
                  Every API above was read out of the catalogue. The model never chooses one, and
                  anything it names that is not in the database is discarded before you see it.
                </p>
              </div>
            </aside>
          </div>
        </div>
      ) : null}

      {!data && !loading && !error ? (
        <div className="mt-6">
          <EmptyState
            title={idea.trim() ? 'Ready when you are' : 'Describe your idea'}
            message={
              idea.trim()
                ? 'Press Recommend APIs. Each feature your text mentions is matched to real APIs from a vetted catalogue, ranked for your stage, budget and market.'
                : 'Type what you are building in the box above. The APIs suggested are the ones your words call for — nothing is assumed.'
            }
          />
        </div>
      ) : null}
    </div>
  );
}

function RecommendationGroup({
  title,
  items,
}: {
  title: string;
  items: import('@vwp/shared').Recommendation[];
}): JSX.Element {
  if (items.length === 0) return <></>;
  return (
    <section>
      <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h2>
      <div className="grid gap-4 xl:grid-cols-2">
        {items.map((recommendation) => (
          <ApiCard key={recommendation.capability} recommendation={recommendation} />
        ))}
      </div>
    </section>
  );
}

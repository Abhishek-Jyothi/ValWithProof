import type {
  CostEstimate,
  ExtractedFeature,
  RoadmapStep,
  StackRecommendation,
} from '@vwp/shared';

import { Badge, Tooltip } from './ui';

/* ------------------------------------------------------------------ */
/* Extracted features                                                  */
/* ------------------------------------------------------------------ */

/**
 * Shown above the cards because it is the step users do not expect.
 *
 * The interesting ones are the features with no evidence quote: those were
 * inferred rather than read, which is the difference between this and a
 * keyword search. Marking them makes the reasoning visible instead of
 * mysterious.
 */
export function FeaturePanel({
  features,
  onToggle,
  removed,
}: {
  features: ExtractedFeature[];
  onToggle?: (feature: ExtractedFeature) => void;
  removed?: Set<string>;
}): JSX.Element {
  const inferred = features.filter((f) => !f.evidence).length;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">
          {features.length} features extracted from your idea
        </h2>
        <p className="text-xs text-slate-500">
          {inferred} inferred rather than stated
          {onToggle ? ' · click any chip to exclude it' : ''}
        </p>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {features.map((feature) => {
          const isRemoved = removed?.has(feature.capability) ?? false;
          const tone =
            feature.priority === 'core' ? 'violet' : feature.priority === 'supporting' ? 'blue' : 'neutral';

          return (
            <Tooltip
              key={feature.capability}
              label={
                feature.evidence
                  ? `From your idea: “${feature.evidence}” — ${feature.reason}`
                  : `Not stated in your idea. ${feature.reason}`
              }
            >
              <button
                type="button"
                onClick={onToggle ? () => onToggle(feature) : undefined}
                disabled={!onToggle}
                className={`rounded-full transition ${isRemoved ? 'opacity-35 line-through' : ''} ${
                  onToggle ? 'cursor-pointer hover:brightness-95' : 'cursor-default'
                }`}
              >
                <Badge tone={tone}>
                  {!feature.evidence ? <span className="text-[9px]">◇</span> : null}
                  {feature.label}
                  <span className="ml-0.5 tabular-nums opacity-60">
                    {Math.round(feature.confidence * 100)}
                  </span>
                </Badge>
              </button>
            </Tooltip>
          );
        })}
      </div>

      <p className="mt-3 text-[11px] leading-snug text-slate-400">
        ◇ marks a capability the engine inferred from what you described rather than one you named.
        Confidence is shown as a percentage.
      </p>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Cost                                                                */
/* ------------------------------------------------------------------ */

export function CostPanel({
  estimate,
  onUsersChange,
}: {
  estimate: CostEstimate;
  onUsersChange?: (users: number) => void;
}): JSX.Element {
  const max = Math.max(...estimate.lines.map((l) => l.total), 1);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">Estimated monthly cost</h2>
        <p className="text-lg font-semibold tabular-nums text-slate-900">
          ${estimate.monthlyTotal.toFixed(2)}
          <span className="ml-1 text-xs font-normal text-slate-500">/ month</span>
        </p>
      </div>

      {onUsersChange ? (
        <div className="mt-3 flex items-center gap-3">
          <label htmlFor="users" className="shrink-0 text-xs text-slate-600">
            At {estimate.expectedUsers.toLocaleString()} monthly users
          </label>
          <input
            id="users"
            type="range"
            min={1}
            max={6}
            step={1}
            defaultValue={usersToStep(estimate.expectedUsers)}
            onChange={(e) => onUsersChange(stepToUsers(Number(e.target.value)))}
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-slate-200 accent-slate-900"
          />
        </div>
      ) : null}

      {estimate.lines.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">
          No cost model is recorded for these APIs yet.
        </p>
      ) : (
        <ul className="mt-4 space-y-2">
          {estimate.lines.map((line) => (
            <li key={line.apiName} className="text-xs">
              <div className="flex items-center gap-2">
                <span className="w-32 shrink-0 truncate text-slate-700">{line.apiName}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${line.withinFreeTier ? 'bg-emerald-400' : 'bg-slate-700'}`}
                    style={{ width: `${Math.max(2, (line.total / max) * 100)}%` }}
                  />
                </div>
                <span className="w-20 shrink-0 text-right tabular-nums text-slate-600">
                  {line.withinFreeTier ? 'free' : `$${line.total.toFixed(2)}`}
                </span>
              </div>
              <p className="pl-[8.5rem] text-[11px] text-slate-400">
                ~{line.estimatedUnits.toLocaleString()} {line.unit}
              </p>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-4 border-t border-slate-100 pt-3 text-[11px] leading-snug text-slate-500">
        {estimate.note}
      </p>
    </section>
  );
}

const STEPS = [100, 1_000, 10_000, 50_000, 100_000, 500_000];
const stepToUsers = (step: number): number => STEPS[step - 1] ?? 1_000;
const usersToStep = (users: number): number => {
  const index = STEPS.findIndex((s) => s >= users);
  return index === -1 ? STEPS.length : index + 1;
};

/* ------------------------------------------------------------------ */
/* Stack                                                               */
/* ------------------------------------------------------------------ */

export function StackPanel({ stack }: { stack: StackRecommendation }): JSX.Element {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-slate-900">Recommended stack</h2>
      <p className="mt-1 text-xs leading-snug text-slate-500">{stack.summary}</p>

      <ul className="mt-4 divide-y divide-slate-100">
        {stack.choices.map((choice) => (
          <li key={choice.layer} className="flex items-start gap-3 py-2.5">
            <span className="w-28 shrink-0 text-xs font-medium text-slate-500">{choice.layer}</span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                {choice.url ? (
                  <a
                    href={choice.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="truncate text-sm font-medium text-slate-900 underline decoration-slate-300 underline-offset-2 hover:decoration-slate-900"
                  >
                    {choice.choice}
                  </a>
                ) : (
                  <span className="truncate text-sm font-medium text-slate-900">{choice.choice}</span>
                )}
                {choice.apiId ? <Badge tone="green">from catalogue</Badge> : <Badge>editorial</Badge>}
              </div>
              <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{choice.reason}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Roadmap                                                             */
/* ------------------------------------------------------------------ */

export function RoadmapPanel({ steps }: { steps: RoadmapStep[] }): JSX.Element {
  if (steps.length === 0) return <></>;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-slate-900">Integration order</h2>
      <p className="mt-1 text-xs text-slate-500">
        Ordered by what unblocks the most work, not by score.
      </p>

      <ol className="mt-4 space-y-3">
        {steps.map((step) => (
          <li key={step.capability} className="flex gap-3">
            <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-slate-900 text-[11px] font-semibold text-white">
              {step.order}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-slate-800">
                <span className="font-medium">{step.label}</span>
                <span className="text-slate-500"> with {step.api}</span>
                <span className="ml-2 text-[11px] text-slate-400">≈ {step.effort}</span>
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                {step.note}
                {step.unblocks.length > 0 ? ` Unblocks: ${step.unblocks.join(', ')}.` : ''}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

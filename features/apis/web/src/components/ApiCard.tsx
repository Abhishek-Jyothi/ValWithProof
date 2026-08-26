import { useState } from 'react';

import type { Recommendation, RecommendedApi } from '@vwp/shared';

import { GetApiKeyButton } from './GetApiKeyButton';
import { Badge, Clamp, Monogram, PurposeBox, ScoreRing, StarRating, Tooltip } from './ui';

const DIFFICULTY_TONE = {
  Easy: 'green',
  Moderate: 'amber',
  Advanced: 'red',
} as const;

const PRIORITY_TONE = {
  core: 'violet',
  supporting: 'blue',
  optional: 'neutral',
} as const;

/**
 * One recommendation: the winner, why it won, and what it beat.
 *
 * The score breakdown is collapsed by default but always present. A number
 * with no derivation is an assertion, and the point of this product is that a
 * founder can check the reasoning rather than take it on faith.
 */
export function ApiCard({ recommendation }: { recommendation: Recommendation }): JSX.Element {
  const [showSignals, setShowSignals] = useState(false);
  const [showAlternatives, setShowAlternatives] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedName, setCopiedName] = useState(false);

  const api = recommendation.recommended;

  const copyInstall = async (): Promise<void> => {
    if (!api.installCommand) return;
    try {
      await navigator.clipboard.writeText(api.installCommand);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked; the command is visible on screen anyway */
    }
  };

  const copyName = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(api.name);
      setCopiedName(true);
      setTimeout(() => setCopiedName(false), 1600);
    } catch {
      /* clipboard blocked; the name is on screen and selectable */
    }
  };

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:border-slate-300 hover:shadow-lg motion-reduce:hover:translate-y-0">
      <header className="flex items-start gap-3">
        <Monogram name={api.name} logoUrl={api.logoUrl} />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-[18px] font-bold tracking-tight text-slate-900">
              {api.name}
            </h3>
            <Badge tone={PRIORITY_TONE[recommendation.priority]}>
              {recommendation.feature}
            </Badge>
            {recommendation.priority === 'core' ? null : (
              <Tooltip
                label={`Confidence ${Math.round(recommendation.confidence * 100)}% — how sure the extractor is that your idea needs this.`}
              >
                <Badge tone="neutral">{Math.round(recommendation.confidence * 100)}% sure</Badge>
              </Tooltip>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <StarRating score={api.score} />
            <span className="truncate text-xs text-slate-500">
              {api.categoryName ?? 'Uncategorised'} · {api.pricingModel}
              {api.freeTier ? ` · ${api.freeTier}` : ''}
            </span>
          </div>
        </div>

        <ScoreRing score={api.score} />
      </header>

      {/* --- purpose: the primary element after the name -------------- */}
      <PurposeBox purpose={api.purpose} generated={api.purposeGenerated} />

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Badge tone={DIFFICULTY_TONE[api.difficulty]}>{api.difficulty} to integrate</Badge>
        {api.sdkLanguages.slice(0, 3).map((lang) => (
          <Badge key={lang}>{lang}</Badge>
        ))}
        {api.sdkLanguages.length > 3 ? (
          <Tooltip label={api.sdkLanguages.join(', ')}>
            <Badge>+{api.sdkLanguages.length - 3} more SDKs</Badge>
          </Tooltip>
        ) : null}
      </div>

      {api.installCommand ? (
        <button
          type="button"
          onClick={copyInstall}
          className="group mt-3 flex w-full items-center justify-between gap-2 rounded-lg bg-slate-900 px-3 py-2 text-left font-mono text-xs text-slate-100 transition hover:bg-slate-800"
          title="Copy to clipboard"
        >
          <span className="truncate">{api.installCommand}</span>
          <span className="shrink-0 text-[10px] uppercase tracking-wide text-slate-400 group-hover:text-slate-200">
            {copied ? 'copied' : 'copy'}
          </span>
        </button>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <a
          href={api.documentationUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 ring-1 ring-inset ring-slate-200 transition hover:-translate-y-0.5 hover:bg-slate-50 hover:ring-slate-300 motion-reduce:hover:translate-y-0"
        >
          View Documentation
        </a>
        <button
          type="button"
          onClick={copyName}
          className={`rounded-lg px-3 py-2 text-sm font-medium ring-1 ring-inset transition hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 ${
            copiedName
              ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
              : 'text-slate-700 ring-slate-200 hover:bg-slate-50 hover:ring-slate-300'
          }`}
        >
          {copiedName ? 'Copied' : 'Copy API Name'}
        </button>
        <GetApiKeyButton api={api} />
      </div>

      {/* --- score breakdown ------------------------------------------ */}
      <div className="mt-4 border-t border-slate-100 pt-3">
        <Clamp lines={3} className="text-sm leading-relaxed text-slate-600">
          {api.why}
          {api.whyGenerated ? null : (
            <Tooltip label="Written from the score breakdown rather than by a language model. The facts are identical; the prose is stiffer.">
              <span className="ml-1 cursor-help align-middle text-[10px] uppercase tracking-wide text-slate-400">
                rule-written
              </span>
            </Tooltip>
          )}
        </Clamp>

        <button
          type="button"
          onClick={() => setShowSignals((v) => !v)}
          className="mt-2 flex w-full items-center justify-between text-left text-xs font-medium text-slate-600 hover:text-slate-900"
          aria-expanded={showSignals}
        >
          <span>Why it scored {api.score}</span>
          <Chevron open={showSignals} />
        </button>

        {showSignals ? (
          <ul className="mt-2 space-y-1.5">
            {api.signals.map((signal) => (
              <li key={signal.key} className="text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-40 shrink-0 text-slate-600">{signal.label}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={signal.weight === 0 ? 'h-full rounded-full bg-emerald-400' : 'h-full rounded-full bg-slate-700'}
                      style={{ width: `${signal.value}%` }}
                    />
                  </div>
                  <span className="w-16 shrink-0 text-right tabular-nums text-slate-500">
                    {signal.weight > 0 ? `${signal.value} × ${signal.weight}` : 'bonus'}
                  </span>
                </div>
                <p className="ml-0 mt-0.5 pl-[10.5rem] text-[11px] leading-snug text-slate-500">
                  {signal.detail}
                </p>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {/* --- alternatives --------------------------------------------- */}
      {recommendation.alternatives.length > 0 ? (
        <div className="mt-3 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => setShowAlternatives((v) => !v)}
            className="flex w-full items-center justify-between text-left text-xs font-medium text-slate-600 hover:text-slate-900"
            aria-expanded={showAlternatives}
          >
            <span>
              {recommendation.alternatives.length} alternative
              {recommendation.alternatives.length === 1 ? '' : 's'}:{' '}
              {recommendation.alternatives.map((a) => a.name).join(', ')}
            </span>
            <Chevron open={showAlternatives} />
          </button>

          {showAlternatives ? (
            <div className="mt-2 space-y-2">
              {recommendation.alternatives.map((alt) => (
                <AlternativeRow key={alt.id} api={alt} />
              ))}

              {recommendation.ruledOut.length > 0 ? (
                <details className="rounded-lg bg-slate-50 px-3 py-2">
                  <summary className="cursor-pointer text-xs font-medium text-slate-600">
                    Also considered and ruled out
                  </summary>
                  <ul className="mt-2 space-y-1">
                    {recommendation.ruledOut.map((entry) => (
                      <li key={entry.name}>
                        <Clamp
                          lines={2}
                          className="text-[11px] leading-snug text-slate-500"
                          buttonClassName="text-[11px] font-semibold text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline"
                        >
                          <span className="font-medium text-slate-700">{entry.name}</span> — {entry.reason}
                        </Clamp>
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* --- tags ------------------------------------------------------ */}
      {api.tags.length > 0 ? (
        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
          {api.tags.slice(0, 6).map((tag) => (
            <span
              key={tag}
              className="rounded-md bg-slate-50 px-2 py-1 text-xs font-medium text-slate-600 ring-1 ring-inset ring-slate-200"
            >
              {tag}
            </span>
          ))}
        </div>
      ) : null}
    </article>
  );
}

function AlternativeRow({ api }: { api: RecommendedApi }): JSX.Element {
  return (
    <div className="rounded-lg border border-slate-150 bg-slate-50 p-3">
      <div className="flex items-start gap-2.5">
        <Monogram name={api.name} logoUrl={api.logoUrl} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-medium text-slate-800">{api.name}</span>
            <span className="shrink-0 rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-500 ring-1 ring-slate-200">
              {api.score}
            </span>
          </div>
          <Clamp
            lines={2}
            className="mt-0.5 text-xs leading-snug text-slate-600"
            buttonClassName="mt-0.5 text-[11px] font-semibold text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline"
          >
            {api.why}
          </Clamp>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <a
              href={api.documentationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded px-2 py-1 text-[11px] font-medium text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-white"
            >
              Docs
            </a>
            <GetApiKeyButton api={api} size="sm" />
          </div>
        </div>
      </div>
    </div>
  );
}

function Chevron({ open }: { open: boolean }): JSX.Element {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      className={`h-4 w-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M5.3 7.3a1 1 0 0 1 1.4 0L10 10.58l3.3-3.3a1 1 0 1 1 1.4 1.42l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 0-1.42Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';

/* ------------------------------------------------------------------ */
/* Clamp                                                               */
/* ------------------------------------------------------------------ */

/**
 * Collapse long prose to a fixed number of lines behind a Read more toggle.
 *
 * The toggle is rendered only when the text genuinely overflows, which is a
 * measurement rather than a guess: a character-count heuristic is wrong at
 * every width except the one it was tuned at, and a "Read more" that expands
 * to reveal nothing is worse than no affordance at all.
 *
 * Overflow is re-measured while collapsed and left alone once expanded. When
 * expanded, scrollHeight equals clientHeight by definition, so measuring then
 * would conclude the text fits and remove the control the user just used.
 */
export function Clamp({
  lines = 3,
  className = '',
  buttonClassName = 'mt-1 text-xs font-semibold text-slate-600 underline-offset-2 hover:text-slate-900 hover:underline',
  moreLabel = 'Read more',
  lessLabel = 'Show less',
  children,
}: {
  lines?: number;
  className?: string;
  buttonClassName?: string;
  moreLabel?: string;
  lessLabel?: string;
  children: ReactNode;
}): JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || expanded) return undefined;

    const measure = (): void => setOverflows(el.scrollHeight - el.clientHeight > 1);
    measure();

    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [expanded, children]);

  const clamped: CSSProperties = {
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: lines,
    overflow: 'hidden',
  };

  return (
    <>
      <div ref={ref} className={className} style={expanded ? undefined : clamped}>
        {children}
      </div>
      {overflows ? (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className={buttonClassName}
          aria-expanded={expanded}
        >
          {expanded ? lessLabel : moreLabel}
        </button>
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Monogram                                                            */
/* ------------------------------------------------------------------ */

/**
 * Logo fallback.
 *
 * Catalogue rows ship with logo_url null on purpose: pulling provider logos
 * from a third-party favicon service would mean every card in the product
 * depends on someone else's uptime and leaks which APIs a user is looking at.
 * A generated monogram is deterministic, offline, and never shows a broken
 * image. A curator can still paste a self-hosted URL in the admin panel.
 */
const MONOGRAM_COLOURS = [
  'bg-indigo-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-500',
  'bg-sky-500', 'bg-violet-500', 'bg-teal-500', 'bg-orange-500',
];

export function Monogram({
  name,
  logoUrl,
  size = 'md',
}: {
  name: string;
  logoUrl?: string | null;
  size?: 'sm' | 'md';
}): JSX.Element {
  const dimensions = size === 'sm' ? 'h-8 w-8 text-xs' : 'h-11 w-11 text-sm';

  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt=""
        /* The one place that stays genuinely white. Vendor logos are drawn for
           light backgrounds and most are dark-on-transparent — on navy, half of
           them would vanish. A white chip keeps every logo legible. */
        className={`${dimensions} shrink-0 rounded-lg object-contain bg-[#F8F8F9] p-0.5 ring-1 ring-slate-200`}
        loading="lazy"
      />
    );
  }

  const initials = name
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  const colour = MONOGRAM_COLOURS[hash % MONOGRAM_COLOURS.length]!;

  return (
    <div
      className={`${dimensions} ${colour} shrink-0 rounded-lg grid place-items-center font-semibold text-white`}
      aria-hidden="true"
    >
      {initials || '?'}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Badge                                                               */
/* ------------------------------------------------------------------ */

type Tone = 'neutral' | 'green' | 'amber' | 'red' | 'blue' | 'violet';

const TONES: Record<Tone, string> = {
  neutral: 'bg-slate-100 text-slate-700 ring-slate-200',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  red: 'bg-rose-50 text-rose-700 ring-rose-200',
  blue: 'bg-sky-50 text-sky-700 ring-sky-200',
  violet: 'bg-violet-50 text-violet-700 ring-violet-200',
};

export function Badge({
  children,
  tone = 'neutral',
  title,
}: {
  children: ReactNode;
  tone?: Tone;
  title?: string;
}): JSX.Element {
  return (
    <span
      title={title}
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Tooltip                                                             */
/* ------------------------------------------------------------------ */

/**
 * CSS-only tooltip. Uses group-hover and focus-within so it appears for
 * keyboard users too, which a hover-only implementation would not.
 */
export function Tooltip({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}): JSX.Element {
  return (
    <span className="group relative inline-flex focus-within:z-20 hover:z-20">
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 w-max max-w-[16rem] -translate-x-1/2 scale-95 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-normal leading-snug text-white opacity-0 shadow-lg transition duration-150 group-hover:scale-100 group-hover:opacity-100 group-focus-within:scale-100 group-focus-within:opacity-100"
      >
        {label}
      </span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Score ring                                                          */
/* ------------------------------------------------------------------ */

export function ScoreRing({ score }: { score: number }): JSX.Element {
  const clamped = Math.max(0, Math.min(100, score));
  const circumference = 2 * Math.PI * 16;
  const filled = (circumference * clamped) / 100;
  const colour =
    clamped >= 85 ? 'stroke-emerald-500' : clamped >= 70 ? 'stroke-sky-500' : clamped >= 55 ? 'stroke-amber-500' : 'stroke-slate-400';

  return (
    <div className="relative h-11 w-11 shrink-0" title={`Composite score ${score} out of 100`}>
      <svg viewBox="0 0 40 40" className="h-11 w-11 -rotate-90">
        <circle cx="20" cy="20" r="16" fill="none" className="stroke-slate-200" strokeWidth="4" />
        <circle
          cx="20"
          cy="20"
          r="16"
          fill="none"
          className={colour}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${circumference}`}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-xs font-semibold tabular-nums text-slate-800">
        {Math.round(score)}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Star rating                                                         */
/* ------------------------------------------------------------------ */

/**
 * The composite score, rendered for people who do not want to read a number.
 *
 * Rounded to the nearest half star, and the numeral is always shown beside it.
 * Stars on their own are the vaguest possible summary of a 0-100 score, so
 * they are decoration on top of the real figure rather than a replacement for
 * it - the ring and the breakdown below still carry the derivation.
 */
export function StarRating({ score, label }: { score: number; label?: string }): JSX.Element {
  const outOfFive = Math.max(0, Math.min(5, Math.round((score / 100) * 10) / 2));
  const title = label ?? `${outOfFive} out of 5, from a composite score of ${Math.round(score)}/100`;

  return (
    <span className="inline-flex items-center gap-1.5" title={title}>
      <span className="inline-flex" role="img" aria-label={title}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} fill={Math.max(0, Math.min(1, outOfFive - (i - 1)))} />
        ))}
      </span>
      <span className="text-xs font-medium tabular-nums text-slate-400">
        {outOfFive.toFixed(1)}
      </span>
    </span>
  );
}

function Star({ fill }: { fill: number }): JSX.Element {
  const id = `star-${Math.round(fill * 100)}`;
  return (
    <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" aria-hidden="true">
      <defs>
        <linearGradient id={id}>
          <stop offset={`${fill * 100}%`} stopColor="#a2acb8" />
          <stop offset={`${fill * 100}%`} stopColor="#e7e9ec" />
        </linearGradient>
      </defs>
      <path
        fill={fill >= 1 ? '#a2acb8' : fill <= 0 ? '#e7e9ec' : `url(#${id})`}
        d="M10 1.6l2.4 5 5.5.8-4 3.9.95 5.5L10 14.2l-4.85 2.6.95-5.5-4-3.9 5.5-.8z"
      />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Purpose                                                             */
/* ------------------------------------------------------------------ */

/**
 * "Why this API?" - the paragraph that answers the question a founder
 * actually arrived with.
 *
 * It is the loudest block on the card by design. Everything else here
 * (scores, signals, alternatives) answers "is this the *best* choice", which
 * only matters once you already accept the API belongs in your product at all.
 * This answers the earlier question, so it sits above the evidence rather than
 * inside a disclosure, and it keeps its tint when the card lifts on hover.
 */
export function PurposeBox({
  purpose,
  generated,
}: {
  purpose: string;
  generated: boolean;
}): JSX.Element {
  return (
    <section className="mt-4 rounded-xl border border-blue-100 border-l-4 border-l-blue-600 bg-blue-50 p-4">
      <div className="flex items-center gap-2">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-[18px] w-[18px] shrink-0 text-blue-600"
          aria-hidden="true"
        >
          <path d="M9 18h6M10 22h4" />
          <path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2h6c0-.8.4-1.5 1-2A7 7 0 0 0 12 2z" />
        </svg>
        <h4 className="text-[18px] font-bold leading-tight tracking-tight text-blue-900">
          Why this API?
        </h4>
        {generated ? null : (
          <Tooltip label="Assembled from the catalogue record rather than written by a language model. Same facts, stiffer prose.">
            <span className="cursor-help text-[10px] uppercase tracking-wide text-blue-400">
              rule-written
            </span>
          </Tooltip>
        )}
      </div>
      <Clamp
        lines={3}
        className="mt-2 text-[15px] leading-relaxed text-blue-950/90"
        buttonClassName="mt-1.5 text-xs font-semibold text-blue-700 underline-offset-2 hover:text-blue-900 hover:underline"
      >
        {purpose}
      </Clamp>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* States                                                              */
/* ------------------------------------------------------------------ */

export function Spinner({ label }: { label?: string }): JSX.Element {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-slate-600">
      <span
        className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-700"
        role="status"
        aria-label={label ?? 'Loading'}
      />
      {label}
    </span>
  );
}

export function ErrorBox({
  title,
  message,
  details,
  onRetry,
}: {
  title: string;
  message: string;
  details?: ReactNode;
  onRetry?: () => void;
}): JSX.Element {
  return (
    <div className="rounded-xl border border-rose-200 bg-rose-50 p-4">
      <p className="text-sm font-semibold text-rose-900">{title}</p>
      <p className="mt-1 text-sm text-rose-800">{message}</p>
      {details ? <div className="mt-2 text-xs text-rose-700">{details}</div> : null}
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 rounded-lg bg-rose-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-rose-700"
        >
          Try again
        </button>
      ) : null}
    </div>
  );
}

export function SkeletonCard(): JSX.Element {
  return (
    <div className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-center gap-3">
        <div className="h-11 w-11 rounded-lg bg-slate-200" />
        <div className="flex-1 space-y-2">
          <div className="h-4 w-1/3 rounded bg-slate-200" />
          <div className="h-3 w-1/4 rounded bg-slate-100" />
        </div>
        <div className="h-11 w-11 rounded-full bg-slate-200" />
      </div>
      <div className="mt-4 space-y-2">
        <div className="h-3 w-full rounded bg-slate-100" />
        <div className="h-3 w-5/6 rounded bg-slate-100" />
      </div>
      <div className="mt-4 flex gap-2">
        <div className="h-8 w-24 rounded-lg bg-slate-100" />
        <div className="h-8 w-24 rounded-lg bg-slate-100" />
        <div className="h-8 w-28 rounded-lg bg-slate-200" />
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  message,
}: {
  title: string;
  message: string;
}): JSX.Element {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
      <p className="text-sm font-semibold text-slate-700">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">{message}</p>
    </div>
  );
}

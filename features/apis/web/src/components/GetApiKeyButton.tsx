import { useMemo } from 'react';

import type { ApiRecord } from '@vwp/shared';

import { Badge, Tooltip } from './ui';

/**
 * The Get API Key button.
 *
 * Four distinct states, because "show a button if the URL exists" is not
 * actually the requirement:
 *
 *   1. no key needed        the service genuinely works without one, so we say
 *                           so rather than showing a button that goes nowhere
 *   2. key page known       open the provider's own page in a new tab
 *   3. key needed, no page  we know a key is required but have no vetted URL,
 *                           so the button is disabled and says why
 *   4. url fails validation the recorded URL is not on the provider's domain,
 *                           so we refuse to open it at all
 *
 * State 4 is the one that matters. This button tells a user to go and create a
 * secret; if a bad row ever reaches the client, sending them somewhere
 * off-domain would make the product a phishing delivery mechanism. The server
 * validates on write and the database has CHECK constraints, and this checks
 * again at the point of click, because that is the only check that is
 * guaranteed to run against the URL actually being opened.
 */

interface Props {
  api: Pick<ApiRecord, 'name' | 'website' | 'apiKeyUrl' | 'requiresApiKey'> &
    Partial<Pick<ApiRecord, 'source'>>;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
}

type KeyState =
  | { kind: 'not-required' }
  | { kind: 'ready'; url: string }
  | { kind: 'missing' }
  | { kind: 'untrusted'; reason: string };

/** Approximate eTLD+1. Mirrors the server rule; see server/src/lib/urls.ts. */
function registrableDomain(hostname: string): string {
  const multiPart = new Set([
    'co.uk', 'org.uk', 'ac.uk', 'co.in', 'com.au', 'co.jp', 'com.br',
    'co.nz', 'com.sg', 'co.za', 'com.mx',
  ]);
  const host = hostname.toLowerCase().replace(/^www\./, '');
  const labels = host.split('.');
  if (labels.length <= 2) return host;
  const lastTwo = labels.slice(-2).join('.');
  return multiPart.has(lastTwo) ? labels.slice(-3).join('.') : lastTwo;
}

/**
 * Providers whose console lives on a different registrable domain from their
 * marketing site. Kept in sync with RELATED_DOMAINS on the server.
 */
const RELATED: Record<string, string[]> = {
  'google.dev': ['google.com'],
  'firebase.google.com': ['google.com'],
  'mapsplatform.google.com': ['google.com'],
  'aws.amazon.com': ['amazon.com'],
  'sendgrid.com': ['twilio.com'],
};

export function resolveKeyState(api: Props['api']): KeyState {
  if (!api.requiresApiKey && !api.apiKeyUrl) return { kind: 'not-required' };
  if (!api.apiKeyUrl) return { kind: 'missing' };

  let target: URL;
  let site: URL;
  try {
    target = new URL(api.apiKeyUrl);
    site = new URL(api.website);
  } catch {
    return { kind: 'untrusted', reason: 'The recorded link is not a valid URL.' };
  }

  if (target.protocol !== 'https:') {
    return { kind: 'untrusted', reason: 'The link is not https, so we will not open it.' };
  }

  const targetDomain = registrableDomain(target.hostname);
  const siteHost = site.hostname.toLowerCase().replace(/^www\./, '');
  const siteDomain = registrableDomain(site.hostname);
  const allowed = [siteDomain, ...(RELATED[siteHost] ?? []), ...(RELATED[siteDomain] ?? [])];

  if (!allowed.includes(targetDomain)) {
    return {
      kind: 'untrusted',
      reason: `The link points at ${targetDomain}, which is not ${api.name}'s own domain.`,
    };
  }

  return { kind: 'ready', url: target.toString() };
}

export function GetApiKeyButton({ api, size = 'md', fullWidth = false }: Props): JSX.Element {
  const state = useMemo(() => resolveKeyState(api), [api]);

  const padding = size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-sm';
  const width = fullWidth ? 'w-full justify-center' : '';
  const base = `inline-flex items-center gap-1.5 rounded-lg font-medium transition ${padding} ${width}`;

  if (state.kind === 'not-required') {
    return (
      <Tooltip label={`${api.name} works without an API key, so there is nothing to generate.`}>
        <Badge tone="green">
          <CheckIcon />
          No API key required
        </Badge>
      </Tooltip>
    );
  }

  if (state.kind === 'missing') {
    return (
      <Tooltip label="We do not have a verified link to this provider's key page yet. Open their website and look for the dashboard.">
        <button
          type="button"
          disabled
          className={`${base} cursor-not-allowed bg-slate-100 text-slate-400 ring-1 ring-inset ring-slate-200`}
        >
          <KeyIcon />
          API key page unavailable
        </button>
      </Tooltip>
    );
  }

  if (state.kind === 'untrusted') {
    return (
      <Tooltip label={`${state.reason} We only ever link to a provider's own site, so this button is disabled.`}>
        <button
          type="button"
          disabled
          className={`${base} cursor-not-allowed bg-rose-50 text-rose-500 ring-1 ring-inset ring-rose-200`}
        >
          <WarningIcon />
          Link not verified
        </button>
      </Tooltip>
    );
  }

  const open = (): void => {
    // noopener stops the opened page reaching back through window.opener;
    // noreferrer stops us leaking the referring page to the provider.
    window.open(state.url, '_blank', 'noopener,noreferrer');
  };

  /**
   * Curated links were opened by a person and land on the key page itself.
   * Directory links were derived from the provider's own domain and pass the
   * same validation, but nobody has confirmed the destination is the console
   * rather than the marketing site. Same button, honest label.
   */
  const label =
    api.source === 'directory'
      ? `Opens ${new URL(state.url).hostname}, the provider's own site. This link was derived from the directory import rather than individually verified, so you may land on their homepage instead of the key page.`
      : 'Open the official provider page to generate your API key.';

  return (
    <Tooltip label={label}>
      <button
        type="button"
        onClick={open}
        className={`${base} bg-slate-900 text-white shadow-sm hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2`}
        aria-label={`Get an API key for ${api.name} — opens ${new URL(state.url).hostname} in a new tab`}
      >
        <KeyIcon />
        Get API key
        <ExternalIcon />
      </button>
    </Tooltip>
  );
}

/* --- icons: inline so the app has no icon-library dependency -------- */

function KeyIcon(): JSX.Element {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M8 7a5 5 0 1 1 1.9 3.92l-.62.62H8v1.25a.75.75 0 0 1-.75.75H6v1.25a.75.75 0 0 1-.75.75H3.5a1 1 0 0 1-1-1v-1.79c0-.26.1-.52.3-.7l4.28-4.29A5 5 0 0 1 8 7Zm5-1.75a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function ExternalIcon(): JSX.Element {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-3 w-3 opacity-70" aria-hidden="true">
      <path d="M11 3a1 1 0 1 0 0 2h2.59l-6.3 6.29a1 1 0 1 0 1.42 1.42L15 6.41V9a1 1 0 1 0 2 0V4a1 1 0 0 0-1-1h-5Z" />
      <path d="M5 5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-3a1 1 0 1 0-2 0v3H5V7h3a1 1 0 0 0 0-2H5Z" />
    </svg>
  );
}

function CheckIcon(): JSX.Element {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M16.7 5.3a1 1 0 0 1 0 1.4l-7.5 7.5a1 1 0 0 1-1.4 0l-3.5-3.5a1 1 0 1 1 1.4-1.4l2.8 2.79 6.8-6.79a1 1 0 0 1 1.4 0Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function WarningIcon(): JSX.Element {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="h-3.5 w-3.5" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M8.49 3.17c.67-1.16 2.35-1.16 3.02 0l5.6 9.7c.67 1.16-.17 2.6-1.51 2.6H4.4c-1.34 0-2.18-1.44-1.51-2.6l5.6-9.7ZM10 7a.75.75 0 0 1 .75.75v3a.75.75 0 0 1-1.5 0v-3A.75.75 0 0 1 10 7Zm0 7a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — error tracking, without a dependency.

   The gateway has no npm dependencies on purpose, so this speaks Sentry's
   envelope protocol directly over fetch rather than pulling in @sentry/node.
   What it reports:

     • an exception thrown out of a request handler (the 500 path),
     • an unhandled promise rejection,
     • an uncaught exception (flushed before the process exits),
     • any error-level log line — the gateway logs every upstream failure
       (Supabase, Razorpay, SMTP, Google) at `error`, so this is the widest
       net with the fewest call sites.

   Off unless SENTRY_DSN is set. Everything sent goes through the log's
   redactor first, so a token that may not reach the log may not reach
   Sentry either. Rate-limited and de-duplicated so a failure loop cannot
   become a bill.
   ───────────────────────────────────────────────────────────────────────── */

import { randomUUID } from 'node:crypto';
import { hostname } from 'node:os';
import { redact, onErrorLine } from './log.js';

const DSN = String(process.env.SENTRY_DSN || '').trim();
const ENVIRONMENT = process.env.SENTRY_ENVIRONMENT || (process.env.NODE_ENV === 'production' ? 'production' : 'development');
const RELEASE = process.env.SENTRY_RELEASE || process.env.RENDER_GIT_COMMIT || undefined;

let endpoint = null;
let publicKey = null;
try {
  if (DSN) {
    const u = new URL(DSN);
    publicKey = u.username;
    const projectId = u.pathname.replace(/^\/+/, '');
    endpoint = `${u.protocol}//${u.host}/api/${projectId}/envelope/`;
  }
} catch { endpoint = null; }

export const enabled = () => Boolean(endpoint && publicKey);

/* ── rate limit and de-duplication ───────────────────────────────────────── */
const PER_MINUTE = 30;
const DEDUPE_MS = 60_000;
let windowStart = 0;
let sentInWindow = 0;
const lastSeen = new Map();

function allow(fingerprint) {
  const now = Date.now();
  if (now - windowStart > 60_000) { windowStart = now; sentInWindow = 0; }
  if (sentInWindow >= PER_MINUTE) return false;
  const prev = lastSeen.get(fingerprint);
  if (prev && now - prev < DEDUPE_MS) return false;
  lastSeen.set(fingerprint, now);
  if (lastSeen.size > 500) lastSeen.delete(lastSeen.keys().next().value);
  sentInWindow++;
  return true;
}

/* ── stack parsing ───────────────────────────────────────────────────────── */
function framesFrom(stack) {
  const frames = [];
  for (const line of String(stack || '').split('\n').slice(1)) {
    const m = line.match(/^\s*at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?$/);
    if (!m) continue;
    const file = m[2].replace(/^file:\/\//, '');
    frames.push({
      function: m[1] || '<anonymous>',
      filename: file,
      abs_path: file,
      lineno: Number(m[3]),
      colno: Number(m[4]),
      in_app: !file.includes('node_modules') && !file.startsWith('node:'),
    });
  }
  return frames.reverse(); // Sentry wants the oldest frame first
}

const pending = new Set();

function send(event) {
  if (!enabled()) return;
  const eventId = randomUUID().replace(/-/g, '');
  const body = [
    JSON.stringify({ event_id: eventId, sent_at: new Date().toISOString(), dsn: DSN }),
    JSON.stringify({ type: 'event' }),
    JSON.stringify({
      event_id: eventId,
      timestamp: Date.now() / 1000,
      platform: 'node',
      environment: ENVIRONMENT,
      release: RELEASE,
      server_name: process.env.RENDER_INSTANCE_ID || hostname(),
      ...event,
    }),
  ].join('\n');
  const p = fetch(endpoint, {
    method: 'POST',
    headers: {
      'content-type': 'application/x-sentry-envelope',
      'x-sentry-auth': `Sentry sentry_version=7, sentry_key=${publicKey}, sentry_client=vwp-gateway/1.0`,
    },
    body,
    signal: AbortSignal.timeout(5000),
  }).catch(() => { /* error tracking must never become an error */ })
    .finally(() => pending.delete(p));
  pending.add(p);
}

/**
 * Report an exception. `context` may carry { request: {method, url}, tags, extra, level }.
 */
export function captureException(err, context = {}) {
  if (!enabled()) return;
  try {
    const e = err instanceof Error ? err : new Error(String(err));
    const type = e.name || 'Error';
    const value = redact(e.message || String(e)).slice(0, 2000);
    if (!allow(`${type}:${value}`)) return;
    send({
      level: context.level || 'error',
      exception: { values: [{ type, value, stacktrace: { frames: framesFrom(e.stack) } }] },
      request: context.request ? {
        method: context.request.method,
        url: redact(String(context.request.url || '').split('?')[0]),
      } : undefined,
      tags: { component: 'gateway', ...(context.tags || {}) },
      extra: context.extra,
    });
  } catch { /* never throw from the reporter */ }
}

/** Report a plain message (an error-level log line with no exception). */
export function captureMessage(message, level = 'error', tags = {}) {
  if (!enabled()) return;
  try {
    const text = redact(String(message)).trim().slice(0, 2000);
    if (!text) return;
    /* De-duplicate on the line with its numbers taken out, so "retry 3 of 5"
       and "retry 4 of 5" are one issue rather than two. */
    if (!allow(`msg:${text.replace(/\d+/g, '#')}`)) return;
    send({ level, message: { formatted: text }, tags: { component: 'gateway', ...tags } });
  } catch { /* never throw from the reporter */ }
}

/** Wait (bounded) for in-flight reports — used just before the process exits. */
export async function flush(timeoutMs = 2000) {
  if (!pending.size) return;
  await Promise.race([Promise.allSettled([...pending]), new Promise((r) => setTimeout(r, timeoutMs))]);
}

/* Every error-level log line becomes an event. An Error argument is reported
   as an exception (with its stack); otherwise the line is a message. Lines
   that the crash handlers / request handler report themselves are tagged
   [CRASH]/[FATAL]/[HTTP] … failed and skipped here so they are not doubled. */
onErrorLine((args) => {
  if (!enabled()) return;
  const err = args.find((a) => a instanceof Error);
  const text = args.filter((a) => !(a instanceof Error)).map((a) => {
    if (typeof a === 'string') return a;
    try { return JSON.stringify(a); } catch { return String(a); }
  }).join(' ');
  if (/\[(CRASH|FATAL)\]|\[HTTP\] [A-Z]+ .* failed —/.test(text)) return;
  if (err) captureException(err, { extra: text ? { log: redact(text).slice(0, 1000) } : undefined });
  else captureMessage(text);
});

/* Uncaught failures. Registered alongside log.js's crash handlers (which do
   the logging and the exit); these only report. */
process.on('unhandledRejection', (reason) => {
  if (['EPIPE', 'ECONNRESET', 'ERR_STREAM_DESTROYED', 'ERR_STREAM_WRITE_AFTER_END', 'ECANCELED'].includes(reason?.code)) return;
  captureException(reason, { tags: { mechanism: 'unhandledRejection' } });
});
process.on('uncaughtExceptionMonitor', (err) => {
  if (['EPIPE', 'ECONNRESET', 'ERR_STREAM_DESTROYED', 'ERR_STREAM_WRITE_AFTER_END', 'ECANCELED'].includes(err?.code)) return;
  captureException(err, { level: 'fatal', tags: { mechanism: 'uncaughtException' } });
});

export default { captureException, captureMessage, flush, enabled };

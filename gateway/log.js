/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — the log.

   One place that decides what reaches a deploy's log stream, and in what
   shape. It exists because three separate things were going wrong at once on
   a hosted deploy, and all three are properties of output rather than of the
   code that produced it:

     1. NOISE. The gateway prints a line per meeting join, per notification,
        per proxy decision. On a laptop that is the product telling you what
        it is doing. On Render it is thousands of lines an hour between you
        and the one that matters, and log retention is not free.

     2. SECRETS. A password-reset link contains a single-use token that is,
        for thirty minutes, the account. It was printed unconditionally — so
        anybody with read access to the deploy's log stream had every reset
        link issued. Same class of problem for session ids, bearer tokens,
        Razorpay keys and meeting URLs.

     3. CRASHES FROM LOGGING ITSELF. `process.stdout.write` throws EPIPE when
        whatever was reading the stream goes away — which on a container
        platform happens routinely during a deploy. An unhandled EPIPE from a
        log line takes the process with it, and the log that would have
        explained it is the thing that died.

   ── levels ───────────────────────────────────────────────────────────────

       silent  nothing at all
       error   something is broken
       warn    something is probably wrong
       info    the boot banner, and anything a human should see once   ← default
       debug   per-request tracing: joins, notifications, proxy decisions
       trace   everything, including bodies

   Set with VWP_LOG_LEVEL. The default is `info`, which keeps the banner and
   the audit lines and drops the per-request chatter.

   ── how 290 existing call sites are covered by one edit ──────────────────

   `install()` replaces the global console with level-gated, redacting
   versions of itself. Nothing else in the gateway had to change, and a
   `console.log` written next week is covered without anybody remembering
   this file exists. console.log maps to `info`; the noisy per-request lines
   are recognised by their own `[TAG]` prefixes (NOISY below) and demoted to
   `debug`, which is what makes `info` a usable production level rather than
   a slightly quieter version of everything.

   ── redaction ────────────────────────────────────────────────────────────

   Applied to every argument of every call, at the point of writing, on the
   way out. Not opt-in, because a redactor you have to remember to call is
   one you will forget on exactly the line that mattered. VWP_LOG_REDACT=off
   turns it off for local debugging; it is deliberately not the default and
   deliberately not per-call.
   ───────────────────────────────────────────────────────────────────────── */

const LEVELS = { silent: 0, error: 1, warn: 2, info: 3, debug: 4, trace: 5 };

function resolveLevel() {
  const raw = String(process.env.VWP_LOG_LEVEL || '').trim().toLowerCase();
  if (raw && raw in LEVELS) return LEVELS[raw];
  /* An unknown value is a typo, and silently falling back to a level the
     operator did not ask for is how you end up debugging the wrong thing.
     Say so once, then use the default. */
  if (raw) safeWrite(`  [LOG] VWP_LOG_LEVEL="${raw}" is not a level (${Object.keys(LEVELS).join(', ')}) — using "info".\n`);
  return LEVELS.info;
}

let level = resolveLevel();

/** Current level name, for the boot banner and /healthz. */
export const levelName = () => Object.keys(LEVELS).find((k) => LEVELS[k] === level) ?? 'info';

/** Change the level at runtime. Returns the name actually in force. */
export function setLevel(name) {
  const n = String(name ?? '').trim().toLowerCase();
  if (n in LEVELS) level = LEVELS[n];
  return levelName();
}

export const enabled = (name) => level >= (LEVELS[name] ?? LEVELS.info);

/* ───────────────────────────────────────────────────────────── redaction ── */

const REDACT_ON = String(process.env.VWP_LOG_REDACT || '').toLowerCase() !== 'off';

/* Each rule is [pattern, replacement]. Ordered widest-first so a broad match
   cannot be pre-empted by a narrow one that leaves a tail behind.

   Written against the SHAPES this product actually emits, not against a
   generic "looks secret" heuristic — a heuristic that redacts booking ids
   makes the log useless, and one that misses a reset link makes it
   dangerous. Every rule below has a call site in this repository. */
const RULES = [
  /* Password-reset and verification links. The token IS the account for as
     long as it is valid, so the query string goes and the path stays — you
     can still see that a reset was issued and for which host. */
  [/([?&](?:reset|token|verify|invite|t)=)[A-Za-z0-9._~+/=-]{8,}/gi, '$1[redacted]'],

  /* Razorpay keys and secrets, live or test, wherever they appear. */
  [/\brzp_(live|test)_[A-Za-z0-9]+/g, 'rzp_$1_[redacted]'],

  /* Authorization headers, in any of the spellings this codebase and its
     upstreams use.

     The optional scheme group is load-bearing and is why this rule comes
     first. Without it, `\S+` on `authorization: Basic cnpwX2xpdmU6...`
     matches only the word "Basic" — it stops at the space — and the output
     is `authorization: [redacted] cnpwX2xpdmU6...`, which is a redactor
     that redacts the label and prints the credential. Consuming the scheme
     AND the token together is the whole fix. */
  [/\b(authorization|x-razorpay-signature|x-vwp-internal|x-api-key|x-goog-[a-z-]+)("?\s*[:=]\s*"?)(?:(?:basic|bearer|digest|token)\s+)?[^\s",;}]+/gi, '$1$2[redacted]'],
  /* And the same two credentials standing on their own, without a header
     name in front of them. */
  [/\bBasic\s+[A-Za-z0-9+/=]{8,}/g, 'Basic [redacted]'],
  [/\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/g, 'Bearer [redacted]'],

  /* Anything that names itself a secret and then says one. Catches
     `password=hunter2`, `"apiKey": "…"`, `client_secret=…`. */
  [/\b(password|passwd|secret|api[_-]?key|client[_-]?secret|refresh[_-]?token|access[_-]?token|private[_-]?key|webhook[_-]?secret)("?\s*[:=]\s*"?)([^\s",;}]{4,})/gi,
    (_m, k, sep) => `${k}${sep}[redacted]`],

  /* Session cookies and their values. */
  [/\b(vwp_(?:session|sid)|connect\.sid|session)=([^\s;,"]{8,})/gi, '$1=[redacted]'],

  /* A Google Meet room code is a join credential — anybody holding it can
     walk into a founder's session with a mentor. The host stays so a
     "no room configured" case still reads differently from a real one. */
  [/https?:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}/gi, 'https://meet.google.com/[redacted]'],

  /* SMTP and Postgres connection strings carry a password in the authority. */
  [/\b([a-z][a-z0-9+.-]*:\/\/)([^\s:@/]+):([^\s@/]+)@/gi, '$1$2:[redacted]@'],
];

/**
 * Scrub a single string.
 *
 * Exported because a few call sites want to redact a value they are about to
 * put somewhere that is not the log — an error body being returned to an
 * administrator, say.
 */
export function redact(text) {
  if (!REDACT_ON) return text;
  let out = String(text);
  for (const [pattern, replacement] of RULES) out = out.replace(pattern, replacement);
  return out;
}

/** Scrub one console argument, whatever shape it arrived in. */
function scrub(arg) {
  if (typeof arg === 'string') return redact(arg);
  if (arg instanceof Error) {
    /* Keep it an Error so console still formats the stack, but scrub the
       message and stack text — an upstream failure very often quotes the URL
       it was given, credentials and all. */
    const e = new Error(redact(arg.message));
    e.name = arg.name;
    e.stack = arg.stack ? redact(arg.stack) : undefined;
    if (arg.code) e.code = arg.code;
    return e;
  }
  if (arg && typeof arg === 'object') {
    try { return JSON.parse(redact(JSON.stringify(arg))); }
    catch { return arg; }          // circular, or not serialisable — leave it
  }
  return arg;
}

/* ───────────────────────────────────────────────────────────── the writer ── */

/**
 * Write without ever becoming the reason the process died.
 *
 * EPIPE on stdout is normal on a container platform: the log collector
 * detaches during a rolling deploy and every write after that throws. It is
 * not an error condition for the product, and it must not be able to raise
 * one.
 */
function safeWrite(text, stream = 'stdout') {
  try {
    const s = stream === 'stderr' ? process.stderr : process.stdout;
    s.write(text);
  } catch { /* the stream went away; there is nowhere to report that to */ }
}

/** Raw line, no level gate, no formatting — the boot banner uses this. */
export const banner = (text = '') => safeWrite(`${redact(String(text))}\n`);

/* ─────────────────────────────────────────────────────── noisy prefixes ─── */

/* Lines that begin with one of these tags are per-request tracing. They are
   the product narrating itself, which is the right behaviour on a laptop and
   the wrong behaviour on a log stream somebody pays to retain — so they are
   written at `debug` regardless of which console method produced them.

   Kept as a list rather than as a rule about brackets, because `[AUTH]` and
   `[PAYMENT]` are also bracketed and are exactly the lines you do want in
   production. */
const NOISY = ['[MEET]', '[MEETING]', '[NOTIFY]', '[LIVE]', '[PROXY]', '[SSE]', '[THREAD]', '[FILES]', '[PROBE]', '[REMIND]'];

const isNoisy = (args) => {
  const first = args.find((a) => typeof a === 'string');
  if (!first) return false;
  const head = first.trimStart();
  return NOISY.some((tag) => head.startsWith(tag));
};

/* ───────────────────────────────────────────────────────────── the api ──── */

/* The real console, captured before install() replaces it. Everything below
   formats through these, so we keep node's inspection of objects and stacks
   rather than reimplementing it. */
const real = {
  log: console.log.bind(console),
  info: console.info.bind(console),
  warn: console.warn.bind(console),
  error: console.error.bind(console),
  debug: console.debug.bind(console),
};

/* ──────────────────────────────────────────────────── the last things wrong ──
   A small ring of the most recent warnings and errors, kept in memory so the
   administrator's System screen can show them.

   This is not a log store and must never become one. Logs go to the stream
   the host retains; what this answers is the one question an operator has at
   a glance — "is anything going wrong right now" — which a person should not
   have to open a hosting dashboard to learn, and which is invisible on a free
   plan whose log stream is a few hours deep.

   Bounded, redacted through the same `scrub` as everything else, and dropped
   on restart. Errors only at first glance, warnings too because a warning
   here is usually the thing that becomes an error later. */

const RECENT_MAX = 60;
const recentRing = [];

/** The most recent warnings and errors, newest first. Redacted. */
export const recent = (limit = RECENT_MAX) => recentRing.slice(-limit).reverse();

function remember(levelName_, args) {
  if (levelName_ !== 'error' && levelName_ !== 'warn') return;
  let text;
  try {
    text = args.map((a) => {
      if (typeof a === 'string') return a;
      if (a instanceof Error) return `${a.message}${a.stack ? `\n${a.stack.split('\n').slice(1, 3).join('\n')}` : ''}`;
      try { return JSON.stringify(a); } catch { return String(a); }
    }).join(' ');
  } catch { return; }
  /* Through the same redaction as the stream. A token that must not reach a
     log file must not reach an admin screen either. */
  try { text = redact(text); } catch { /* keep it as it is */ }
  recentRing.push({ at: Date.now(), level: levelName_, text: text.slice(0, 600) });
  if (recentRing.length > RECENT_MAX) recentRing.shift();
}

/* An outside listener for error-level lines — the error tracker (see
   sentry.js). Set once; called with the raw arguments, after redaction is
   available to it, and never allowed to throw back into a log call. */
let errorSink = null;
export function onErrorLine(fn) { errorSink = typeof fn === 'function' ? fn : null; }

function emit(levelName_, method, args) {
  if (levelName_ === 'error' && errorSink) { try { errorSink(args); } catch { /* never break logging */ } }
  /* Remembered whether or not the level gate lets it through to the stream.
     An operator running at `warn` should still see errors on the screen, and
     an error that was filtered out of the log is exactly the one nobody
     would otherwise find. */
  remember(levelName_, args);
  if (!enabled(levelName_)) return;
  try { method(...args.map(scrub)); }
  catch { /* a broken stream, or an object that will not format */ }
}

export const log = {
  error: (...a) => emit('error', real.error, a),
  warn:  (...a) => emit('warn',  real.warn,  a),
  info:  (...a) => emit('info',  real.log,   a),
  debug: (...a) => emit('debug', real.debug ?? real.log, a),
  trace: (...a) => emit('trace', real.debug ?? real.log, a),
  banner,
  redact,
  levelName,
  setLevel,
  enabled,
  recent,
};

/* ─────────────────────────────────────────────────────────────── install ── */

let installed = false;

/**
 * Route the global console through this module.
 *
 * Called once, early, from server.js. Everything written afterwards — by this
 * codebase, by a dependency, by a stray debug line — is level-gated and
 * redacted. Idempotent, because a second install would capture the first
 * install's wrappers as "real" and double every line.
 */
export function installConsole() {
  if (installed) return log;
  installed = true;

  console.log   = (...a) => emit(isNoisy(a) ? 'debug' : 'info', real.log, a);
  console.info  = (...a) => emit(isNoisy(a) ? 'debug' : 'info', real.info, a);
  console.debug = (...a) => emit('debug', real.debug ?? real.log, a);
  console.warn  = (...a) => emit('warn',  real.warn,  a);
  console.error = (...a) => emit('error', real.error, a);

  return log;
}

/**
 * Stop the process dying of something that was only ever a log line, and make
 * the two failures that DO kill a Node server legible when they happen.
 *
 * An unhandled rejection is fatal by default in Node 22. In a gateway that
 * proxies four child processes and talks to Supabase, Razorpay, SMTP and
 * Google, a rejected promise is a bad afternoon for one request — not a
 * reason to drop every other connection the process is holding. So it is
 * logged and swallowed.
 *
 * An uncaught exception is different: the process is now in a state nobody
 * reasoned about, and continuing is a guess. It is logged and then rethrown
 * on the next tick so the platform restarts us — EXCEPT for the stream errors
 * (EPIPE, ECONNRESET, ERR_STREAM_DESTROYED) that are a client hanging up
 * mid-response and mean nothing at all.
 */
export function installCrashHandlers({ onFatal } = {}) {
  const HARMLESS = new Set(['EPIPE', 'ECONNRESET', 'ERR_STREAM_DESTROYED', 'ERR_STREAM_WRITE_AFTER_END', 'ECANCELED']);

  process.on('unhandledRejection', (reason) => {
    const e = reason instanceof Error ? reason : new Error(String(reason));
    if (HARMLESS.has(e.code)) return;
    log.error(`  [CRASH] unhandled rejection — ${e.message}`);
    if (enabled('debug') && e.stack) log.debug(e.stack);
  });

  process.on('uncaughtException', (err) => {
    if (HARMLESS.has(err?.code)) {
      log.debug(`  [CRASH] ignored stream error ${err.code}`);
      return;
    }
    log.error(`  [FATAL] uncaught exception — ${err?.message ?? err}`);
    if (err?.stack) log.error(redact(String(err.stack)));
    try { onFatal?.(err); } catch { /* the handler is not allowed to make this worse */ }
    /* Out of the handler before exiting, so the lines above are flushed. */
    setTimeout(() => process.exit(1), process.env.SENTRY_DSN ? 1500 : 50).unref();
  });

  /* stdout/stderr closing under us is the container platform doing its job,
     not a fault. Without these two listeners the same EPIPE arrives as an
     uncaught exception. */
  process.stdout.on('error', () => {});
  process.stderr.on('error', () => {});
}

export default log;

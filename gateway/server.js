/* ─────────────────────────────────────────────────────────────────────────
   ValWithProof — gateway.

   One port for the whole product. Serves the landing page and the app shell,
   supervises the three feature processes, and exposes a small control API the
   shell uses to know what is actually alive.

   node:http only, zero dependencies — the same constraint one of the three
   features holds itself to.

     GET  /                       the public page — what the product is, for a
                                  reader who has not signed in
     GET  /sign-in                the role picker, and the front door
     GET  /mentor                 mentor portal
     GET  /admin                  admin console  (username + password of its own)
     GET  /app                    app shell   (also /app/reports, /app/apis, …)
     GET  /api/modules            what the shell frames, and where
     GET  /api/status             live status of all five processes
     GET  /api/logs/:id           last 60 lines from one process
     GET  /api/health             one aggregate answer for all three features
     GET  /meeting                the meeting room  (?id= &role=mentor|founder)
     GET  /api/auth/me            the current session's role  (null if none)
     POST /api/auth/mentor/register  apply + create a credential, sign in
     POST /api/auth/mentor/login     a returning mentor signs in
     POST /api/auth/admin/login      an administrator signs in
     POST /api/auth/logout        end the session
     GET  /api/mentors            every application  (administrator only)
     POST /api/mentors            add one by hand    (administrator only)
     PATCH /api/mentors/:id       administrator (anything) or owner (profile only)
     GET  /api/meetings           meetings  (session required; mentor sees own)
     POST /api/meetings           create or upsert one  (open — see note)
     GET/PATCH /api/meetings/:id  read or update a meeting  (open — id is the key)
     POST /api/meetings/:id/chat  append a message  (open)
     POST /api/meetings/:id/files append a file  (open)
     GET  /go/:module             redirect straight to a feature, unframed
   ───────────────────────────────────────────────────────────────────────── */

/* FIRST, deliberately. This import replaces the global console with the
   level-gated, secret-redacting one in log.js, and it has to happen before any
   other module in this list is evaluated — see gateway/log-install.js for why
   that ordering is load-bearing rather than stylistic. */
import './log-install.js';
import log, { installCrashHandlers } from './log.js';
/* Error tracking (Sentry, over its envelope protocol — no dependency). Off
   unless SENTRY_DSN is set; see gateway/sentry.js. */
import sentry from './sentry.js';
import { mailEnabled, sendMail } from './mail.js';

import { createServer, request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { randomBytes } from 'node:crypto';
import { brotliCompressSync, gzipSync, constants as zlibConstants } from 'node:zlib';
import { readFile } from 'node:fs/promises';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { DATA_DIR, GATEWAY_PORT, HOST, INTERNAL_TOKEN, MODULES, PROXY, PUBLIC_URL, SERVICE_IDS, SHELL } from './config.js';
import { logs, snapshot, startAll, stopAll, watch } from './supervisor.js';
import {
  ACCOUNT_KINDS,
  attemptKeys, burnTime, clearFail, clearSessionCookie, clientIp, consumeResetToken, createFounderAccount,
  createResetToken, createSession, credBySub, deliverReset, destroySession, dropSessionsFor,
  createSupabaseCred, credByEmail, credByPhone, credBySupabase, linkSupabase,
  ensureAdminSeed, founderById, founderCount, getAdminCred, getFounderCred, getInvestorCred,
  getMentorCred, investorCount, isLocked, isLoopback, listFounders, lockStateOf, noteFail,
  peekResetToken, putFounderCred, putInvestorCred, putMentorCred,
  removeFounderCred, removeInvestorCred, renameFounder, secureFor,
  sessionFromReq, setLock, setSessionCookie, throttled, verifyPassword,
} from './auth.js';
import * as chat from './threads.js';
import * as founders from './founders.js';
import * as whatsapp from './whatsapp.js';
import * as team from './team.js';
import * as ideas from './ideas.js';
import * as journey from './journey.js';
import * as files from './files.js';
import * as support from './support.js';
import { handleTerms, hasAccepted as hasAcceptedTerms, stampFor as termsStampFor } from './terms.js';
import { termsPage, privacyPage } from './policies.js';
import { handleMoney } from './money/routes.js';
import { handleAdminConsole } from './admin.js';
import { pricing, formatInr } from './money/config.js';
import { gateExpertBooking, isExpertBooking, paymentRequired } from './money/meter.js';
import { claimPaidBooking, getBooking as getMoneyBooking, hasPaidSessionWith, listBookings, quote as quoteFor } from './money/experts.js';
import { paymentsMode, payoutsMode } from './money/razorpay.js';
import { bookingsOwnedBy, claim as claimBooking, filterBookings, ownerOf as bookingOwner, ownerMap as bookingOwnerMap, paymentOf as bookingPayment } from './money/ownership.js';
import { cancelAndRefund } from './money/refunds.js';
import * as slotHolds from './money/holds.js';
import { SLOT_GRACE_MS, pairClosure, slotStartMs } from './thread-window.js';
import * as instant from './instant.js';
import * as notifications from './notifications.js';
import * as investors from './investors.js';
import * as supabase from './supabase.js';
import { startReminders } from './reminders.js';
import { enabled as stateSyncEnabled, flush as flushState, mirror as mirrorState, schedulePush } from './state-sync.js';
import { cancelBooking, markScheduled, payoutDetails } from './money/experts.js';
import * as settlement from './money/settlement.js';
import * as security from './security.js';

/* ── an unanswered question costs nothing ────────────────────────────────
   A founder pays when they request, so acceptance is instant. The other side
   of that bargain is that a no — declined, cancelled, or simply unanswered —
   gives the money back without anybody having to ask. Refunds go through the
   same policy machinery a cancelled booking uses, so there is one place that
   decides what comes back and one audit trail that records it. */
async function refundInstant(request, why) {
  if (!request?.expertBookingId) return null;
  try {
    /* `fullRefund` rather than the mentor-cancellation percentage. Both come
       to 100% today, but they say different things and only one of them is
       true here: nobody cancelled a session, because there was never a
       session — there was a request that was refused or ran out of time. If
       the no-show percentage is ever tuned down, this must not follow it. */
    return await cancelBooking(request.expertBookingId, { by: 'mentor', reason: why, fullRefund: true });
  } catch (err) {
    /* A booking already cancelled, or already completed, is not a failure
       worth failing the response over — but it IS worth saying, because a
       founder who was not refunded has a real complaint. */
    console.log(`  !! could not refund instant request ${request.id}: ${err.message}`);
    return null;
  }
}

/**
 * Have these two ever had a paid session together?
 *
 * Used to decide whether a mentor may read a founder's profile. A mentor id
 * typed into a URL is not a relationship; a booking is. Threads are checked
 * separately by the caller, because a conversation is the other way two
 * people become known to each other here.
 */
async function bookingsBetween(founderId, mentorId) {
  return (await listBookings({ founderId, mentorId })).length > 0;
}

/* Expire on read: the first person to look is exactly who needs the truth,
   and each expiry refunds and tells whoever asked on the way past.

   "Whoever asked" rather than "the founder": a mentor's invitation that nobody
   answered used to expire in silence on the mentor's screen, still showing
   Waiting, because the only person this told was the founder — who in that
   direction is the one who never answered. */
async function expireInstant() {
  closeStaleMeetings();
  const expired = await instant.sweep();
  for (const r of expired) {
    const notStarted = r.endReason === 'not_started';
    await refundInstant(r, notStarted
      ? 'the mentor did not start the meeting in time'
      : 'nobody answered the request in time');
    const { askerId, initiator, recipientId, recipientRole } = instant.parties(r);
    publish('instant-update', initiator === 'founder' ? hideRoomUntilStarted(r) : r,
      (c) => c.role === initiator && c.sub === askerId);
    /* The mentor too, so a console still showing Confirm or Start drops it
       the moment it stops being possible rather than on its own clock. */
    if (initiator === 'founder') {
      publish('instant-update', r, (c) => c.role === recipientRole && c.sub === recipientId);
    }
    if (notStarted) {
      await notify({
        role: 'founder', sub: r.founderId, kind: 'instant-answer',
        title: `${otherSideName(r, 'founder')} did not start the meeting`,
        body: r.priceInr > 0 ? 'You have been refunded in full.' : 'Nothing was charged. Book a time instead.',
        href: '',
        meta: { requestId: r.id, status: r.status, phase: 'expired' },
        dedupeKey: `instant:${r.id}`,
      }).catch(() => {});
    }
  }
  return expired;
}

/* The two Experts routes that answer with somebody's booking list. Everything
   else the feature serves is either public (the mentor directory) or already
   scoped, and none of it streams through the response buffer above. */
const EXPERTS_SCOPED = new Set(['/f/experts/api/bookings', '/f/experts/api/state']);
import { id as mkid } from './money/store.js';
import * as googleOauth from './google/oauth.js';
/* `createSpace` is deliberately NOT imported any more. A Meet room belongs to
   whoever created it, and this product creating one made the platform the
   host of a conversation between two other people — so the room is always the
   mentor's own, in every path. The module still exists and the OAuth
   connection is still worth having (it is what the Google panel in the admin
   console reports on), but nothing here mints a room. */
import { preflight as googlePreflight } from './google/meet.js';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
};

/* ── compression ──────────────────────────────────────────────────────────
   The gateway runs on a 0.15-CPU instance an ocean away from most of its
   users, so bytes on the wire are the expensive part of every response. Text
   over 1 KB goes out as brotli (or gzip for older clients); the static files
   are compressed once per deploy and kept, so the CPU is spent a single time.
   Small bodies are sent as-is — below ~1 KB the headers cost more than the
   saving. */
const COMPRESSIBLE = /^(text\/|application\/(json|javascript|xml)|image\/svg)/;
function pickEncoding(res) {
  const ae = String(res.req?.headers?.['accept-encoding'] || '');
  if (/\bbr\b/.test(ae)) return 'br';
  if (/\bgzip\b/.test(ae)) return 'gzip';
  return null;
}
function encode(buf, enc) {
  return enc === 'br'
    ? brotliCompressSync(buf, { params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 5 } })
    : gzipSync(buf, { level: 6 });
}
/* path|mtime|encoding → compressed bytes. Bounded, because a portal is a few
   hundred KB and there are only a few dozen static files in the image. */
const staticCache = new Map();
const STATIC_CACHE_MAX = 200;

function json(res, status, body) {
  const payload = Buffer.from(JSON.stringify(body));
  const headers = {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    vary: 'Accept-Encoding',
  };
  const enc = payload.length > 1024 ? pickEncoding(res) : null;
  const out = enc ? encode(payload, enc) : payload;
  if (enc) headers['content-encoding'] = enc;
  headers['content-length'] = out.length;
  res.writeHead(status, headers);
  res.end(out);
}

function sendHtml(res, status, html) {
  res.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
  return res.end(html);
}

const escapeHtml = (v) => String(v ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * A Google failure, in two registers.
 *
 * `error` and `detail` are for the person reading the screen, and say nothing
 * about tokens, scopes, client ids, or which of our secrets Google disliked.
 * The technical half goes to the log, where an operator can find it and a
 * founder cannot. That split is the point: Google's own error text rendered
 * into a browser is how credentials end up in screenshots and support tickets.
 */
function googleFault(err) {
  const code = err?.code ?? 'ERROR';
  console.log(`  !! [MEET] ${code}: ${err?.detail || err?.message || err}`);
  const detail = {
    NOT_CONFIGURED: 'Google Meet is not set up on this deploy. See docs/GOOGLE-MEET.md.',
    NOT_CONNECTED: 'No Google account is connected yet. Connect one from the admin console.',
    RECONNECT_REQUIRED: 'The Google connection expired or was revoked. Reconnect it from the admin console.',
    BAD_STATE: 'That sign-in link has expired. Start the connection again.',
    NO_REFRESH_TOKEN: 'Google did not issue a refresh token. Remove ValWithProof from your account’s third-party access and reconnect.',
    NETWORK: 'Google could not be reached just now. Try again in a moment.',
    RATE_LIMITED: 'Google is rate-limiting this account. Try again shortly.',
  }[code] ?? 'Google would not complete that request.';
  return { error: code.toLowerCase(), detail };
}

/* The page an administrator lands on coming back from Google. Self-contained
   and deliberately plain — it is seen about twice in the life of a deploy. */
const connectResultPage = (ok, note) => `<!doctype html><meta charset="utf-8">
<title>${ok ? 'Google connected' : 'Google not connected'} · ValWithProof</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
 body{margin:0;min-height:100vh;display:grid;place-items:center;background:#07090F;color:#E6EAF2;
   font:15px/1.6 ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:24px}
 .c{max-width:470px;text-align:center;background:#111623;border:1px solid #222A3B;
   border-radius:18px;padding:34px 30px}
 h1{margin:0 0 10px;font-size:19px;font-weight:650}
 p{margin:0 0 20px;color:#9AA6BC;font-size:13.5px}
 b{color:#E6EAF2}
 a{display:inline-block;padding:10px 18px;border-radius:11px;background:#12855a;color:#fff;
   text-decoration:none;font-size:13px;font-weight:600}
 .x{color:#FCA5A5}
</style>
<div class="c">
 <h1 class="${ok ? '' : 'x'}">${ok ? 'Google account connected' : 'Not connected'}</h1>
 <p>${ok
    ? `Instant meetings will be created under <b>${escapeHtml(note || 'the connected account')}</b>. Run the preflight check from the admin console to confirm Google will issue rooms.`
    : escapeHtml(note || 'Something went wrong.')}</p>
 <a href="/admin">Back to the admin console</a>
</div>`;

async function sendFile(res, path, { store = 'no-cache' } = {}) {
  try {
    const type = TYPES[extname(path).toLowerCase()] || 'application/octet-stream';
    const want = COMPRESSIBLE.test(type) ? pickEncoding(res) : null;
    let entry;   // { bytes, enc }
    if (want) {
      const { mtimeMs, size } = statSync(path);
      const key = `${path}|${mtimeMs}|${size}|${want}`;
      entry = staticCache.get(key);
      if (!entry) {
        const raw = await readFile(path);
        entry = raw.length > 1024 ? { bytes: encode(raw, want), enc: want } : { bytes: raw, enc: null };
        if (staticCache.size >= STATIC_CACHE_MAX) staticCache.delete(staticCache.keys().next().value);
        staticCache.set(key, entry);
      }
    } else {
      entry = { bytes: await readFile(path), enc: null };
    }
    const headers = { 'content-type': type, 'cache-control': store, vary: 'Accept-Encoding' };
    if (entry.enc) headers['content-encoding'] = entry.enc;
    headers['content-length'] = entry.bytes.length;
    res.writeHead(200, headers);
    res.end(entry.bytes);
    return true;
  } catch {
    return false;
  }
}

/**
 * A feature that was compiled ahead of time, served off the disk.
 *
 * The proxy below carries requests to a process. A built single-page app is
 * not a process — it is an index.html and a hashed bundle — so a rule with
 * `dir` is answered here instead, and the feature costs no port, no child and
 * no readiness probe.
 *
 * Anything that is not a file on disk gets index.html back rather than a 404,
 * because the app routes those paths itself. The hashed assets are immutable
 * by construction and are told so; index.html never is, or a deploy would be
 * invisible until somebody cleared their cache.
 */
async function serveBuiltFeature(rule, url, res) {
  const rest = url.pathname.slice(rule.prefix.length).replace(/^\/+/, '');
  const wanted = normalize(join(rule.dir, rest));
  if (rest && wanted.startsWith(rule.dir)) {
    let isFile = false;
    try { isFile = statSync(wanted).isFile(); } catch { isFile = false; }
    if (isFile) {
      const store = wanted.includes(`${sep}assets${sep}`)
        ? 'public, max-age=31536000, immutable'
        : 'no-cache';
      if (await sendFile(res, wanted, { store })) return;
    }
  }
  if (await sendFile(res, join(rule.dir, 'index.html'))) return;
  res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
  res.end('Not found\n');
}

/* ══════════════════════════════════════════════════════════════════════════
   The feature proxy.

   Every feature is a separate process on a loopback port. The shell used to
   frame those ports directly, which is only ever correct when the browser and
   the processes are the same machine — deployed, each visitor's browser went
   looking for a Vite server on their own laptop, and over HTTPS the request
   was blocked as mixed content before it got that far.

   So the gateway carries the traffic instead. One origin, one certificate, no
   CORS, and nothing in the browser knows a feature is its own process.

   Deliberately not a dependency. This is request piping and an upgrade
   handler; a proxy library would be four hundred kilobytes to do the same
   thing less legibly, in a project whose whole argument is that it did not
   need to rewrite four working apps to run them together.
   ══════════════════════════════════════════════════════════════════════════ */

/** The proxy rule for a path, or null. Longest prefix wins — the table is
 *  ordered so `/f/reports-api` is tested before `/f/reports`. */
function proxyFor(path) {
  return PROXY.find((p) => path === p.prefix || path.startsWith(`${p.prefix}/`)) ?? null;
}

/** What the feature behind a rule should be asked for. */
function upstreamPath(rule, url) {
  const rest = rule.strip ? (url.pathname.slice(rule.prefix.length) || '/') : url.pathname;
  return `${rest}${url.search}`;
}

/**
 * Pipe a request to the feature behind `rule`.
 *
 * `opts` exists for the meter (gateway/money/meter.js) and is inert without
 * it. A metered request has already been charged by the time it gets here, so
 * the meter needs to know how the feature answered — `onStatus` fires with
 * the upstream status line, `onError` when the feature could not be reached,
 * and either one may trigger an automatic refund. `body` is a buffer the
 * meter has already consumed off the request (it had to, to decide whether to
 * charge at all), replayed here in the request's place.
 *
 * Everything below `opts` is exactly what it was: one proxy implementation
 * for the whole product, not two that will drift.
 */
function proxyRequest(rule, req, res, url, opts = {}) {
  const { body = null, onStatus = null, onError = null, headers: extra = null, transform = null } = opts;

  const headers = { ...req.headers };
  if (body) {
    /* A replayed body has a known length and is not chunked, whatever the
       original transfer encoding said. Leaving a stale content-length or a
       `transfer-encoding: chunked` here is how a proxied POST hangs. */
    delete headers['transfer-encoding'];
    headers['content-length'] = String(body.length);
  }

  /* Where this rule's feature actually is.
     
     Everything here used to be a port on loopback, because every feature was
     a child of this process. One of them is not any more: Reports holds a
     ~190 MB index in memory and runs as its own service, so a rule can now
     carry an absolute origin instead. Same pipe, same headers, same error
     handling — a different socket at the far end of it. */
  const target = rule.remote ? new URL(rule.remote) : null;
  const secure = target?.protocol === 'https:';
  const dial = secure ? httpsRequest : httpRequest;

  const upstream = dial(
    {
      host: target ? target.hostname : '127.0.0.1',
      port: target ? (target.port || (secure ? 443 : 80)) : rule.port,
      /* TLS is verified against the NAME, and `host` above may be an address.
         Without this a proxied HTTPS request fails the certificate check. */
      ...(secure ? { servername: target.hostname } : {}),
      method: req.method,
      path: upstreamPath(rule, url),
      headers: {
        ...headers,
        /* The feature answers as itself — on loopback, or as the host its own
           certificate is for. Telling it the public host would only tempt it
           into generating absolute URLs pointing at a name it does not serve. */
        host: target ? target.host : `127.0.0.1:${rule.port}`,
        'x-forwarded-host': req.headers.host ?? '',
        'x-forwarded-proto': (req.headers['x-forwarded-proto'] ?? 'http'),
        'x-forwarded-prefix': rule.prefix,
      },
    },
    (up) => {
      /* The status line arrives before the body, so the meter can decide
         whether to refund without anything being buffered. */
      if (onStatus) { try { onStatus(up.statusCode ?? 502); } catch { /* never fail a response over bookkeeping */ } }

      /* `transform` is how one founder stops being handed another founder's
         rows. The Experts feature is single-tenant and answers with every
         booking it holds; the gateway knows which of them belong to whoever
         is asking (money/ownership.js) and filters on the way back.

         Only for the handful of small JSON routes that need it — everything
         else still streams straight through, because buffering a 500 MB
         report to inspect it would be absurd. */
      if (!transform) {
        res.writeHead(up.statusCode ?? 502, { ...up.headers, ...(extra ?? {}) });
        up.pipe(res);
        return;
      }

      const chunks = [];
      let size = 0;
      up.on('data', (c) => {
        size += c.length;
        /* A response this big is not one of the small JSON lists this is for.
           Stop buffering and let it through untouched rather than holding it
           all in memory to be safe about a case that cannot arise. */
        if (size <= 4_000_000) chunks.push(c);
      });
      up.on('end', async () => {
        const raw = Buffer.concat(chunks);
        let out = null;
        if (size <= 4_000_000) {
          try { out = await transform(raw, up.statusCode ?? 200); } catch { out = null; }
        }
        const payload = out ?? raw;
        const headers = { ...up.headers, ...(extra ?? {}) };
        /* The length changed, and a stale content-length is how a response
           gets truncated or hangs. */
        headers['content-length'] = String(payload.length);
        delete headers['transfer-encoding'];
        res.writeHead(up.statusCode ?? 502, headers);
        res.end(payload);
      });
    },
  );

  upstream.on('error', (err) => {
    if (onError) { try { onError(err); } catch { /* as above */ } }
    if (res.headersSent) { res.destroy(); return; }
    /* A feature that is still booting is the common case, and 502 with a
       readable body beats a hung request the browser eventually gives up on. */
    json(res, 502, {
      error: `${rule.label} is not answering`,
      detail: err.code ?? err.message,
      hint: 'It may still be starting. /api/health says which processes are up.',
    });
  });

  if (body) upstream.end(body);
  else req.pipe(upstream);
}

/**
 * The idea, written once. (Kept per founder in ideas.js now.)
 *
 * Every feature used to ask for it separately, which is what made four
 * features feel like four products. It is entered on the home page, kept here
 * for the life of the process, and handed to each feature as ?idea= when the
 * shell frames it.
 */
/* What a signed-in NON-founder last typed into the shell's idea box, keyed by
   their session subject. Founders have real idea records (ideas.js); this is
   only so an administrator trying the shell sees their own text come back.
   It replaced a single process-wide `idea` string that every caller could
   read. */
const guestIdeas = new Map();

/** The idea text that belongs to whoever is asking, or ''. */
async function ideaOf(session) {
  if (!session) return '';
  if (session.role === 'founder') {
    try { return (await ideas.currentFor(session.sub))?.text ?? ''; } catch { return ''; }
  }
  return guestIdeas.get(`${session.role}:${session.sub}`) ?? '';
}

/* ══════════════════════════════════════════════════════════════════════════
   The mentor registry.

   A mentor applies in the mentor portal. An administrator verifies them in
   the admin console. Those are two separate documents — usually two separate
   browsers, sometimes two separate machines — so the list of applications
   cannot live inside either one of them. It lives here, and both ask the same
   question of the same file.

   Unlike the idea, this IS written to disk: an application waiting on review
   must survive a restart, and a verification decision is not something to
   make twice.

   No profiles are seeded. The list starts empty and only contains people who
   actually applied.

   These routes ARE authenticated now (see auth.js). Reading the whole list, or
   adding a profile by hand, is administrator-only — the list carries every
   applicant's email and phone, and only the console that verifies people has a
   reason to see all of it. A PATCH is allowed from an administrator (who may
   change anything, including a verification flag) or from the mentor whose
   record it is (who may edit their own profile but cannot touch a verification
   flag or their own status — self-verification is the one thing the gate
   exists to prevent). A mentor registers through /api/auth/mentor/register,
   which is what creates both the credential and this pending record.
   ══════════════════════════════════════════════════════════════════════════ */

const MENTORS_FILE = join(DATA_DIR, 'mentors.json');
const MAX_MENTORS = 500;
/* `suspended` is an administrator's answer to a complaint: the mentor is
   hidden from founders (the Experts registry only reads `active`), signed out,
   and their upcoming sessions are cancelled and refunded. It is a status
   rather than a lock alone because a lock is about the CREDENTIAL, and a
   suspended mentor must also stop being a listing. See suspendMentor(). */
const STATUSES = ['pending', 'active', 'rejected', 'suspended'];

/* Control characters are stripped rather than escaped: nothing in a mentor
   profile needs them, and they are what turns a name into a rendering bug. */
const str = (v, max = 200) =>
  String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max);
/* Same, but a resume is allowed to have paragraphs — the admin drawer renders
   it pre-wrap, so line breaks are content rather than noise. */
const text = (v, max = 4000) =>
  String(v ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]+/g, '')
    .trim()
    .slice(0, max);
const num = (v, fallback = 0) => (Number.isFinite(Number(v)) ? Number(v) : fallback);
const bool = (v) => v === true;
const arr = (v, max = 24, len = 120) =>
  (Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, max).map((s) => str(s, len)) : []);

/* ── The currencies a mentor may quote in ─────────────────────────────────
   A price range is a claim about what this mentor is worth, and a mentor in
   Berlin or Dubai does not think in rupees. What is actually *charged* is
   still ₹ through Razorpay — the range is a listing, not an invoice — so this
   is deliberately a display concern and nothing in gateway/money/ reads it.
   Keeping the code beside the amount is the whole point: a bare 500 that
   might be rupees and might be dollars is worse than no number at all. */
const CURRENCY_CODES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'AUD', 'CAD', 'JPY', 'CHF'];
const currencyOf = (v) => {
  const code = String(v ?? '').trim().toUpperCase();
  return CURRENCY_CODES.includes(code) ? code : 'INR';
};

/* ── Profile photographs ──────────────────────────────────────────────────
   Held as a data URL on the record, the way meeting files already are,
   because this product has no object store and adding one for a 96 px avatar
   is a deployment for a thumbnail. The browser square-crops to 512 px and
   re-encodes before it posts, so what arrives here is small; this is the
   backstop that decides what is allowed in rather than trusting that it did.

   Only raster image types, and never SVG: an SVG is a document that can carry
   script, and this string is rendered back into two portals. */
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_PHOTO_BYTES = 512 * 1024;
function photoOf(v, prev = '') {
  if (v === null || v === '') return '';          // an explicit removal
  if (v === undefined) return prev;               // not mentioned in this PATCH
  const m = /^data:([a-z/+-]+);base64,([A-Za-z0-9+/=]+)$/.exec(String(v));
  if (!m || !PHOTO_TYPES.includes(m[1])) return prev;
  /* base64 inflates by 4/3; measure the decoded size, not the string. */
  if (Math.floor((m[2].length * 3) / 4) > MAX_PHOTO_BYTES) return prev;
  return String(v);
}

/**
 * THE definition of a Google Meet link, in one place.
 *
 * Video used to be an embedded Jitsi conference this product named itself.
 * Google Meet cannot be embedded and its rooms are not ours to name — the
 * mentor owns the link, this product only carries it. So the one thing worth
 * enforcing is that what we carry is really a Meet link and not a typo, a
 * phishing page, or a `javascript:` URL that a mentor profile would otherwise
 * hand to every founder who clicks Join.
 *
 * Accepted, all normalised to `https://meet.google.com/...`:
 *   meet.google.com/abc-defg-hij          (bare, no scheme — what people paste)
 *   https://meet.google.com/abc-defg-hij
 *   https://meet.google.com/lookup/<alias> (a Workspace personal meeting room)
 *
 * Everything else — any other host, any other scheme — becomes '', which the
 * UI reads as "this mentor has not set one yet" and says so. Silently keeping
 * a bad link would be worse: the founder finds out by landing on an error page
 * at the start of a session they paid for.
 */
const MEET_HOST = 'meet.google.com';
function meetLinkOf(v) {
  const raw = str(v, 300);
  if (!raw) return '';
  let u;
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return '';
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return '';
  if (u.hostname.toLowerCase() !== MEET_HOST) return '';
  /* A meeting code (`abc-defg-hij`) or a lookup alias. The query string is
     dropped: `?authuser=2` is true of the mentor's browser, not of the room,
     and following it signs the founder into the wrong Google account. */
  const path = u.pathname.replace(/^\/+|\/+$/g, '');
  if (!/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/i.test(path) && !/^lookup\/[A-Za-z0-9_-]{1,60}$/.test(path)) return '';
  return `https://${MEET_HOST}/${path.toLowerCase().startsWith('lookup/') ? path : path.toLowerCase()}`;
}

/** Availability is a map of ISO date -> UTC hours. Anything else is dropped. */
function shapeAvail(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  const out = {};
  for (const [k, hours] of Object.entries(v).slice(0, 90)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) continue;
    out[k] = Array.isArray(hours)
      ? [...new Set(hours.map(Number).filter((h) => Number.isInteger(h) && h >= 0 && h < 24))].sort((a, b) => a - b)
      : [];
  }
  return out;
}

/**
 * The stored shape of a mentor's identity document.
 *
 * Null or a complete record — never half of one. `docType` is the mentor's
 * own word for what they sent (Aadhaar, PAN, passport, driving licence) and
 * is a label, not a claim: nothing in the product reads it except the
 * administrator who is about to look at the file anyway.
 */
const ID_DOC_TYPES = ['aadhaar', 'pan', 'passport', 'driving_licence', 'voter_id', 'other'];

function shapeIdDoc(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const fileId = str(raw.fileId, 60);
  if (!fileId) return null;
  return {
    fileId,
    name: str(raw.name, 160),
    type: str(raw.type, 80),
    size: num(raw.size),
    docType: ID_DOC_TYPES.includes(String(raw.docType)) ? String(raw.docType) : 'other',
    uploadedAt: num(raw.uploadedAt, Date.now()),
  };
}

/**
 * One shape for a mentor record, applied on the way in and on the way out.
 *
 * Both portals post whatever their form happens to hold; this decides what a
 * mentor actually is, so neither console has to defend itself against a field
 * that is missing, the wrong type, or 4 MB long.
 */
function shapeSuspension(v) {
  if (!v || typeof v !== 'object') return null;
  return {
    at: num(v.at),
    by: str(v.by, 60),
    reason: str(v.reason, 240),
    prevStatus: STATUSES.includes(v.prevStatus) && v.prevStatus !== 'suspended' ? v.prevStatus : 'active',
    reportId: str(v.reportId, 60),
  };
}

function shapeMentor(raw, prev = {}) {
  const s = { ...prev, ...raw };
  return {
    id: prev.id || str(raw.id, 40) || `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    appliedAt: num(prev.appliedAt, Date.now()),
    decidedAt: prev.decidedAt ?? null,
    status: STATUSES.includes(s.status) ? s.status : 'pending',
    name: str(s.name, 80) || 'Unnamed applicant',
    color: /^#[0-9a-f]{3,8}$/i.test(String(s.color ?? '')) ? s.color : '#0e6b46',
    email: str(s.email, 160),
    phone: str(s.phone, 40),
    linkedin: str(s.linkedin, 200),
    website: str(s.website, 200),
    occupation: str(s.occupation, 120),
    company: str(s.company, 120),
    band: str(s.band, 40),
    years: num(s.years),
    revenue: str(s.revenue, 40),
    /* Every verification flag defaults to false. Only the admin console can
       turn one on, and it does that through PATCH. */
    idVerified: bool(s.idVerified),
    linkedinVerified: bool(s.linkedinVerified),
    companyVerified: bool(s.companyVerified),
    revenueVerified: bool(s.revenueVerified),
    references: num(s.references),
    rating: num(s.rating),
    reviews: num(s.reviews),
    sessions: num(s.sessions),
    analysis: num(s.analysis),
    completion: num(s.completion, 100),
    cancels12mo: num(s.cancels12mo),
    replyHrs: num(s.replyHrs),
    onTime: num(s.onTime, 100),
    tzLabel: str(s.tzLabel, 40) || 'IST (UTC+5:30)',
    tzOff: num(s.tzOff, 5.5),
    langs: arr(s.langs),
    geos: arr(s.geos),
    domains: arr(s.domains),
    stages: arr(s.stages),
    expertise: arr(s.expertise),
    /* `boosted` was here. Paid placement is gone from the product — a
       marketplace that sells position sells the one thing a founder is here to
       trust. Deleted rather than defaulted to false: there is no flag left. */
    /* A photograph, or the initials the UI falls back to. Read from `raw`
       rather than the merged `s`, so an explicit null clears it — merged, a
       null is indistinguishable from "this PATCH did not mention it". */
    photo: photoOf(raw.photo, prev.photo || ''),
    minPrice: num(s.minPrice),
    maxPrice: num(s.maxPrice),
    /* What the range above is denominated in. Display only. */
    currency: currencyOf(s.currency),
    /* How this mentor runs a session: how long it is, and what it costs.
       Both are the mentor's to set — unlike the tier, which is earned. A
       length outside the four the product offers is not a preference, it is a
       typo, so it falls back rather than being stored. */
    sessionMins: [15, 30, 45, 60].includes(Number(s.sessionMins)) ? Number(s.sessionMins) : 45,
    /* Paid is the default for a NEW mentor (Sept 2026): an account being
       created (onboarding 'required') that has not chosen yet starts on Paid,
       at the low end of the range they applied with, or ₹2,000. Existing
       records always carry an explicit priceMode, so nobody who chose Free is
       moved. */
    priceMode: s.priceMode === 'paid' || s.priceMode === 'free' ? s.priceMode
      : (s.onboarding === 'required' ? 'paid' : 'free'),
    sessionPriceInr: Math.max(0, Math.min(500000,
      (s.priceMode == null && s.onboarding === 'required')
        ? (num(s.sessionPriceInr) || num(s.minPrice) || 2000)
        : num(s.sessionPriceInr))),
    /* Where this mentor's sessions actually happen: their own Google Meet
       link. The mentor owns it, so the mentor is the host — they are already
       signed in, they can admit the founder, and nobody is waiting to be let
       into a room whose owner is not there.

       Empty until they set it, and empty is a state the product says out loud
       rather than papering over: a founder sees "waiting for the link", not a
       Join button that goes nowhere. */
    meetLink: meetLinkOf(s.meetLink),
    /* "I am at my desk now." A timestamp rather than a flag, because a mentor
       who closes the tab cannot tell us they left — so the claim expires on its
       own and a stale one never shows a founder a door that is not there.

       Almost never set by hand any more. It is kept alive by the mentor
       console's heartbeat — see markMentorPresence() below — because a mentor
       remembering to press a button before every spare half hour is a promise
       nobody keeps, and the field spent its whole life at 0 as a result. */
    availableUntil: num(s.availableUntil),
    /* The mentor's standing answer to "may founders ring me?".
       
       Stored as the NEGATIVE deliberately. Instant meetings are on for anybody
       who has a room to open, and a mentor who wants to be left alone opts out
       — so an existing record with no opinion on file, and a mentor who has
       never seen this switch, both mean "yes, when I am at my desk". Defaulting
       the other way would have shipped the feature switched off for all thirty
       mentors already in the registry, which is exactly the state it was being
       rescued from. */
    instantOff: bool(s.instantOff),
    /* The government ID the mentor uploaded for verification.
       A REFERENCE, never the bytes: the file lives in the attachment store
       like every other upload, and this is the id, the name and enough
       metadata for an administrator to know what they are about to open. Set
       only by POST /api/mentor/id-document and cleared by its DELETE; a
       mentor cannot assert one through a profile PATCH, because a document
       nobody uploaded is exactly the claim this field exists to prevent. */
    idDoc: shapeIdDoc(s.idDoc),
    /* Why this mentor is suspended, by whom, and what they were before — so
       reinstating puts back the status they actually had rather than
       guessing. Written only by suspendMentor(); a profile PATCH from the
       mentor cannot reach it (see the stripped keys in PATCH /api/mentors). */
    suspension: shapeSuspension(s.suspension),
    resume: text(s.resume, 4000),
    bio: text(s.bio, 1000),
    wins: arr(s.wins, 12, 300),
    avail: shapeAvail(s.avail),
    /* First-sign-in onboarding (profile, then session setup). 'required' is
       stamped only when an account is CREATED — by registration, by Google /
       LinkedIn / phone / email sign-in, or by an administrator — so mentors
       who existed before are never sent through it. The mentor console turns
       it to 'done' once both steps are finished; a record with no value
       (every older one) counts as done. */
    onboarding: ['required', 'done'].includes(s.onboarding) ? s.onboarding : '',
  };
}

let mentors = [];
try {
  if (existsSync(MENTORS_FILE)) {
    const parsed = JSON.parse(readFileSync(MENTORS_FILE, 'utf8'));
    if (Array.isArray(parsed)) mentors = parsed.map((m) => shapeMentor(m, m));
  }
} catch (err) {
  /* A corrupt file must not take the gateway down with it — say so and start
     from empty rather than crashing on boot. */
  console.log(`  data/mentors.json could not be read (${err.message}) — starting with an empty registry.`);
}

function saveMentors() {
  try {
    mkdirSync(dirname(MENTORS_FILE), { recursive: true });
    writeFileSync(MENTORS_FILE, `${JSON.stringify(mentors, null, 2)}\n`);
    schedulePush('mentors.json');
  } catch (err) {
    console.log(`  Could not write data/mentors.json: ${err.message}`);
  }
}

/* ══════════════════════════════════════════════════════════════════════════
   Is this mentor actually at a screen?

   `availableUntil` was a button. A mentor pressed "30 min" and founders could
   ring them for half an hour. Two things were wrong with that, and together
   they took the whole feature down:

     NOBODY PRESSED IT. Every mentor in the registry sat at availableUntil: 0,
     so the Instant option was greyed out on every profile in the product,
     permanently. A feature reachable only through a button that is not on the
     path anyone walks is a feature that does not exist.

     AND WHEN SOMEBODY DID, IT LIED. The ring lands on an open console — that
     is the whole mechanism. A mentor who pressed "30 min" and then closed the
     laptop stayed listed as free, and the founder who rang them watched a
     three-minute clock run out against a browser tab that was not there.

   So availability is no longer a claim; it is an observation. The console
   sends a beat while it is open, and that beat is what makes the mentor
   reachable — which is true by construction, because the beat and the ring
   travel to the same open tab. The room is still theirs (`meetLink`), and
   every request is still theirs to confirm or decline; presence only answers
   the question neither of those can: are they here right now. (`instantOff`,
   the old opt-out switch, is kept on the record but no longer read.)

   ── why the window is minutes and the beat is a minute ────────────────────

   A beat is worth PRESENCE_WINDOW_MS, and the console sends one every
   PRESENCE_BEAT_MS, so three beats have to go missing before a mentor drops
   off the board. That slack is deliberate: a tab that is throttled in the
   background, a laptop lid closed for a moment, a wifi hiccup — none of those
   mean somebody left, and flickering a mentor on and off the founder's list
   is worse than being a couple of minutes stale. The cost of being stale is
   bounded and already paid for: a ring to somebody who has gone expires on
   its own in three minutes and refunds itself.

   ── and why this writes to disk as rarely as it can ───────────────────────

   The Experts engine reads mentors.json off the filesystem, so the founder's
   browse list only learns about presence when the file is written. But a beat
   a minute per online mentor is a file write a minute per online mentor, plus
   a Supabase push behind each one, for a number that mostly did not change.
   So a beat only writes when it changes something a founder could see: when
   the mentor comes on or goes off the board, or when the window has burned
   past half and needs extending. In the steady state that is one write every
   couple of minutes, not one every beat.
   ══════════════════════════════════════════════════════════════════════════ */

/** How long one heartbeat keeps a mentor on the board. */
const PRESENCE_WINDOW_MS = Math.max(60000, Number(process.env.VWP_PRESENCE_WINDOW_MS || 4 * 60 * 1000));
/** How often the console is asked to beat. Published to it, not assumed by it. */
const PRESENCE_BEAT_MS = Math.max(15000, Math.round(PRESENCE_WINDOW_MS / 4));

/* Last beat per mentor, in memory only. A restart forgetting who was at their
   desk is correct — after a restart nobody's console is connected either. */
const mentorBeats = new Map();

/* How recently a live beat has to have landed for a LEAVING beat to be read
   as stale rather than as somebody going.
 *
 * The console sends its leaving beat with `keepalive`, which browsers may
 * deliver on a slower path than an ordinary fetch. So a console that tears its
 * beat down and immediately rebuilds it — which React does on any dependency
 * change, not only on unmount — can land the pair out of order: the re-arm
 * first, the stale leave second. The mentor is then off the board with their
 * console open, and nothing puts them back until the next beat a minute later.
 * A founder who presses Start now in that window is told they are not at their
 * desk, which is the "sometimes" in "ringing does not work sometimes".
 *
 * A person who actually closes a tab does not send a beat a moment afterwards.
 * So this ordering is not ambiguous, and the cost of reading it the safe way is
 * bounded and already accepted everywhere else here: a mentor who really did
 * leave stays on the board for the rest of the window, and a ring that finds
 * nobody expires in three minutes and refunds itself. Being briefly stale is
 * the failure this product has already chosen; being invisible while present
 * is the one it cannot afford. */
const PRESENCE_LEAVE_GRACE_MS = 4000;

/**
 * Everything that has to be true before a founder may ring this mentor.
 *
 * An approved profile, a room to open, and the signed agreement. Presence is
 * asked separately by the caller, because these are things the mentor can fix
 * and presence is not.
 *
 * `instantOff` is no longer one of them. The console switch that set it was
 * removed along with the rest of the "Founders can ring you now" card, and a
 * flag nobody can see or change must not keep a mentor off the board forever.
 * A mentor with the console open can be requested; a request is something
 * they confirm or decline, so there is nothing to opt out of in advance.
 */
const instantEligible = (m) => Boolean(m)
  && m.status === 'active'
  && Boolean(m.meetLink)
  && security.platformSignedSync(m.id);

/** Why this mentor cannot be rung, in the words the console shows. Null when
 *  there is no reason — which is the only answer that means "you are live". */
function instantBlocker(m) {
  if (!m) return 'unknown';
  if (m.status !== 'active') return 'pending';
  if (!m.meetLink) return 'no_link';
  /* A ring puts the founder's words on the mentor's screen and, a minute
     later, the founder in their room. Neither may happen for a mentor who has
     not signed the confidentiality agreement. */
  if (!security.platformSignedSync(m.id)) return 'nda';
  return null;
}

/**
 * The mentor console just said it is open.
 *
 * Returns what the console needs to draw its own status, whether or not
 * anything was written — so a beat that changed nothing still answers with the
 * truth rather than an empty 200.
 */
function markMentorPresence(mentorId, { leaving = false } = {}) {
  const i = mentors.findIndex((m) => m.id === mentorId);
  if (i < 0) return null;
  const now = Date.now();
  const before = mentors[i];
  const wasAvailable = (before.availableUntil ?? 0) > now;

  /* A leaving beat that arrives on the heels of a live one is the reordering
     described at PRESENCE_LEAVE_GRACE_MS, not a mentor closing a tab. Answer
     with the truth and change nothing. */
  const lastBeat = mentorBeats.get(mentorId) ?? 0;
  if (leaving && now - lastBeat < PRESENCE_LEAVE_GRACE_MS) {
    return {
      live: (before.availableUntil ?? 0) > now,
      blocker: instantBlocker(before),
      availableUntil: before.availableUntil ?? 0,
      beatMs: PRESENCE_BEAT_MS,
      windowMs: PRESENCE_WINDOW_MS,
      ignoredStaleLeave: true,
    };
  }

  if (leaving) mentorBeats.delete(mentorId); else mentorBeats.set(mentorId, now);

  const blocker = instantBlocker(before);
  const live = !leaving && !blocker;
  const target = live ? now + PRESENCE_WINDOW_MS : 0;

  /* Write only when a founder could tell the difference: coming on, going off,
     or a window burned past half. Everything else is the same board. */
  const current = before.availableUntil ?? 0;
  const worthWriting = live
    ? current - now < PRESENCE_WINDOW_MS / 2
    : current > now;

  if (worthWriting) {
    mentors[i] = { ...before, availableUntil: target };
    saveMentors();
    const nowAvailable = target > now;
    if (wasAvailable !== nowAvailable) {
      /* The same event the manual button published, so the founder's browse
         list moves without a reload exactly as it always did. */
      publish('availability', {
        mentorId: before.id,
        name: before.name,
        available: nowAvailable,
        until: target,
        sessionMins: before.sessionMins,
      }, (c) => c.role === 'founder');
      console.log(`  [PRESENCE] ${before.name} (${before.id}) is ${nowAvailable ? 'on' : 'off'} the instant board`);
    }
  }

  return {
    live,
    blocker,
    availableUntil: mentors[i].availableUntil ?? 0,
    beatMs: PRESENCE_BEAT_MS,
    windowMs: PRESENCE_WINDOW_MS,
  };
}

/* ══════════════════════════════════════════════════════════════════════════
   Meetings.

   A meeting has two people in it who are not in the same browser, so the
   things they do together — the chat, the files, the notes, who has their
   camera on, who is sharing a screen — cannot live in either window. They
   live here, and both rooms poll the same record.

   What is deliberately NOT here: video and audio streams. Those never touch
   this process. Each side captures its own camera and its own screen locally;
   what crosses is the fact that it is happening, not the pixels. Carrying the
   pixels means WebRTC, a signalling channel and a TURN server, which is a
   different product decision from the one this file makes.
   ══════════════════════════════════════════════════════════════════════════ */

const MEETINGS_FILE = join(DATA_DIR, 'meetings.json');
const MAX_MEETINGS = 1000;

/**
 * Make room under MAX_MEETINGS instead of refusing every new meeting forever.
 *
 * The cap used to be a wall: the 301st room ever opened got a 507, and so did
 * every one after it, because nothing was ever removed. Now, at the cap, the
 * oldest rooms that carry nothing worth keeping — no chat, no files, no notes,
 * no booking behind them, and untouched for a week — are dropped first. If
 * none qualify the cap still holds, so a flood cannot grow the file without
 * bound. Returns true if there is now space.
 */
function pruneMeetings() {
  const WEEK = 7 * 24 * 60 * 60 * 1000;
  const now = Date.now();
  const empty = (m) => !(m.chat?.length) && !(m.files?.length) && !String(m.notes ?? '').trim()
    && !m.expertBookingId && (now - Number(m.startedAt || m.createdAt || 0)) > WEEK;
  const victims = meetings
    .filter(empty)
    .sort((a, b) => Number(a.createdAt || 0) - Number(b.createdAt || 0))
    .slice(0, Math.max(1, meetings.length - MAX_MEETINGS + 50));
  if (!victims.length) return false;
  const drop = new Set(victims.map((m) => m.id));
  for (let i = meetings.length - 1; i >= 0; i--) if (drop.has(meetings[i].id)) meetings.splice(i, 1);
  saveMeetings();
  log.warn(`  [MEETINGS] at the cap — pruned ${drop.size} empty room(s) older than a week`);
  return meetings.length < MAX_MEETINGS;
}
const MAX_CHAT = 400;
const MAX_FILES = 30;
/* 3 MB per file, base64 in a JSON record. Enough for a deck or a report,
   small enough that the file stays readable and the write stays atomic. */
const MAX_FILE_BYTES = 3 * 1024 * 1024;
const MEETING_STATUSES = ['scheduled', 'live', 'done', 'cancelled'];
const DURATIONS = [15, 30, 45, 60];

function shapeFile(f) {
  return {
    id: str(f.id, 40) || `f${Math.random().toString(36).slice(2, 9)}`,
    name: str(f.name, 160) || 'file',
    mime: str(f.mime, 120),
    bytes: num(f.bytes),
    by: f.by === 'mentor' ? 'mentor' : 'founder',
    at: num(f.at, Date.now()),
    kind: str(f.kind, 30) || 'document',
    /* data: URL, kept as-is after a length check. */
    data: typeof f.data === 'string' && f.data.length <= MAX_FILE_BYTES * 1.4 ? f.data : '',
  };
}

function shapeMessage(m) {
  return {
    id: str(m.id, 40) || `m${Math.random().toString(36).slice(2, 9)}`,
    by: ['mentor', 'founder', 'system'].includes(m.by) ? m.by : 'system',
    text: text(m.text, 1200),
    /* References into gateway/files.js, re-read from its index rather than
       trusted from the body — otherwise a client could show one filename
       beside somebody else's bytes. The room's separate Files tab still
       exists and still holds data URLs; this is the same document arriving in
       the conversation where it was actually discussed. */
    files: files.adoptFiles(m.files),
    at: num(m.at, Date.now()),
  };
}

/**
 * Who is behind a session, for a ticket header.
 *
 * A session carries a display name and an id, not an address — so a support
 * ticket that only had the session on it would leave an administrator with
 * nobody to email back. Resolved here, from the registries that actually hold
 * the account, and never from a request body: a support queue where the sender
 * is self-declared is a support queue that can be used to impersonate somebody.
 */
function whoIs(session) {
  if (!session) return { name: '', email: '' };
  if (session.role === 'mentor') {
    const m = mentors.find((x) => x.id === session.sub);
    return { name: m?.name || session.name || 'Mentor', email: m?.email || '' };
  }
  if (session.role === 'founder') {
    const f = founderById(session.sub);
    return { name: f?.name || session.name || 'Founder', email: f?.email || '' };
  }
  return { name: session.name || session.sub || '', email: '' };
}

/**
 * May this caller download this attachment, on the strength of a meeting?
 *
 * The meeting room is the one place in this product where *not* having an
 * account is a legitimate way to be a participant: a mentor sends a founder a
 * link over WhatsApp and the link is the credential. `GET /api/meetings/:id`
 * already works that way, and a file sent inside that room has to follow the
 * same rule or the founder can join the call and not open the deck.
 *
 * So the caller names the room — `?meeting=<id>` — and this applies exactly
 * the gate that route applies, no more and no less:
 *
 *   • the file must be referenced by that room's chat;
 *   • a signed-in founder or mentor must be the one named on the room, when
 *     the room names one.
 *
 * Worth being precise about what that is and is not. It is NOT "only the two
 * participants": a room whose `founderId` is still empty — one the mentor
 * opened before the founder ever arrived — admits any caller who can name it,
 * and so does an anonymous one. The unguessable meeting id is the credential,
 * which is the same rule `GET /api/meetings/:id` already runs on, and that
 * route hands over the entire meeting record including the chat. A file inside
 * that chat cannot sensibly be held to a stricter standard than the chat is.
 *
 * The consequence, stated plainly: forwarding a meeting link forwards the
 * files in it. That is the deliberate trade that lets a mentor send a founder
 * a link over WhatsApp and have the founder open the deck without an account.
 * Tightening it means requiring accounts on both sides of every room, which is
 * a product decision and not one to make quietly inside a download route.
 */
function meetingFileAllowed(session, fileId, meetingId) {
  const room = meetings.find((m) => m.id === meetingId);
  if (!room) return false;
  const referenced = (room.chat ?? []).some((m) => (m.files ?? []).some((f) => f.id === fileId));
  if (!referenced) return false;
  if (session?.role === 'founder' && room.founderId && room.founderId !== session.sub) return false;
  if (session?.role === 'mentor' && room.mentorId && room.mentorId !== session.sub) return false;
  return true;
}

/**
 * The meeting rule for files, plus the NDA.
 *
 * `meetingFileAllowed` is the capability rule the room has always had. A file
 * in a founder's room is the founder's material, so it follows the same
 * confidentiality rule the room record does (meetingFor in the security
 * block): the mentor on the room needs the NDA confirmed for it, and on a room
 * that belongs to a founder account a link holder gets nothing.
 */
async function meetingFileUnderNda(session, meetingId) {
  const room = meetings.find((m) => m.id === meetingId);
  if (!room) return false;
  if (session?.role === 'admin' || session?.role === 'founder') return true;
  if (session?.role === 'mentor') {
    const signed = await security.hasScopeNda(session.sub, security.roomScope(room.id));
    if (signed) {
      await security.record({
        actor: { role: 'mentor', sub: session.sub, name: whoIs(session).name },
        action: 'meeting.file_opened',
        target: { kind: 'meeting', id: room.id, label: room.topic },
        founderId: room.founderId, mentorId: room.mentorId,
        once: 30 * 60_000,
      });
    }
    return signed;
  }
  return !room.founderId;
}

/**
 * May this session open a mentor's identity document?
 *
 * Two answers, and no third. The mentor whose record it is — they uploaded
 * it, and `files.uploadedBy` already grants that, but a mentor whose session
 * was re-created still owns their own document and this says so. And an
 * administrator, because reviewing it is the entire point.
 *
 * Nobody else, ever. Not a founder who has booked them, not another mentor,
 * not somebody who has the file id: a government ID is the one attachment in
 * this product where "whoever holds the link" is the wrong access rule.
 */
function idDocumentAllowed(session, fileId) {
  if (!session || !fileId) return false;
  if (session.role !== 'admin' && session.role !== 'mentor') return false;
  const owner = mentors.find((m) => m.idDoc?.fileId === fileId);
  if (!owner) return false;
  return session.role === 'admin' || owner.id === session.sub;
}

/* Presence is now "is this person's workspace open", and nothing more.
   `mic`, `cam` and `sharing` were true of an embedded call this product ran
   itself; Google Meet runs the call and does not report any of that to us.
   The fields stay so that meetings written before this change still shape
   cleanly, and so a stale `mic:false` on disk cannot be mistaken for news. */
function shapePresence(p) {
  const one = (v) => ({ here: bool(v?.here), at: num(v?.at, 0) });
  return { mentor: one(p?.mentor), founder: one(p?.founder) };
}

/* ── who was actually in the room, and for how long ──────────────────────
   `presence` answers "are they here right now" and is all the two people in
   the room need. It cannot answer "did the mentor turn up", because it is
   false again the moment they close the tab — and that is the question a
   payout depends on.

   So attendance is the durable half: first arrival, last sighting, and total
   time present. It only ever goes UP, it is written by the server from the
   presence heartbeat, and — this is the part that matters — it is NEVER read
   off a request body. `shapeMeeting` takes it from the previous record and
   nothing else, so a founder who posts
   `{"attendance":{"mentor":{"msPresent":9999999}}}` changes nothing at all.

   That is what makes it safe to pay a mentor on. */
function shapeAttendance(a) {
  const one = (v) => ({
    firstAt: num(v?.firstAt, 0),
    lastAt: num(v?.lastAt, 0),
    msPresent: Math.max(0, num(v?.msPresent, 0)),
    joins: Math.max(0, num(v?.joins, 0)),
  });
  return { mentor: one(a?.mentor), founder: one(a?.founder) };
}

/* The room heartbeats every 15 seconds. A gap longer than this is a browser
   that was closed rather than a person who was sitting there, so it is not
   counted — otherwise a tab left open overnight reads as an eight-hour
   meeting and pays somebody for it. */
const PRESENCE_TICK_CAP_MS = 60_000;

/**
 * Fold one presence update into the attendance log.
 *
 * Called with the record before the write and the record after it, so the
 * transition — arrived, still here, left — is visible rather than inferred.
 */
function accrueAttendance(before, after, now = Date.now()) {
  const out = shapeAttendance(before?.attendance);
  for (const role of ['mentor', 'founder']) {
    const was = Boolean(before?.presence?.[role]?.here);
    const is = Boolean(after?.presence?.[role]?.here);
    const cur = out[role];

    if (is && !was) {
      cur.firstAt = cur.firstAt || now;
      cur.lastAt = now;
      cur.joins += 1;
      continue;
    }
    if (was && cur.lastAt) {
      /* Still here, or just left: either way the time since we last saw them
         counts, up to the cap. */
      cur.msPresent += Math.min(Math.max(0, now - cur.lastAt), PRESENCE_TICK_CAP_MS);
    }
    if (is) cur.lastAt = now;
  }
  return out;
}

/**
 * The Meet link on a mentor's profile, or ''.
 *
 * Meetings are created in three places — a booking's room being materialised,
 * a walk-in POST, an instant request being accepted — and each one would
 * otherwise have to remember to copy this across. shapeMeeting calls it, so
 * all three get it and none of them knows it happened.
 */
const mentorMeetLink = (mentorId) => {
  const id = str(mentorId, 40);
  if (!id) return '';
  return mentors.find((m) => m.id === id)?.meetLink || '';
};

/**
 * THE video URL for a meeting. One expression, one place, both participants.
 *
 * Every surface that offers a Join button — the founder's app, the mentor's
 * console, the meeting room, the join route — asks this. None of them decides
 * for itself. That is not tidiness: the bug this product shipped once was two
 * sides each working out the room and quietly disagreeing, and the fix is not
 * "be careful", it is having one answer that everybody reads.
 *
 * The room is the MENTOR'S, always. `googleMeetUrl` is the field that was
 * frozen onto this meeting when it started — write-once, so the two
 * participants can never drift onto two URLs — and what gets frozen into it
 * is the mentor's own link. `meetLink` behind it covers a scheduled booking
 * that has not been opened yet, where nothing has been frozen.
 *
 * AN ENDED MEETING HAS NO URL, and that is enforced here rather than in each
 * of the four UIs that render a Join button.
 *
 * Hiding the button in a page is a request nobody makes; withholding the
 * string is a room nobody can walk into. Both matter: the founder's card, the
 * mentor's console and the meeting room all stop offering it, AND anyone who
 * kept the JSON from an hour ago gets nothing back when they ask again. A
 * link that outlives its meeting is a link into a room two other people may
 * be using next.
 *
 * Empty means there is no video — either not yet or not any more — which the
 * UI says out loud rather than rendering a button that goes nowhere.
 */
const MEETING_OVER = new Set(['done', 'cancelled']);
const joinUrlFor = (meeting) => {
  if (!meeting) return '';
  if (MEETING_OVER.has(meeting.status)) return '';
  /* `endedAt` without a status is a record half-written by an older build or
     an interrupted save. Treat the timestamp as authoritative: it can only
     have been set by somebody ending the meeting. */
  if (meeting.endedAt) return '';
  return meeting.googleMeetUrl || meeting.meetLink || '';
};

/**
 * A meeting as it goes over the wire.
 *
 * Once it is over, the two video fields come off. Everything else stays —
 * the chat, the files, the notes, the recommendations are the point of
 * keeping the record at all — and `joinUrl` is stated explicitly as empty so
 * a client reading it does not have to infer the absence.
 *
 * This is the same rule as `joinUrlFor`, applied to the whole record rather
 * than to the one string, because `GET /api/meetings/:id` hands back the row
 * and a client that read `meeting.googleMeetUrl` directly would otherwise
 * walk straight past the gate.
 */
function publicMeeting(m) {
  if (!m) return m;
  const joinUrl = joinUrlFor(m);
  if (joinUrl) return { ...m, joinUrl };
  return { ...m, googleMeetUrl: '', meetLink: '', joinUrl: '' };
}

/**
 * Take the video link off a booking whose meeting is over.
 *
 * The Experts feature attaches `meetUrl` to any booking that has a meet code,
 * because it does not know when a session ended — the meeting record lives
 * here, not there. So the gateway takes it back off on the way past, which is
 * the same shape as every other thing this proxy fixes without editing the
 * feature.
 *
 * `ended` is added rather than the row being hidden: the founder should still
 * see the booking, the notes and the files. What they should not see is a
 * door into a room that may have two other people in it by now.
 */
function scrubEndedBooking(b) {
  if (!b || typeof b !== 'object') return b;
  const room = meetings.find((m) => m.id === roomIdForBooking(b));
  const over = b.status === 'done' || b.status === 'cancelled' || b.status === 'declined'
    || (room && (MEETING_OVER.has(room.status) || Boolean(room.endedAt)))
    || slotIsSpent(b);
  if (!over) return b;
  return { ...b, meetUrl: null, calendarUrl: null, ended: true, endedAt: room?.endedAt ?? null };
}

/**
 * The hour is gone, whether or not anybody said so.
 *
 * Every other clause in `scrubEndedBooking` needs somebody to have ended
 * something: a mentor pressing Mark completed, a room being closed, a
 * cancellation. None of that happens on the ordinary path, because the two of
 * them talk on the mentor's own Google Meet link and never open this
 * product's room at all — so a booking made for Tuesday at four kept handing
 * out a live door into the mentor's personal meeting room on Friday, and the
 * following Tuesday, and forever.
 *
 * The slot itself is the fact that does not need anybody's cooperation. Once
 * the booked session and its grace window have passed, the link comes off.
 *
 * GRACE is the same 45 minutes the founder's card already uses to keep an
 * overrunning meeting on screen, and it is a deliberate choice over zero: a
 * conversation that runs twenty minutes long should not have the door shut on
 * it because a clock says the hour is up.
 */
/* SLOT_GRACE_MS, slotStartMs and pairClosure are in ./thread-window.js —
   the Meet link, the instant path and the conversation all end on the same
   clock, and a rule three files hold separately is a rule three files can
   disagree about. */

/* ══════════════════════════════════════════════════════════════════════════
   A ROOM IS LIVE ONLY INSIDE ITS BOOKED WINDOW (Oct 2026).

   A meeting turned 'live' when somebody opened it and stayed 'live' until
   somebody pressed End — which, on a call that happens in Google Meet, nobody
   ever does. So the admin's "Live now" filled with rooms "started 3d ago —
   still in the room", fifteen of them, none of them real.

   The booked window is the fact that needs nobody's cooperation: from when
   the room opened to the booked length plus the same SLOT_GRACE_MS every
   other surface uses. Past that, the room is finished. endedAt is left
   empty on purpose — nobody recorded when they actually left, and writing the
   booked end there would print an attendance figure nobody measured.
   ══════════════════════════════════════════════════════════════════════════ */
function closeStaleMeetings(now = Date.now()) {
  let n = 0;
  for (let k = 0; k < meetings.length; k += 1) {
    const mt = meetings[k];
    if (mt.status !== 'live') continue;
    const start = mt.startedAt || mt.createdAt || 0;
    const mins = Number(mt.durationMin) || 45;
    if (!start || now < start + mins * 60_000 + SLOT_GRACE_MS) continue;
    meetings[k] = shapeMeeting({ status: 'done' }, mt);
    n += 1;
    publish('meeting-ended', { meetingId: mt.id, at: now },
      (c) => c.sub === mt.mentorId || c.sub === mt.founderId);
  }
  if (n) {
    saveMeetings();
    console.log(`  [MEETINGS] closed ${n} room(s) past their booked window`);
  }
  return n;
}

function slotIsSpent(b) {
  if (b?.status !== 'confirmed') return false;
  const start = slotStartMs(b);
  if (start === null) return false;                 // no usable slot — nothing to expire against
  const mins = Number(mentors.find((m) => m.id === b.mentorId)?.sessionMins) || 45;
  return Date.now() >= start + mins * 60_000 + SLOT_GRACE_MS;
}


/* ══════════════════════════════════════════════════════════════════════════
   WHEN A CONVERSATION IS OVER.

   A thread is one founder and one mentor, for good — it is not per booking,
   and it outlived everything that justified it. Two people who met once in
   March had an open line to each other in November, and a mentor's inbox
   filled with conversations that no longer had a session behind them.

   So the conversation lasts as long as the arrangement does. It is OPEN
   while there is a request nobody has answered, or a session still to come,
   or one happening right now. It CLOSES when the last of those has passed —
   and it closes read-only: every message, every file and every system line
   stays exactly where it is, for both sides and for an administrator
   investigating a report. What ends is the ability to add to it.

   THE WINDOW is SLOT_GRACE_MS after the booked end, the same 45 minutes the
   meeting link and the instant path already use, so the product holds one
   opinion about when a session is over rather than three.

   Booking again reopens it. That is the same thread with its whole history,
   not a new one, because `chat.open` is idempotent on the pair — which is
   also why closing is the right verb here and deleting would have been the
   wrong one.

   FAILS OPEN, everywhere. If the Experts engine is down, if a booking was
   made before ownership was recorded, if a row has no usable slot — the
   conversation stays open. Silencing two people because a store could not be
   read is a worse failure than a thread that outstays its session.
   ══════════════════════════════════════════════════════════════════════════ */

/* ═══════════════════════════════════════════════ the journey, as one answer ══

   The two run steps from journey.js, plus the two more the product already
   knows: has a mentor been booked over this idea, and has it been put in
   front of investors. Both are read live from the records that own them.

   The mentor step is NOT scoped to one idea, and that is deliberate rather
   than sloppy: an Experts booking is made against a brief the founder writes
   in that engine, which is not the same object as the idea row here, and
   pretending to a founder that their booking belongs to idea #2 when nothing
   recorded that would be the product inventing a link. "You have a session
   booked" is true and useful; "you have a session booked about this idea" is
   a claim there is no evidence for.
   ═══════════════════════════════════════════════════════════════════════════ */

/** The next thing worth doing, from the four statuses. A lookup, in order. */
function nextStep(steps) {
  const at = (id) => steps.find((x) => x.id === id) ?? {};
  const score = at('score');
  if (score.status === 'todo' || score.status === 'stale') {
    return { id: 'score', label: score.status === 'stale' ? 'Re-score the edited idea' : 'Score the idea',
      why: 'Everything else is easier to judge once you know how it reads against the record.' };
  }
  if (score.status === 'running') return { id: 'score', label: 'Scoring…', why: 'The engine is reading the idea.' };
  const apis = at('apis');
  if (apis.status === 'todo' || apis.status === 'stale') {
    return { id: 'apis', label: apis.status === 'stale' ? `Re-run ${apis.name.toLowerCase()}` : apis.name,
      why: apis.line };
  }
  const mentor = at('mentor');
  if (mentor.status !== 'done') {
    return { id: 'mentor', label: 'Take it to somebody who has done it',
      why: 'You have the evidence. An hour with an operator is what turns it into a decision.' };
  }
  const pitch = at('pitch');
  if (pitch.status !== 'done') {
    return { id: 'pitch', label: 'Put it in front of investors',
      why: 'Your report goes with it, and your contact details stay hidden until you approve a meeting.' };
  }
  return { id: null, label: 'Every step is done', why: 'Edit the idea and run it again when it changes.' };
}

/** Has this founder booked a mentor, and is one coming up. */
async function mentorStep(founderId) {
  let owned = [];
  let rows = [];
  try {
    [owned, rows] = await Promise.all([bookingsOwnedBy(founderId), allExpertBookings()]);
  } catch { return { status: 'todo', summary: null }; }
  const mine = new Set(owned);
  const theirs = rows.filter((b) => mine.has(b?.id));
  if (!theirs.length) return { status: 'todo', summary: null };

  const LIVE = new Set(['pending', 'rescheduled', 'confirmed']);
  const upcoming = theirs.filter((b) => LIVE.has(b?.status));
  const done = theirs.filter((b) => b?.status === 'done');
  const shown = upcoming[0] ?? done[0] ?? theirs[0];
  return {
    status: (upcoming.length || done.length) ? 'done' : 'todo',
    at: null,
    summary: {
      total: theirs.length,
      upcoming: upcoming.length,
      completed: done.length,
      mentor: shown?._mentor?.name ?? null,
      state: shown?.status ?? null,
      topic: String(shown?.topic ?? '').slice(0, 120) || null,
    },
  };
}

/** Has this idea been registered with investors. */
async function pitchStep(founderId) {
  const port = PROXY.find((p) => p.prefix === '/f/experts')?.port;
  if (!port) return { status: 'todo', summary: null };
  let mine = [];
  try {
    const r = await fetch(`http://127.0.0.1:${port}/api/pitches`, { signal: AbortSignal.timeout(5000) });
    if (!r.ok) return { status: 'todo', summary: null };
    mine = await security.filterPitches(await r.json(), founderId);
  } catch { return { status: 'todo', summary: null }; }
  if (!Array.isArray(mine) || !mine.length) return { status: 'todo', summary: null };
  return {
    status: 'done',
    summary: {
      total: mine.length,
      state: String(mine[0]?.status ?? '').slice(0, 40) || null,
      company: String(mine[0]?.company ?? mine[0]?.name ?? '').slice(0, 80) || null,
    },
  };
}

/* ═══════════════════════════════════════════ what a mentor may see of it ══

   A mentor reading a founder's idea is the most consequential disclosure in
   this product, and it already has a rule: the title is visible, the TEXT
   waits until the mentor confirms the Mentor Confidentiality Agreement for
   that one idea. See `/api/ideas/browse` and `/api/ideas/:id/view`.

   The validation is part of the idea, so it follows the text exactly. Before
   the signature, a mentor is told only HOW MANY steps have been run — a
   count, carrying nothing about the idea itself, and enough to decide which
   of sixty cards is worth opening. After it, they get the same summary the
   founder sees, through the same gate, on the same record.

   Two things are deliberately withheld even then.

   A STALE result is dropped rather than shown. It is an answer about words
   the mentor is not reading — the founder has edited the idea since — and a
   score that belongs to a different paragraph is worse than no score.

   The PDF path never crosses. It is a handle on the Reports engine's cache,
   it is not scoped to a mentor, and a mentor does not need it to have an
   informed hour: they need the number, the band and the risks.
   ═══════════════════════════════════════════════════════════════════════════ */

/** How many steps have been run over this idea, and nothing else. */
const ranCount = (row) =>
  journey.STEP_IDS.filter((id) => row?.steps?.[id]?.status === 'done').length;

/** The summary itself — only behind the per-idea NDA signature. */
function proofForMentor(row) {
  const done = (id) => (row?.steps?.[id]?.status === 'done' ? row.steps[id].summary : null);
  const score = done('score');
  const apis = done('apis');
  if (!score && !apis) return null;
  return {
    score: score && {
      total: score.total, band: score.band, confidence: score.confidence,
      recommendation: score.recommendation, comparables: score.comparables,
      records: score.records, risks: (score.risks ?? []).slice(0, 3),
      /* No `pdfUrl`, no `reportId`. See the note above. */
    },
    apis: apis && {
      total: apis.total, picks: (apis.picks ?? []).slice(0, 4).map((p) => p.name).filter(Boolean),
    },
  };
}

/** Everything the founder app's home page draws, in one call. */
async function journeyView(founderId, ideaRow) {
  const [run, mentor, pitch] = await Promise.all([
    journey.forIdea(founderId, ideaRow.id, ideaRow.text),
    mentorStep(founderId),
    pitchStep(founderId),
  ]);

  /* An engine this image does not ship cannot be run, and offering a button
     that can only fail is worse than saying so. A step that HAS a result from
     before the engine was switched off keeps it — the answer was true when it
     was computed and deleting it would lose a founder's work — but it is
     flagged, so the card can say the engine behind it is gone. */
  const can = journey.availability();
  const steps = journey.STEPS.map((meta) => {
    const cur = run.steps[meta.id];
    const off = can[meta.id] === 'off';
    const kept = cur.status === 'done' || cur.status === 'stale';
    return {
      id: meta.id,
      name: meta.name,
      verb: meta.verb,
      line: meta.line,
      module: meta.module,
      runnable: !off,
      engine: can[meta.id],
      ...cur,
      status: off && !kept ? 'off' : cur.status,
      error: off && !kept ? 'Not part of this deployment.' : cur.error,
    };
  });

  steps.push({
    id: 'mentor', name: 'Ask somebody who has done it', verb: 'Find mentors',
    line: 'Operators ranked on the same brief — skill, domain depth, reliability and schedule fit.',
    module: 'experts', runnable: false, error: null, ...mentor,
  });
  steps.push({
    id: 'pitch', name: 'Put it in front of investors', verb: 'Register it',
    line: 'Your report goes with it. Your contact details stay hidden until you approve a meeting.',
    module: 'pitch', runnable: false, error: null, ...pitch,
  });

  return {
    idea: ideas.mine(ideaRow),
    steps,
    next: nextStep(steps),
    running: journey.running(founderId),
    done: steps.filter((x) => x.status === 'done').length,
    total: steps.length,
  };
}

/** Every Experts booking, unenriched — one call for a whole-inbox sweep. */
async function allExpertBookings() {
  const port = PROXY.find((p) => p.prefix === '/f/experts')?.port;
  if (!port) return [];
  try {
    const r = await fetch(`http://127.0.0.1:${port}/api/bookings`, { signal: AbortSignal.timeout(5000) });
    if (!r.ok) return [];
    const all = await r.json();
    return Array.isArray(all) ? all : [];
  } catch {
    return [];
  }
}

/** The mentor's own session length, for the rule in ./thread-window.js. */
const sessionMinsOf = (mentorId) =>
  Number(mentors.find((m) => m.id === mentorId)?.sessionMins) || 45;

const OPEN_CLOSURE = { closed: false, closedAt: null };

/** Closure for every thread in a list, in one read of each store. */
async function closuresFor(list) {
  const out = new Map();
  if (!list.length) return out;
  const [rows, owners] = await Promise.all([allExpertBookings(), bookingOwnerMap().catch(() => ({}))]);
  const byPair = new Map();
  for (const b of rows) {
    const founderId = owners[b?.id];
    if (!founderId || !b?.mentorId) continue;    // legacy or unclaimed — cannot close anything
    const key = `${founderId}|${b.mentorId}`;
    if (!byPair.has(key)) byPair.set(key, []);
    byPair.get(key).push(b);
  }
  const at = Date.now();
  for (const t of list) {
    out.set(t.id, pairClosure(byPair.get(`${t.founderId}|${t.mentorId}`),
      { minsFor: sessionMinsOf, now: at }));
  }
  return out;
}

/** The same answer for one thread. */
async function closureFor(t) {
  const m = await closuresFor([t]);
  return m.get(t.id) ?? OPEN_CLOSURE;
}

/**
 * A thread as the clients read it.
 *
 * The note is deliberately dateless: this process runs in UTC and the two
 * people reading it do not, so the sentence says what happened and
 * `closedAt` carries the instant for whichever clock is about to print it.
 */
function withClosure(pub, c = OPEN_CLOSURE) {
  return {
    ...pub,
    closed: Boolean(c.closed),
    closedAt: c.closed ? c.closedAt : null,
    closedNote: c.closed
      ? 'This conversation closed when the session ended. Everything said here is still readable. Booking another meeting opens it again.'
      : '',
  };
}

/**
 * A meeting these two are already in.
 *
 * The second half of duplicate prevention, and the half that is easy to miss.
 * The instant-request store dedupes on a live REQUEST — one unanswered ask per
 * founder–mentor pair — which covers the double-click and the refresh. It stops
 * covering the moment the mentor accepts: the request is no longer pending, so
 * the next press of Start Instant Meeting sails straight through and books a
 * second room while the first one is still running. Two rooms, one pair, and
 * whichever of them opens the newer link is alone in it.
 *
 * Asking again is not a new intention. The founder pressed the button because
 * they wanted to be in a meeting with this mentor, and they already are — so
 * the answer is the room they are already in.
 *
 * Checked BEFORE any payment is claimed, because charging twice for one
 * conversation is the version of this bug that costs somebody money.
 */

/**
 * An instant request as the two consoles see it.
 *
 * Both sides get the SAME object from the same row, which is the point. The
 * founder's app and the mentor's console render from this and neither of them
 * ever constructs a URL — there is nothing here to construct one from except
 * the one Google issued.
 *
 * `videoState` rather than a bare url, because "not yet" and "never" are
 * different things to a person waiting: `creating` is a spinner, `failed` is
 * an apology and a refund, `ready` is a button.
 */
const publicRequest = (r) => ({
  id: r.meetingId,
  requestId: r.id,
  founderId: r.founderId,
  mentorId: r.mentorId,
  mentorName: r.mentorName,
  founderName: r.founderName,
  topic: 'Instant meeting',
  goal: r.goal,
  durationMin: r.sessionMins,
  priceInr: r.priceInr,
  /* Only once the mentor has started it — see hideRoomUntilStarted(). */
  googleMeetUrl: r.meet?.state === 'ready' && r.startedAt ? (r.meet.url || '') : '',
  videoState: r.meet?.state ?? 'creating',
  status: r.status,
  phase: instant.phaseOf(r),
  /* The window the MENTOR picked when they confirmed — the number both
     consoles count down. `confirmMins` rides along for rows written while the
     founder was the one choosing; nothing new reads it. */
  startMins: r.startMins ?? null,
  confirmMins: r.confirmMins ?? null,
  expiresAt: r.expiresAt,
  confirmedAt: r.confirmedAt ?? null,
  startBy: r.startBy ?? null,
  startedAt: r.startedAt ?? null,
});

/**
 * An instant request as the FOUNDER may see it.
 *
 * The row carries the mentor's room link from the moment it is requested,
 * because the mentor's side needs it. The founder does not get it until the
 * mentor has started the meeting: the whole point of Confirm → Start → Join
 * is that a founder never sits in a room the mentor has not opened, and a
 * link in the response would be a way to skip straight past both steps.
 */
const hideRoomUntilStarted = (r) => ((!r || r.startedAt || !r.meet?.url)
  ? r
  : { ...r, meet: { ...r.meet, url: '' } });

/**
 * May this session open this room?
 *
 * The rule, and it is enforced here rather than in any browser: you are the
 * founder on the record, or you are the mentor on it, or you are an
 * administrator. Guessing a meeting id gets you a 403, not a room.
 *
 * The deliberate hole: a meeting whose `founderId` is empty stays open to
 * whoever holds the link. Those are rooms opened before founders had accounts,
 * and rooms a mentor opened for a guest they invited by link — the id IS the
 * capability there, by design, and closing it would lock people out of rooms
 * they were legitimately sent. A meeting created by the instant flow always
 * has both ids, so this hole is not reachable from the paid path.
 */
function participantOf(meeting, session) {
  if (!meeting) return false;
  if (session?.role === 'admin') return true;
  if (session?.role === 'mentor') return meeting.mentorId === session.sub;
  if (session?.role === 'founder') {
    return meeting.founderId ? meeting.founderId === session.sub : true;
  }
  return !meeting.founderId;   // link-holding guest, only on a room with no owner
}

function shapeMeeting(raw, prev = {}) {
  const s = { ...prev, ...raw };
  return {
    id: prev.id || str(raw.id, 40) || `mt${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
    createdAt: num(prev.createdAt, Date.now()),
    mentorId: str(s.mentorId, 40),
    mentorName: str(s.mentorName, 80) || 'Mentor',
    founderName: str(s.founderName, 80) || 'Founder',
    founderCompany: str(s.founderCompany, 120),
    founderEmail: str(s.founderEmail, 160),
    topic: str(s.topic, 160),
    goal: text(s.goal, 1200),
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(s.date ?? '')) ? s.date : '',
    utcHour: num(s.utcHour),
    durationMin: DURATIONS.includes(Number(s.durationMin)) ? Number(s.durationMin) : 45,
    priceInr: Math.max(0, num(s.priceInr)),
    /* Which expert booking paid for this room, when one did. Set by the route
       from the ticket it just spent — never from the request body, or a
       founder could name somebody else's payment and let themselves in. A
       meeting with a price on it and no booking id behind it is a free
       mentor, a mentor's own room, or an administrator. */
    expertBookingId: str(prev.expertBookingId ?? raw.expertBookingId, 60),
    /* THE Google Meet link for this meeting — the one both sides are handed.

       There used to be a `roomName` here, a Jitsi room this product minted for
       itself. The lesson it was written for still holds and is why the link
       lives on the meeting record rather than being looked up twice: when the
       founder's page and the mentor's page each work out the room themselves,
       any divergence puts two people alone in two rooms with no error
       anywhere. Both sides read this field. Neither computes anything.

       It is the mentor's own link, copied here from their profile the first
       time this meeting is written without one. Copied rather than referenced,
       so a mentor who changes their profile link cannot move a room two people
       are already sitting in — and re-seeded while it is still empty, so a
       mentor who pastes their link after the room was created has it reach
       every meeting of theirs that is still waiting for one. */
    meetLink: meetLinkOf(s.meetLink) || mentorMeetLink(s.mentorId),

    /* A Google Meet room this product created, through the official API, under
       the platform's own Google account.

       This is the instant path, and it OUTRANKS meetLink everywhere it is set:
       `joinUrlFor()` below is the one place that decides, and every surface
       asks it rather than choosing for itself. Two fields rather than one
       because they are two different promises — `meetLink` is a link a mentor
       typed and this product cannot verify beyond its shape, `googleMeetUrl`
       is a room this product watched Google create and holds the space id for.

       WRITE-ONCE, and this is the whole synchronisation guarantee: `prev` wins
       on every subsequent write, so once a room has a URL here nothing — not a
       heartbeat, not a re-accept, not a PATCH from either browser — can move
       the two participants apart. The founder and the mentor are reading one
       string that only ever got written one time.

       Normally a room this product watched Google create. On a deploy with no
       Google credentials, or during a Google outage, it is the mentor's own
       pasted link instead — still a real room, still frozen here for the
       session. `googleMeetSpaceId` below is what tells the two apart.

       Empty on every meeting that is not an instant one, and empty is fine:
       the booking path still runs on the mentor's own link. */
    googleMeetUrl: /^https:\/\/meet\.google\.com\/[A-Za-z0-9_-]{3,60}(\/[A-Za-z0-9_-]{1,60})?$/
      .test(String(prev.googleMeetUrl ?? raw.googleMeetUrl ?? ''))
      ? String(prev.googleMeetUrl ?? raw.googleMeetUrl) : '',
    /* Where that URL came from, and the field that makes the one above
       unambiguous:

         spaces/<id>        the Meet REST API created this room for this
                            session, and here is its handle
         calendar:<eventId> the Calendar fallback did, on a consumer account
         (empty)            Google was unavailable and the session is running
                            in the mentor's own pasted room instead

       Never shown to anybody. It is what a support conversation about one
       specific room is conducted in, what a cleanup job would delete by, and
       the difference between "we made this" and "the mentor did". */
    googleMeetSpaceId: str(prev.googleMeetSpaceId ?? raw.googleMeetSpaceId, 120),

    /* WHICH founder this room belongs to. Set from the session on the route,
       never from the body — the whole point is that it identifies the person
       who is actually here rather than whoever a request claims to be. Empty
       on rooms made before founders had accounts, and on rooms a mentor
       opened for a guest, both of which stay reachable by link. */
    founderId: str(prev.founderId ?? raw.founderId, 60),
    status: MEETING_STATUSES.includes(s.status) ? s.status : 'scheduled',
    startedAt: num(s.startedAt),
    endedAt: num(s.endedAt),
    /* What the founder puts in front of the mentor before they meet. This is
       the mentor console's "founder information before the meeting". */
    startup: {
      name: str(s.startup?.name, 120),
      oneLiner: text(s.startup?.oneLiner, 400),
      stage: str(s.startup?.stage, 60),
      traction: text(s.startup?.traction, 800),
      asks: text(s.startup?.asks, 800),
      links: arr(s.startup?.links, 6, 300),
    },
    files: (Array.isArray(s.files) ? s.files : []).slice(0, MAX_FILES).map(shapeFile),
    chat: (Array.isArray(s.chat) ? s.chat : []).slice(-MAX_CHAT).map(shapeMessage),
    notes: text(s.notes, 6000),
    /* Written by the mentor after the meeting; the founder reads them. */
    recommendations: arr(s.recommendations, 12, 400),
    followUp: {
      requestedBy: ['mentor', 'founder', ''].includes(s.followUp?.requestedBy) ? s.followUp.requestedBy : '',
      note: text(s.followUp?.note, 600),
      when: str(s.followUp?.when, 60),
      status: ['', 'requested', 'accepted', 'declined'].includes(s.followUp?.status) ? s.followUp.status : '',
    },
    presence: shapePresence(s.presence),
    /* From `prev`, never from `raw`. See shapeAttendance. */
    attendance: shapeAttendance(prev.attendance),
  };
}

let meetings = [];
try {
  if (existsSync(MEETINGS_FILE)) {
    const parsed = JSON.parse(readFileSync(MEETINGS_FILE, 'utf8'));
    if (Array.isArray(parsed)) meetings = parsed.map((m) => shapeMeeting(m, m));
  }
} catch (err) {
  console.log(`  data/meetings.json could not be read (${err.message}) — starting empty.`);
}

function saveMeetings() {
  try {
    mkdirSync(dirname(MEETINGS_FILE), { recursive: true });
    writeFileSync(MEETINGS_FILE, `${JSON.stringify(meetings, null, 2)}\n`);
    schedulePush('meetings.json');
  } catch (err) {
    console.log(`  Could not write data/meetings.json: ${err.message}`);
  }
}

/* ══════════════════════════════════════════════════════════════════════════
   The meeting the Experts feature promised but nobody created.

   The Experts app books its own meetings, in its own store, and hands out a
   room link built by features/experts/server/meet.js:

       /meeting?id=mt-x-<code>&role=founder

   That room lives HERE, in data/meetings.json — and nothing ever created it.
   The booking existed, the link looked right, and clicking it landed on
   "This meeting could not be opened". Every meeting link the Experts booking
   flow has ever produced was dead on arrival.

   Two ways to fix it. Edit the Experts server to POST a meeting to the
   gateway when a booking is confirmed — a change inside features/, in a
   feature that has no business knowing this API exists. Or notice that the
   room code IS the booking reference, and look it up on the way past.

   This is the second. The room is created the first time somebody opens it,
   from the booking that owns that code, which means:

     • no feature is edited, and none learns the gateway has a meeting store;
     • an id nobody booked stays a 404 — the Experts store is the authority
       on whether the code is real, not the URL;
     • a paid mentor's booking only exists because the paywall let it through,
       so materializing it cannot become a way around paying.

   The unguessable code is the capability, exactly as it is for every other
   meeting link in this product.
   ══════════════════════════════════════════════════════════════════════════ */

/* `mt-x-` is meet.js's own prefix. Anything else is not its to answer for. */
const EXPERTS_ROOM = /^mt-x-([a-z0-9]{2,8}-[a-z0-9]{2,8}-[a-z0-9]{2,8})$/;

/**
 * THE room id for a booking. One formula, used by both sides.
 *
 * There were two. The Experts app built `mt-x-<meetCode>` and the mentor
 * console built `mt-<mentorId>-<bookingId>`, which meant the founder and the
 * mentor opened different rooms for the same session and sat waiting for
 * each other in two empty Jitsi calls.
 *
 * The meet code is the right basis: both stores already carry it, it is
 * unguessable, and it is minted once when the booking is made. Exported so
 * the mentor portal can ask rather than re-derive — a formula copied into two
 * files is a formula that will disagree again.
 */
const roomIdForBooking = (booking) =>
  (booking?.meet ? `mt-x-${booking.meet}` : `mt-${booking?.mentorId ?? 'x'}-${booking?.id ?? ''}`.slice(0, 40));

/**
 * When an Experts booking actually starts, as milliseconds.
 *
 * The Experts feature stores a slot as a UTC date string and a UTC hour; the
 * money layer's refund policy asks "how many hours from now does this start".
 * This is the one place the two are converted, so a cancellation fee can
 * never be computed from a date string somebody parsed a second way.
 *
 * Null when there is no usable slot — and null is honest: `cancelBooking`
 * reads a missing `startsAt` as "no timing information", which makes the
 * refund full rather than late. Guessing a time here would be guessing
 * somebody's money.
 */
/* ══════════════════════════════════════════════════════════════════════════
   THE HOUR THEY ALREADY AGREED ON.

   Instant availability is presence: the mentor's console is open, so a ring
   has somewhere to land. That is the right rule for a stranger pressing a
   button on a profile, and it is the wrong rule for the one case where these
   two people have already agreed to meet — a confirmed booking, and the
   clock has reached it.

   At that moment "are they at their desk" is not the question anybody is
   asking. The question is "are you there?", and the honest way to ask it is
   to ring. So a booked slot that is happening NOW opens the instant path for
   that pair and for nobody else: it is not a mentor going on the board, it is
   two people with an appointment being allowed to call each other about it.

   THE WINDOW is deliberately the same one the founder's meeting card already
   uses, so the product does not hold two opinions about when a session is
   happening:

     opens   JOIN_OPENS_MS before the slot — the room is already worth opening
     closes  the session's length plus SLOT_GRACE_MS — the same 45 minutes an
             overrunning conversation is given everywhere else

   CONFIRMED ONLY. A pending request is not an appointment; a booking the
   mentor has not accepted must not let either side ring the other.
   ══════════════════════════════════════════════════════════════════════════ */

/** How early a booked slot starts counting as "now". Matches the founder's card. */
const SLOT_OPENS_EARLY_MS = 10 * 60_000;

/**
 * Is this founder and this mentor inside a slot they both agreed to?
 *
 * Returns the booking when they are and null when they are not, so a caller
 * can say WHICH session it is rather than merely that there is one.
 */
async function bookedSlotNow(founderId, mentorId, now = Date.now()) {
  if (!founderId || !mentorId) return null;
  let rows;
  try { rows = await expertsBookingsFor(mentorId); } catch { return null; }
  const mins = Number(mentors.find((m) => m.id === mentorId)?.sessionMins) || 45;
  return rows.find((b) => {
    if (b.founderId !== founderId) return false;
    if (b.status !== 'confirmed') return false;
    const start = slotStartMs(b);
    if (start === null) return false;
    return now >= start - SLOT_OPENS_EARLY_MS
      && now <= start + mins * 60_000 + SLOT_GRACE_MS;
  }) ?? null;
}

/**
 * One mentor's real bookings, read from the Experts feature and stamped with
 * the room id and the founder who actually booked, where the ownership ledger
 * knows it.
 */
/* ══ ringing a founder into a SCHEDULED session ════════════════════════════
   The mentor presses "Join Google Meet" on a confirmed booking: their Meet
   opens, the founder's portal rings with a Join button and a clock, and the
   mentor sees "Waiting for <founder>…" until the founder answers. In memory
   on purpose — a ring is two minutes long and means nothing after a restart. */
const SESSION_RING_MS = 2 * 60_000;
const sessionRings = new Map();            // bookingId -> ring
const liveRing = (r) => {
  if (r && r.status === 'ringing' && Date.now() > r.ringUntil) r.status = 'missed';
  return r ?? null;
};

async function expertsBookingsFor(mentorId) {
  return expertsBookingsWhere((b) => b.mentorId === mentorId);
}

/** Every booking in the Experts feature that `keep` accepts, stamped the same way. */
async function expertsBookingsWhere(keep) {
  const port = PROXY.find((p) => p.prefix === '/f/experts')?.port;
  if (!port) return [];
  let all = [];
  try {
    const r = await fetch(`http://127.0.0.1:${port}/api/bookings`, { signal: AbortSignal.timeout(5000) });
    if (!r.ok) return [];
    all = await r.json();
  } catch {
    return [];   // Experts is not running in this deploy
  }
  if (!Array.isArray(all)) return [];

  const mine = all.filter(keep);
  return Promise.all(mine.map(async (b) => {
    const mentorId = b.mentorId;
    const ownerId = await bookingOwner(b.id);
    const owner = ownerId ? founderById(ownerId) : null;
    const roomId = roomIdForBooking(b);
    const room = meetings.find((m) => m.id === roomId);
    const over = b.status === 'done' || b.status === 'cancelled' || b.status === 'declined'
      || Boolean(room && (MEETING_OVER.has(room.status) || room.endedAt));
    return {
      ...b,
      roomId,
      founderId: ownerId ?? '',
      /* The Experts feature has one shared account and would name the same
         person on every booking. Where the ledger knows who actually booked,
         that wins. */
      founderName: owner?.name ?? b.founderName ?? '',
      founderEmail: owner?.email ?? '',
      /* Where this session happens. The mentor console shows the founder's
         copy of the Join link so a mentor can see, before the hour arrives,
         whether the founder has anything to click.

         Withheld once the meeting is over, for the same reason the founder's
         copy is: the workspace, the notes and the files stay, the door does
         not. `ended` says which, so the console can say "this meeting has
         ended" rather than "your mentor has not set a link". */
      meetLink: over ? '' : mentorMeetLink(mentorId),
      ended: over,
      endedAt: room?.endedAt ?? null,
      real: true,
    };
  }));
}

/* ══════════════════════════════════════════════════════════════════════════
   One vocabulary for the whole product.

   A founder picks Business areas. A mentor ticks Advisory scope. Those are the
   two halves of the same list, and the ranking is mostly the overlap between
   them — so if the two screens ever render different lists, mentors quietly
   stop being findable for the areas whose labels moved, and nothing anywhere
   reports an error.

   They were separate arrays: one in features/experts/server/config.js, which
   is what the Python scorer actually compares against, and one hardcoded near
   the top of shell/portals/mentor-portal.html. Identical today, by hand, with
   nothing keeping them that way.

   The Experts service owns the list, because it owns the scoring. This is a
   cache in front of it, served to any document that asks. Cached rather than
   proxied per request: it changes on deploy, not on the hour, and the mentor
   portal asks for it on every load.

   Null on failure rather than a copy of the list. A stale duplicate in this
   file would be the exact thing this exists to prevent — the caller falls back
   to its own constant and carries on, which is honest about where the list
   came from. */
let taxonomyCache = null;              // { at, value }
const TAXONOMY_TTL_MS = 5 * 60 * 1000;

async function sharedTaxonomy() {
  if (taxonomyCache && Date.now() - taxonomyCache.at < TAXONOMY_TTL_MS) {
    return taxonomyCache.value;
  }
  const port = PROXY.find((p) => p.prefix === '/f/experts')?.port;
  if (!port) return null;
  try {
    const r = await fetch(`http://127.0.0.1:${port}/api/config`, {
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) throw new Error(`experts answered ${r.status}`);
    const cfg = await r.json();
    const t = cfg?.taxonomy;
    if (!Array.isArray(t?.topics) || !t.topics.length) throw new Error('no topics in it');
    taxonomyCache = { at: Date.now(), value: t };
    return t;
  } catch {
    /* Experts is not up in this deploy, or not up YET. Do not cache the
       failure — the next asker should try again rather than inherit a null
       for five minutes because they happened to load during a restart. */
    return null;
  }
}

async function materializeFromExperts(id, session = null) {
  const m = EXPERTS_ROOM.exec(id);
  if (!m) return null;
  const code = m[1];

  const expertsPort = PROXY.find((p) => p.prefix === '/f/experts')?.port;
  if (!expertsPort) return null;

  let bookings;
  let account = {};
  try {
    const [b, a] = await Promise.all([
      fetch(`http://127.0.0.1:${expertsPort}/api/bookings`, { signal: AbortSignal.timeout(4000) }),
      fetch(`http://127.0.0.1:${expertsPort}/api/account`, { signal: AbortSignal.timeout(4000) }).catch(() => null),
    ]);
    if (!b.ok) return null;
    bookings = await b.json();
    if (a?.ok) account = await a.json();
  } catch {
    /* Experts is not running — this deploy may not include it. A 404 with a
       readable reason beats inventing a meeting out of nothing. */
    return null;
  }

  const booking = Array.isArray(bookings) ? bookings.find((x) => x.meet === code) : null;
  if (!booking) return null;

  const mentor = booking._mentor ?? {};

  /* Who is on the founder side of this room.
     The Experts feature answers with its one shared account, which names the
     same person for everybody. If a founder is signed in, they are the
     founder — that is the whole of "improve the accuracy of connecting
     founders to mentors". The shared account is the fallback for a guest
     opening a link, where it is the only name anybody has. */
  /* The ownership ledger knows who actually booked, and it outranks both the
     caller and the shared account: a room materialised by the MENTOR opening
     it first used to be written with no founder at all — which made it a
     guest room anybody holding the link could read and write — and with the
     shared account's name, company and email on it, which are one particular
     founder's details shown in every other founder's room. */
  const ownerId = await bookingOwner(booking.id).catch(() => null);
  const owner = ownerId ? founderById(ownerId) : null;
  const me = owner
    ?? (session?.role === 'founder' && !ownerId ? founderById(session.sub) : null);
  const meId = ownerId || (me ? session.sub : '');
  let meCompany = '';
  if (meId) {
    try { meCompany = (await founders.get(meId))?.company ?? ''; } catch { /* no profile yet */ }
  }

  /* WHICH payment bought this hour.

     The Experts feature holds the booking and knows nothing about money; the
     gateway's ownership map is the only thing that links the two. Without
     this the settlement layer cannot find the room a paid booking produced,
     and a mentor who did not turn up would never be caught — the attendance
     log would exist and nothing would be reading it. */
  const paidWith = await bookingPayment(booking.id).catch(() => null);

  const meeting = shapeMeeting({
    id,
    expertBookingId: paidWith ?? '',
    mentorId: booking.mentorId,
    mentorName: mentor.name ?? 'Mentor',
    founderId: meId,
    founderName: me?.name || (meId ? 'Founder' : account.name) || 'Founder',
    founderCompany: meId ? meCompany : (account.company ?? ''),
    founderEmail: me?.email || (meId ? '' : account.email) || '',
    topic: booking.topic ?? 'Mentor session',
    goal: booking.goal ?? '',
    date: booking.date ?? '',
    utcHour: booking.utcHour ?? 0,
    durationMin: mentor.sessionMins ?? 45,
    priceInr: mentor.priceMode === 'paid' ? (mentor.sessionPriceInr ?? 0) : 0,
    /* The Experts feature holds mentors of its own as well as the verified
       ones, and only the verified ones are in `mentors` here. Passing the
       link the booking already carries covers both; shapeMeeting falls back
       to the registry lookup when this is empty. */
    meetLink: mentor.meetLink ?? '',
    /* A booking that is done keeps a done room, so its notes and
       recommendations are still readable afterwards. */
    status: booking.status === 'done' ? 'done' : 'scheduled',
    startup: { name: meId ? meCompany : (account.company ?? ''), oneLiner: booking.goal ?? '' },
  });

  meetings.push(meeting);
  saveMeetings();
  console.log(`  opened the room for Experts booking ${booking.id} (${code})`);
  return meeting;
}

/* ══════════════════════════════════════════════════════════════════════════
   Who is listening, and how they are told.

   One Set of open response streams. `publish` writes to the ones a given
   event actually concerns, so a mentor is not woken by somebody else's room
   and a founder is not told about a mentor they have never looked at.

   A dead socket is removed on write failure rather than on a timer: the
   browser may vanish without closing cleanly, and the next publish is the
   cheapest place to find out.
   ══════════════════════════════════════════════════════════════════════════ */

const liveClients = new Set();

function publish(event, data, matches = () => true) {
  const frame = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const client of liveClients) {
    if (!matches(client)) continue;
    try {
      client.res.write(frame);
    } catch {
      liveClients.delete(client);
    }
  }
}

/* Proxies and load balancers close a stream that has said nothing for a
   while, and the browser's reconnect is not free. A comment frame every 25
   seconds is the smallest thing that keeps the pipe honestly open. */
setInterval(() => {
  for (const client of liveClients) {
    try { client.res.write(': keep-alive\n\n'); } catch { liveClients.delete(client); }
  }
}, 25000).unref();

/* Instant requests expire on read, and the founder's app reads every 45
   seconds — but a confirmed request the mentor never starts is a refund that
   should not wait for somebody to look. A slow sweep keeps both clocks honest
   when nobody is polling. */
setInterval(() => {
  expireInstant().catch((err) => log.warn(`  [INSTANT] sweep failed — ${err.message}`));
}, 30000).unref();

/* ── how big a JSON body may be ──────────────────────────────────────────
   The default is deliberately small: almost every body in this file is a
   handful of fields, and a 60 KB cap is a cheap way to stop a stranger from
   posting a megabyte at a route that expected a name.

   A profile is the exception, and it was a silent one. A profile photograph
   is stored as a data URL on the record (see photoOf) — the browser crops and
   re-encodes to 512 px first, but the base64 of even a small JPEG is hundreds
   of kilobytes, so every save that carried a photo was refused here with
   "body too large" before any of this file's own validation ran. From the
   mentor console that looked like the photo simply not sticking: the field
   showed the new face, the save came back an error the form did not surface,
   and the next poll painted the old record.

   So the four routes that can carry a photograph get a limit sized for one —
   512 KB decoded, plus base64's 4/3 inflation, plus the rest of the profile —
   and nothing else in the file moves. */
const PROFILE_BODY_LIMIT = 1_200_000;

/** Reads a JSON body, with a ceiling. Throws rather than answering itself. */
async function readBody(req, limit = 60000) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > limit) { req.destroy(); throw new Error('body too large'); }
  }
  return JSON.parse(raw || '{}');
}

/** The URL that opens a module with the CALLER's idea already loaded. */
function moduleUrl(mod, origin, { embed = false, idea = '' } = {}) {
  const base = origin || mod.origin;
  /* A path, not an origin. Everything is behind one host now, so the feature's
     "change idea" link is simply a link — no port to guess, nothing to rewrite
     when this is deployed under a real domain. */
  const query = new URLSearchParams({ home: '/app' });
  if (idea) query.set('idea', idea);
  /* `embed=1` means "you are inside the product shell". Every feature reads it
     and drops its own header and sidebar, because the shell is already drawing
     those and two of each is what made one product look like four. Absent — a
     feature opened on its own port, or through /go/:module — each feature is
     still a complete application with its own chrome, exactly as built. */
  if (embed) query.set('embed', '1');
  return `${base}/?${query}${mod.path ?? ''}`;
}

/* Each feature's own status, resolved from its own health endpoint so the
   answer comes from the feature rather than from this file's assumptions. */
async function aggregateHealth(idea = '') {
  const services = snapshot();
  const modules = await Promise.all(
    MODULES.map(async (m) => {
      const own = services.filter((s) => m.services.includes(s.id));
      const up = own.every((s) => s.ready);

      /* The framed address is a path on this origin, always. The supervisor
         still discovers which loopback address a dev server actually came up
         on, but that is now the gateway's problem when it proxies rather than
         the browser's when it frames — so its answer no longer belongs here. */
      const origin = m.origin;

      let detail = null;
      if (up && m.id === 'reports') {
        try {
          const r = await fetch(`http://127.0.0.1:${services.find((s) => s.id === 'reports-api').port}/api/health`, {
            signal: AbortSignal.timeout(3000),
          });
          detail = await r.json();
        } catch { /* the shell shows "starting"; nothing to add */ }
      }
      return {
        id: m.id,
        name: m.name,
        up,
        origin,
        /* `url` is what the shell frames, so it is the embedded one. `openUrl`
           is the same feature standing on its own, for the New tab button. */
        url: moduleUrl(m, origin, { embed: true, idea }),
        openUrl: moduleUrl(m, origin, { idea }),
        services: own.map((s) => ({
          id: s.id, label: s.label, status: s.status, ready: s.ready,
          port: s.port, detail: s.detail, hint: s.hint,
          startingMs: s.startingMs, tail: s.tail,
        })),
        detail,
      };
    }),
  );
  return {
    status: modules.every((m) => m.up) ? 'ok' : 'partial',
    gateway: { port: GATEWAY_PORT, uptimeMs: Math.round(process.uptime() * 1000) },
    modules,
  };
}

/* ══════════════════════════════════════════════════════════════════════════
   One person, two accounts.

   Founder credentials and mentor credentials live in separate buckets keyed
   by email, so the same human signing up on both sides gets two ids in two
   namespaces that no id comparison can ever equate. Every guard in the
   instant flow was an id comparison. Which is why a founder who had also
   listed themselves as a mentor could ring themselves: the store saw two
   different parties, addressed the invitation to the founder id, and the
   founder's own tab took the call.

   It is not a harmless curiosity. The card says "<your name> wants to meet
   right now" over a blurred page with a three-minute clock on it, and the
   only honest reading of that screen is that the product is broken.

   So identity here is the CREDENTIAL, not the id. Two accounts are the same
   person when they were opened with the same email, linked to the same
   Supabase user, or verified on the same phone number — the three things a
   sign-in door actually proves. Anything softer (a matching display name)
   would refuse two real people who happen to share one, which is a worse
   failure than the one being fixed.

   Returns false when either side cannot be resolved. A guard that cannot see
   both credentials must not be the thing that blocks a legitimate meeting.
   ══════════════════════════════════════════════════════════════════════════ */
function sameHuman(mentorId, founderId) {
  if (!mentorId || !founderId) return false;
  const m = credBySub('mentor', mentorId);
  const f = credBySub('founder', founderId);
  if (!m || !f) return false;

  const email = (v) => String(v ?? '').trim().toLowerCase();
  /* The bucket key is the confirmed email on both sides. Phone-only signups
     are filed under a synthetic key, so the cred's own fields are checked too
     rather than the key alone. */
  if (email(m.email) && email(m.email) === email(f.email)) return true;
  if (email(m.cred?.email) && email(m.cred?.email) === email(f.cred?.email)) return true;
  if (m.cred?.supabaseId && m.cred.supabaseId === f.cred?.supabaseId) return true;
  const phone = (v) => String(v ?? '').replace(/[^0-9]/g, '');
  if (phone(m.cred?.phone).length >= 8 && phone(m.cred?.phone) === phone(f.cred?.phone)) return true;
  return false;
}

/* The answer both directions give. One message, because it is one mistake:
   the person is signed in on both sides of their own marketplace and has
   pressed the button on themselves. */
const selfRing = (res) => json(res, 409, {
  error: 'self_ring',
  detail: 'That mentor account and this founder account belong to the same person, '
    + 'so there is nobody on the other end of the call.',
});

/**
 * Build the meeting record for an instant request that has STARTED, and mark
 * the paid booking behind it as scheduled.
 *
 * Idempotent — a second call finds the room and changes nothing. Nothing here
 * talks to Google: the room is the mentor's own link, reserved on the request
 * row when the founder asked, and copied across.
 */
async function openInstantRoom(r) {
  if (!r?.meetingId) return null;
  let meeting = meetings.find((m) => m.id === r.meetingId);
  if (!meeting) {
    meeting = shapeMeeting({
      id: r.meetingId,
      mentorId: r.mentorId,
      mentorName: r.mentorName,
      founderId: r.founderId,
      founderName: r.founderName,
      founderCompany: r.founderCompany,
      topic: 'Instant meeting',
      goal: r.goal,
      durationMin: r.sessionMins,
      priceInr: r.priceInr,
      expertBookingId: r.expertBookingId ?? '',
      /* The one room, carried from the request that reserved it. */
      googleMeetUrl: r.meet?.state === 'ready' ? (r.meet.url || '') : '',
      googleMeetSpaceId: r.meet?.spaceId ?? '',
      status: 'live',
      startedAt: r.startedAt || Date.now(),
    });
    meetings.push(meeting);
    saveMeetings();
  }
  /* The session is happening. Paying for an instant request bought a claim
     on the next half hour; this is the moment it was given, and until it is
     recorded the booking is paid-for and not_scheduled — which is what
     `markCompleted` refuses to complete and what the payout clock will never
     start from. Swallowed rather than failed: the two people are in the room
     either way. */
  if (r.expertBookingId) {
    try {
      await markScheduled(r.expertBookingId);
    } catch (err) {
      log.warn(`  [INSTANT] could not mark ${r.expertBookingId} scheduled — ${err.message}`);
    }
  }
  return meeting;
}

/* ══════════════════════════════════════════════════════════════════════════
   Starting an instant meeting.

   ONE implementation, reachable under two names: /api/instant/request, which
   the founder app has always called, and /api/meetings/instant, the name in
   the integration spec. Two routes onto one function rather than two handlers
   that have to be kept agreeing — a second copy of this logic is a second
   place a Google space could be created, and that is the bug being designed
   out.
   ══════════════════════════════════════════════════════════════════════════ */
async function startInstantMeeting(req, res) {
  const s = sessionFromReq(req);
  if (s?.role !== 'founder') return json(res, s ? 403 : 401, { error: 'sign in as a founder to request a session' });
  let body = {};
  try { body = await readBody(req); } catch { /* all fields optional but mentorId */ }

  const mentor = mentors.find((m) => m.id === String(body?.mentorId ?? ''));
  if (!mentor) return json(res, 404, { error: 'unknown mentor' });

  /* How long this will ring for, in the words the notification uses. Read off
     the store's own constant so the sentence and the clock cannot drift. */
  const ringMins = Math.round(instant.RING_MS / 60000);

  /* Nothing to choose here any more. The founder asks; the request rings for
     a fixed two minutes; the MENTOR answers with when they can start. A
     `confirmMins` still arriving from an older founder app is ignored rather
     than refused — it was a choice that is no longer theirs to make, and
     rejecting it would break a tab somebody left open. */

  /* Before the room, the price and the ticket: is the mentor on the other end
     of this the person pressing the button? See sameHuman(). First, because
     everything below it either charges somebody or rings somebody. */
  if (sameHuman(mentor.id, s.sub)) return selfRing(res);

  /* ── every press rings the mentor ─────────────────────────────────────
     There used to be an "already in one?" short-cut here that answered a
     press with the room the pair were last in. Both people now go straight
     to Google Meet and nobody comes back to end the room, so that short-cut
     skipped the mentor entirely. Each "Request instant meeting" is a new
     ring: founder waits → mentor confirms → founder gets Join meeting. An
     open, unanswered request is still replayed below, so a double press does
     not ring (or charge) twice. */

  /* ── already asked? ──────────────────────────────────────────────────
     A request these two still have open — waiting for the confirm, or
     confirmed and waiting for the start — IS the answer to this press, and
     it has already been paid for. Asked before the ticket store, because a
     second press would otherwise find no unspent ticket, put a payment sheet
     in front of somebody who has already paid, and then replay the request
     anyway with the second payment attached to nothing. Before availability
     too: a mentor who confirmed and then lost their connection for a moment
     has not un-confirmed. */
  const pendingAsk = await instant.openBetween(s.sub, mentor.id);
  if (pendingAsk) {
    const settled = await instant.waitForMeet(pendingAsk.id, 8000);
    return json(res, 200, {
      success: true,
      request: hideRoomUntilStarted(settled ?? pendingAsk),
      replayed: true,
      meeting: publicRequest(settled ?? pendingAsk),
    });
  }

  /* ── the hour they already agreed on ─────────────────────────────────
     Read once, and used twice below: it decides whether this founder may ring
     at all, and — the half that costs money if it is got wrong — whether this
     ring is a purchase or a way into something already bought. */
  const slot = await bookedSlotNow(s.sub, mentor.id);

  /* Presence, OR an appointment. See bookedSlotNow(): a booking these two
     confirmed, whose hour has arrived, is a stronger claim on the instant
     path than a heartbeat is — they are not strangers deciding whether to
     interrupt each other, they are two people who arranged this. */
  if ((mentor.availableUntil ?? 0) <= Date.now() && !slot) {
    return json(res, 409, {
      error: 'not_available',
      detail: `${mentor.name.split(' ')[0]} is not marked available right now. Book a time instead.`,
    });
  }

  /* ── is there any way to hold this session at all? ───────────────────────
     THE MENTOR'S OWN ROOM, OR NO ROOM.

     This used to reach for a Google Meet space created under the platform's
     account and fall back to the mentor's link only when that failed. That
     inverts who runs the meeting. A Meet room belongs to whoever created it:
     the platform's account was the host, the mentor arrived as a guest in
     their own session, and — the part that actually broke — a founder who
     got there first sat in a lobby waiting to be admitted by a host who was
     an unattended service account. Nobody could let them in.

     So the room is the mentor's, in every path, without exception. They are
     already signed in to it, they can admit whoever knocks, and the person
     the founder is meeting is the person who owns the door. The scheduled
     booking path has always worked this way; this makes the instant path
     agree with it rather than having two answers to one question.

     No link, no instant session — said now, before any money moves, rather
     than charging and refunding a founder for a room that was never going to
     exist. The check is local: it reads a field off the mentor record. */
  if (!mentor.meetLink) {
    return json(res, 409, {
      error: 'no_video',
      detail: `${mentor.name.split(' ')[0]} has not set up their meeting room yet, so an instant session `
        + 'cannot start. Book a time instead — they will have added one by then.',
    });
  }

  /* ── and may they be rung at all ─────────────────────────────────────────
     A ring puts the founder's words on the mentor's screen. Presence alone
     used to decide it, and `availableUntil` is a field a mentor can write for
     themselves — so a mentor nobody had approved, or one who had never signed
     the confidentiality agreement, could be rung by setting it. The same
     blockers the instant board uses, checked where the ring is made — after
     the room link, which has its own sentence above. */
  const why = instantBlocker(mentor);
  if (why === 'pending' || why === 'nda' || isLocked('mentor', mentor.id)) {
    return json(res, 409, {
      error: 'not_available',
      reason: why || 'locked',
      detail: slot
        ? `${mentor.name.split(' ')[0]} has not finished setting up their account, so the call cannot ring yet. `
          + 'Message them — your booked session is unaffected.'
        : `${mentor.name.split(' ')[0]} cannot take instant meetings right now. Book a time instead.`,
    });
  }

  /* ── who pays for this one ──────────────────────────────────────────────
     Pay first, so acceptance is instant. Same ticket the booking flow uses,
     so one payment is one session however it was reached.

     UNLESS this is the booked slot itself. That session was paid for when it
     was booked, and the ticket was spent then too — the meter consumes it to
     let the booking through (see money/meter.js). So asking the ticket store
     again here finds nothing, and the founder would be shown a payment sheet
     for the hour they have already bought and are currently sitting in.

     Inside the slot the ring is therefore free and carries no ticket: there
     is nothing to charge and, just as importantly, nothing to refund if the
     mentor does not pick up — the booking's own outcome rules already decide
     what a session nobody attended is worth, and a second refund path
     pointed at the same money is how a founder gets paid back twice. */
  const q = await quoteFor(mentor, { sessionMins: body?.sessionMins });

  /* ── paid founders only (Sept 2026) ─────────────────────────────────────
     An instant meeting is something a founder has paid for. A mentor whose
     sessions are free cannot be rung at all — refused with a 409, never a
     402: the founder app opens its payment sheet on any 402, and a 402 with
     nothing to pay for is how a founder ended up on a sheet that answered
     "unknown mentor".

     For a paid mentor the founder pays for THIS session (the ticket below),
     unless they are inside a booked slot they already paid this mentor for. */
  if (!q.isPaid) {
    return json(res, 409, {
      error: 'paid_only',
      detail: `Instant meetings are only for paid sessions, and ${mentor.name.split(' ')[0]}'s sessions `
        + 'are free. Book a scheduled time instead.',
    });
  }

  let ticket = null;
  const slotPaid = slot ? await hasPaidSessionWith(s.sub, mentor.id).catch(() => false) : false;
  if (!slotPaid) {
    ticket = await claimPaidBooking(s.sub, mentor.id);
    if (!ticket) return json(res, 402, paymentRequired(q, mentor.id, { instant: true }));
  }

  const me = founderById(s.sub);
  const { request, replayed } = await instant.create({
    founderId: s.sub,
    founderName: me?.name ?? 'A founder',
    founderCompany: body?.founderCompany ?? '',
    mentorId: mentor.id,
    mentorName: mentor.name,
    goal: body?.goal ?? '',
    sessionMins: q.sessionMins,
    expertBookingId: ticket?.id ?? null,
    /* Zero inside a booked slot, and that is not cosmetic: this number is
       what the mentor's ring card shows as "already paid", and what a refund
       would be computed from. Neither is true of a session being re-entered. */
    priceInr: ticket ? Math.round(q.founderTotalPaise / 100) : 0,
  });

  /* ── exactly one Google Meet room, and here is why ────────────────────
     `replayed` is decided inside the store's critical section. Exactly one
     caller for a given live founder–mentor pair comes out of instant.create
     with replayed:false — a double-click, a page refresh, two tabs, or two
     requests landing in the same millisecond all produce one winner and the
     rest replay. So gating the Google call on it is not a best effort at
     de-duplication, it is the de-duplication.

     Everything below runs only for that winner, and outside the lock, so a
     slow Google response delays this founder and nobody else. */
  if (replayed) {
    /* A replayed caller may have arrived while the winner is still waiting on
       Google. Rather than handing back an empty url and making the console
       poll for it, wait briefly for the room the winner is already fetching —
       the second click of a double-click then gets the same answer as the
       first, which is what somebody double-clicking expects.

       Bounded, and it degrades to the honest thing: if Google is slow past the
       window, the caller gets videoState:'creating' and the founder's page
       shows "starting…" until the event arrives. */
    const settled = await instant.waitForMeet(request.id, 8000);
    return json(res, 200, {
      success: true,
      request: hideRoomUntilStarted(settled ?? request),
      replayed: true,
      meeting: publicRequest(settled ?? request),
    });
  }

  let ready = request;
  try {
    /* One source, and it is the mentor. No network call, nothing to fail,
       nothing to wait for — which is also why the founder is in the room the
       moment the mentor accepts rather than a Google round trip later. */
    const space = { meetUrl: mentor.meetLink, spaceId: '', provider: 'mentor-link' };
    ready = await instant.attachMeet(request.id, {
      url: space.meetUrl, spaceId: space.spaceId, provider: space.provider,
    }) ?? request;
    console.log(`[MEET] room (${mentor.name}'s own link) via ${space.provider} `
      + `for founder=${s.sub} mentor=${mentor.id} request=${request.id}`);
  } catch (err) {
    /* No room, no meeting, and the founder has already paid. Undo all of it
       in the order that leaves nothing dangling: mark the request failed so
       nobody's console waits for a room that is not coming, refund the
       ticket, then tell the founder something they can act on.

       The detail goes to the log, not to the response. A founder does not
       need to know our OAuth token expired, and telling them would be the
       start of a much worse habit. */
    console.log(`  !! [MEET] ${err.code ?? 'ERROR'} creating a room for request ${request.id}: `
      + `${err.detail || err.message}`);
    await instant.failMeet(request.id, err.code ?? 'ERROR');
    await refundInstant(request, 'the video room could not be created');
    publish('instant-update', { ...request, status: 'cancelled' },
      (c) => c.role === 'founder' && c.sub === s.sub);
    return json(res, 503, {
      error: 'meeting_unavailable',
      detail: err.code === 'NOT_CONNECTED' || err.code === 'NOT_CONFIGURED'
        ? 'Instant meetings are not switched on for this deploy yet. Book a time instead.'
        : 'We could not start the video room just now, so nothing was charged. Try again in a moment.',
    });
  }

  publish('instant-request', ready, (c) => c.role === 'mentor' && c.sub === mentor.id);
  await notify({
    role: 'mentor', sub: mentor.id, kind: 'instant-invite',
    title: `${ready.founderName} wants to meet now — answer within ${ringMins} min`,
    body: ready.goal
      ? ready.goal.slice(0, 160)
      : `${ready.sessionMins} minutes. Say when you can start, then start it.`,
    href: '/mentor',
    meta: { requestId: ready.id, expiresAt: ready.expiresAt, ringMins, direction: 'incoming' },
    dedupeKey: `instant:${ready.id}`,
  });
  return json(res, 201, { request: hideRoomUntilStarted(ready), replayed: false, meeting: publicRequest(ready) });
}

/**
 * Push a notification and put it on the live bus in one act.
 *
 * Two things that must not come apart. Storing without publishing means an
 * open console shows nothing until it is reloaded; publishing without storing
 * means anybody who was not connected never finds out. Every caller wants
 * both, so no caller gets to do one of them.
 *
 * Storage FIRST: a console that hears the event and immediately refetches must
 * not be able to arrive before the row it was told about exists.
 *
 * Never throws. A notification is a courtesy on top of something that already
 * happened, and a booking that succeeded must not be reported as failed
 * because the bell could not be rung.
 */
/* A comment as a reader sees it: the author's current face, and whether it
   is theirs (so the console can offer Delete on their own and nobody else's). */
function decorateComment(c, who) {
  let photo = '';
  if (c.authorRole === 'mentor') photo = mentors.find((m) => m.id === c.authorId)?.photo || '';
  return {
    id: c.id, ideaId: c.ideaId, authorRole: c.authorRole, authorName: c.authorName,
    photo, text: c.text, createdAt: c.createdAt,
    mine: Boolean(who && c.authorRole === who.role && c.authorId === who.id),
  };
}

async function notify(spec) {
  try {
    const row = await notifications.push(spec);
    publish('notification', row, (c) => c.role === spec.role && c.sub === spec.sub);
    return row;
  } catch (err) {
    console.log(`  !! could not deliver a ${spec?.kind} notification: ${err.message}`);
    return null;
  }
}

/* ── a password an administrator hands over ────────────────────────────────
   Base58 — no 0/O/I/l — so it can be read off a screen and typed back without
   a "was that a one or an ell" moment, which is exactly what happens to it.

   Generated rather than chosen, and returned exactly once. An administrator
   who gets to SET somebody's password is an administrator who can sign in as
   them, and "my admin made the account" is not a sentence anybody wants to be
   arguing about afterwards. This one is hashed on the way in like every other
   credential; the plaintext exists in one HTTP response and nowhere else.

   The same generator auth.js uses for a seeded admin password. Duplicated
   rather than exported, because this is eight lines and the alternative is
   the gate module growing a general-purpose utility surface. */
const HANDOVER_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function randomHandoverPassword(len = 14) {
  const bytes = randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) out += HANDOVER_ALPHABET[bytes[i] % HANDOVER_ALPHABET.length];
  return out;
}

/* ─────────────────────────────────────────────────────── a locked account ──
   What a login route says to somebody an administrator has switched off.

   HTTP 423 Locked, and the reason if one was recorded. Both halves matter.

   The status code, because 401 is "you got that wrong" and this is not that —
   the password was right. A person who is told "wrong email or password" when
   the password was correct will try it again, then try their other password,
   then start a reset, and end up filing a support ticket that says the
   product is broken. Three wasted attempts and a ticket, to avoid saying one
   true sentence.

   The reason, because "locked" with no explanation is the same dead end. If
   an administrator wrote one down, the person it is about is exactly who
   should read it.

   Returned as a value rather than written to the response, so it composes:
   every login route ends up with one line, and the line is the same. */
function lockedAnswer(kind, sub) {
  const state = lockStateOf(kind, sub);
  if (!state?.locked) return null;
  return {
    error: 'account locked',
    locked: true,
    detail: state.lockReason
      ? `This account has been locked by an administrator. Reason given: ${state.lockReason}`
      : 'This account has been locked by an administrator. Contact support to have it reviewed.',
    lockedAt: state.lockedAt,
  };
}

/** The other person's name, from the point of view of one side. */
const otherSideName = (r, myRole) =>
  (myRole === 'mentor' ? (r.founderName || 'The founder') : (r.mentorName || 'Your mentor'));

/** Where a notification about this request should take its reader. */
const joinPathFor = (r, role) =>
  `/meeting?id=${encodeURIComponent(r.meetingId)}&role=${role}&home=${role === 'mentor' ? '/mentor' : '/app'}`;

/* ─────────────────────────────────────────────── somebody walked in ──
   The notification for the moment a meeting actually starts.

   A meeting has a time on it, and until now that time was the only thing
   either side had to go on. Both people sat in different tabs waiting for a
   clock, and whoever opened the room first learned nothing about whether the
   other was thirty seconds away or not coming at all. The product knew — the
   presence field flips the instant a workspace opens — and told nobody who
   was not already staring at the page it was written on.

   ── why this needs a cool-down ─────────────────────────────────────────────

   Presence is a heartbeat and a `pagehide` beacon, which means a reload looks
   exactly like leaving and coming back: here:false, then here:true, a genuine
   transition both times. Ringing a tone at the other person every time their
   colleague's wifi hiccups is how a notification gets muted, and the muted
   notification is this one — the only other thing in the product that rings is
   an instant request.

   So an arrival is announced at most once per person per meeting per
   ANNOUNCE_COOLDOWN_MS. In memory deliberately: a restart re-announcing one
   arrival is a shrug, and writing a "last told" timestamp onto the meeting
   record would put a field on it that has nothing to do with the meeting.

   ── and why it stays quiet when both are present ───────────────────────────

   If the other side is already in the room, they are looking at the presence
   dot. Telling them what is on their screen is the definition of noise. */
const ANNOUNCE_COOLDOWN_MS = 5 * 60 * 1000;
const announced = new Map();          // `${meetingId}:${role}:${verb}` -> at

/* ── and why a departure waits ─────────────────────────────────────────────
   A reload IS a departure, as far as this server can tell. The room sends
   `here:false` from a `pagehide` beacon and `here:true` again a second later
   from the fresh page, and nothing in either message says which one it was.

   Announcing the first of those immediately produced a bug worth stating
   plainly, because it is worse than saying nothing: both notifications share
   a dedupe key — one row per meeting, which is right — so the departure
   REPLACED the arrival. A mentor refreshing their browser turned "Priya has
   joined" into "Priya left the meeting room" in the founder's panel, at the
   exact moment the founder should have been walking in.

   So a departure is scheduled rather than sent, and an arrival cancels the
   one outstanding for that person. If they are still gone when the timer
   fires, they really left and the notice is true. If they came back, nothing
   was ever said, which is also true.

   The timer re-reads presence when it fires instead of trusting what it
   captured — between scheduling and firing the record may have moved for
   reasons that have nothing to do with this person. And it is unref'd, so a
   pending "they left" can never be the reason a process will not exit. */
const DEPART_GRACE_MS = Math.max(
  1000,
  Number(process.env.VWP_DEPART_GRACE_MS || 45000),
);
const pendingDepartures = new Map();  // `${meetingId}:${role}` -> Timeout

function announceOnce(key) {
  const now = Date.now();
  const last = announced.get(key) ?? 0;
  if (now - last < ANNOUNCE_COOLDOWN_MS) return false;
  announced.set(key, now);
  /* Bounded without a sweeper. The map only grows on real transitions, and a
     product with more than this many live rooms has a different problem. */
  if (announced.size > 4000) {
    for (const [k, at] of announced) if (now - at > ANNOUNCE_COOLDOWN_MS) announced.delete(k);
  }
  return true;
}

/** The display name for one side of a meeting, with a fallback that reads. */
const sideName = (m, role) => (role === 'mentor'
  ? (m.mentorName || 'Your mentor')
  : (m.founderName || 'The founder'));

/** Who a notification about this meeting goes to, for one role. Null when
 *  there is nobody to address — a founder who joined on a forwarded link has
 *  no account, and a notification with no subject cannot be stored. */
const partyOf = (m, role) => {
  const sub = role === 'mentor' ? m.mentorId : m.founderId;
  return sub ? { role, sub } : null;
};

/**
 * Tell the other side that somebody arrived — or gave up waiting.
 *
 * Called from the one place presence can change, with the record from before
 * the write and the record after it, so the transition is read off the two
 * rather than guessed at from one.
 *
 * Awaited by its caller. The alternative is answering the PATCH first and
 * letting this finish on its own, which is faster by a few milliseconds and
 * introduces the exact race the notifications module was built to avoid: a
 * console that hears the event, refetches immediately, and arrives before the
 * row exists. The heartbeat that triggers this runs every fifteen seconds and
 * nobody is watching its latency.
 *
 * Never throws — `notify` already swallows, and a meeting must not fail to
 * record that somebody is in it because the bell could not be rung.
 */
async function announceArrival(before, after) {
  /* An ended meeting has nothing to join. Whoever is opening the record is
     reading the workspace, and the workspace is not an event. */
  if (MEETING_OVER.has(after.status) || after.endedAt) return;

  for (const role of ['mentor', 'founder']) {
    const other = role === 'mentor' ? 'founder' : 'mentor';
    const was = Boolean(before.presence?.[role]?.here);
    const is = Boolean(after.presence?.[role]?.here);
    if (was === is) continue;

    const to = partyOf(after, other);
    if (!to) continue;                       // nobody to tell

    /* The other side is in the room and can see this happen. */
    if (after.presence?.[other]?.here) continue;

    const who = sideName(after, role);
    const href = joinPathFor({ meetingId: after.id }, other);
    const pendKey = `${after.id}:${role}`;

    if (is) {
      /* They are back, or they are new. Either way any "they left" waiting to
         be said about this person is now false — cancel it before it fires. */
      const pending = pendingDepartures.get(pendKey);
      if (pending) { clearTimeout(pending); pendingDepartures.delete(pendKey); }

      if (!announceOnce(`${pendKey}:in`)) continue;
      await notify({
        ...to,
        kind: 'meeting-joined',
        title: `${who} has joined the meeting`,
        body: 'They are in the room now — join when you are ready.',
        href,
        meta: { meetingId: after.id, arrived: role, at: Date.now() },
        /* One row per meeting per person. A second arrival replaces the
           first rather than filling the panel with the same sentence. */
        dedupeKey: `meeting-presence:${after.id}`,
      });
      continue;
    }

    /* Gone — for now. Nothing is said until the grace window closes and they
       are still gone. See DEPART_GRACE_MS. */
    if (pendingDepartures.has(pendKey)) continue;
    const timer = setTimeout(async () => {
      pendingDepartures.delete(pendKey);
      try {
        /* Read the record again. Everything below has to be true NOW, not
           when this was scheduled: they may have come back through a path
           that did not cancel this, the meeting may have ended, and the
           person being told may have walked into the room themselves — in
           which case they can see the empty chair and do not need a bell. */
        const live = meetings.find((m) => m.id === after.id);
        if (!live) return;
        if (MEETING_OVER.has(live.status) || live.endedAt) return;
        if (live.presence?.[role]?.here) return;
        if (live.presence?.[other]?.here) return;
        const stillTo = partyOf(live, other);
        if (!stillTo) return;
        if (!announceOnce(`${pendKey}:out`)) return;
        await notify({
          ...stillTo,
          kind: 'meeting-left',
          title: `${sideName(live, role)} left the meeting room`,
          body: 'They may be back — the room and everything in it is still open.',
          href: joinPathFor({ meetingId: live.id }, other),
          meta: { meetingId: live.id, left: role, at: Date.now() },
          dedupeKey: `meeting-presence:${live.id}`,
        });
      } catch (err) {
        console.log(`  !! could not announce a departure: ${err.message}`);
      }
    }, DEPART_GRACE_MS);
    /* A pending courtesy must never hold the process open. */
    timer.unref?.();
    pendingDepartures.set(pendKey, timer);
  }
}

/**
 * Founders this mentor has an actual relationship with.
 *
 * Three sources, because a relationship shows up in whichever one happens
 * first: a booking that exists before anybody has typed a word, a conversation
 * that happens before anybody has booked, and a meeting that happened without
 * either — which is exactly what an instant meeting is.
 *
 * That third source is not a nicety. An instant session with a mentor who does
 * not charge writes NO booking (there is no ticket to claim when nothing is
 * paid) and NO thread (nobody had to message to set it up). So two people who
 * had spent half an hour on video together were, to this function, strangers:
 * the mentor pressing "invite them back" got `unknown founder`, and the one
 * direction that instant meetings exist to serve — a mentor with ten spare
 * minutes and somebody they said they would follow up with — was unreachable
 * for precisely the people they had most recently met.
 *
 * A meeting that was held is the strongest evidence of a relationship this
 * product has. It ranks accordingly.
 *
 * Merged on founderId, newest contact first, with a line saying WHY each
 * person is on the list — a picker that shows five names and no context makes
 * the mentor guess which Priya.
 *
 * Derived on read rather than maintained as its own list. A contact list that
 * is written to at booking time is a third record of the same fact and the one
 * that goes stale.
 */
async function contactsForMentor(mentorId) {
  const byFounder = new Map();

  const add = (founderId, patch) => {
    if (!founderId) return;
    /* A mentor who also has a founder account has a thread, a booking or a
       meeting with themselves from testing their own product, and every one
       of those sources would offer it here. Dropped at the door rather than
       in each of the three loops below. */
    if (sameHuman(mentorId, founderId)) return;
    const prior = byFounder.get(founderId) ?? { founderId, founderName: '', founderCompany: '', why: '', at: 0 };
    byFounder.set(founderId, {
      ...prior,
      ...patch,
      /* Never overwrite a real name with an empty one: the two sources do not
         always both carry it. */
      founderName: patch.founderName || prior.founderName,
      founderCompany: patch.founderCompany || prior.founderCompany,
      at: Math.max(prior.at, patch.at ?? 0),
      why: (patch.at ?? 0) >= prior.at ? patch.why : prior.why,
    });
  };

  /* `chat` is threads.js. mine() takes a session rather than an id, and a
     session is exactly {role, sub} as far as it is concerned — so this asks
     the question the module already answers instead of adding a lookup that
     would have to be kept in step with sideOf(). */
  for (const t of chat.mine({ role: 'mentor', sub: mentorId })) {
    add(t.founderId, {
      founderName: t.founderName, at: t.updatedAt ?? 0,
      why: 'Open conversation',
    });
  }

  try {
    for (const b of await expertsBookingsFor(mentorId)) {
      const owner = await bookingOwner(b.id).catch(() => null);
      if (!owner) continue;
      const when = Date.parse(b.confirmedAt || b.createdAt || '') || 0;
      add(owner, {
        founderName: b.founderName || '',
        at: when,
        why: b.status === 'done' ? 'Met before'
          : b.status === 'confirmed' ? 'Meeting booked'
          : b.status === 'pending' ? 'Meeting requested'
          : 'Previous booking',
      });
    }
  } catch { /* Experts is not running in this deploy — threads alone still work */ }

  /* ── people this mentor has actually sat in a room with ──────────────────
     Read from the meeting records, which is the one place an instant session
     leaves a mark. `founderId` is only set on meetings booked or rung by a
     signed-in founder — a guest who joined on a forwarded link has no account
     to address a ring to — so rows without one are skipped rather than
     guessed at.

     `at` is the last moment the meeting was real: when it ended, or when it
     started, or when it was written. Newest wins in the merge above, so a
     founder met an hour ago outranks one whose booking was made last month,
     which is the order a mentor scanning the picker actually wants. */
  for (const mt of meetings) {
    if (mt.mentorId !== mentorId || !mt.founderId) continue;
    const when = num(mt.endedAt) || num(mt.startedAt) || num(mt.createdAt) || 0;
    add(mt.founderId, {
      founderName: mt.founderName || '',
      founderCompany: mt.founderCompany || '',
      at: when,
      why: mt.status === 'live' ? 'In a meeting now' : 'Met before',
    });
  }

  /* A name is the whole point of a picker, so anybody the records could not
     name gets one from the credential store before being shown. */
  const out = [];
  for (const c of byFounder.values()) {
    const who = founderById(c.founderId);
    out.push({
      ...c,
      founderName: c.founderName || who?.name || 'A founder',
      founderCompany: c.founderCompany || who?.company || '',
      /* Can this person actually be rung? A mentor's invitation opens the
         FOUNDER's room, so a founder who has not finished their session setup
         has no door — and finding that out by pressing Ring and reading an
         error is finding it out too late. The picker greys them out instead
         and says why, which is the same courtesy the founder's side has had
         about mentors since presence existed. */
      canRing: Boolean(await founderMeetLink(c.founderId)),
    });
  }
  return out.sort((a, b) => b.at - a.at);
}

/**
 * A founder's own Google Meet room, or ''.
 *
 * The mirror of `meetLinkOf` on the mentor side. Reads the profile store
 * rather than the credential, because a room is something a person sets up
 * and not something an account has.
 */
async function founderMeetLink(founderId) {
  if (!founderId) return '';
  try {
    const profile = await founders.get(founderId);
    return founders.normaliseMeetLink(profile?.meetLink);
  } catch { return ''; }
}

/* ══════════════════════════════════════════════════════════════════════════
   Protecting a founder's idea — the parts only this file can do.

   gateway/security.js holds the NDA signatures, the audit log and the misuse
   reports, and decides. What is here is everything that has to READ or
   CHANGE the records this file owns: whether a mentor may act at all, what a
   meeting or a booking looks like to somebody who has not confirmed the NDA
   for it, and what suspending a mentor actually does.

   The shape of the rule, stated once:

     a mentor sees a founder's brief, idea, files, chat or email only when
       • an administrator has approved them and nobody has suspended them,
       • they have signed the current Mentor Confidentiality Agreement, and
       • they have confirmed it for THAT room, booking or idea.

   Everything else about the room — who, when, how long, the Meet link that
   is the mentor's own anyway — stays visible, so a mentor can decide whether
   to confirm without being shown the thing the confirmation protects.
   ══════════════════════════════════════════════════════════════════════════ */

/** Why this mentor may not touch founder content right now, or null. */
function mentorBlocked(mentorId) {
  const m = mentors.find((x) => x.id === mentorId);
  if (!m) return { status: 404, body: { error: 'unknown mentor' } };
  if (isLocked('mentor', mentorId)) {
    return { status: 423, body: lockedAnswer('mentor', mentorId) ?? { error: 'account locked' } };
  }
  if (m.status === 'suspended') {
    return {
      status: 403,
      body: { error: 'suspended', detail: 'Your mentor account is suspended. Contact support to have it reviewed.' },
    };
  }
  if (m.status !== 'active') {
    return {
      status: 403,
      body: {
        error: 'not_verified',
        detail: 'Your profile is still being verified. Founders’ ideas and briefs open once an administrator has approved you.',
      },
    };
  }
  return null;
}

/** 428, in the same shape the terms gate uses, naming what to sign.
 *  Returns true — it has answered — so callers can write `if (…) return;`. */
function ndaRequired(res, scope = 'platform') {
  json(res, 428, {
    error: 'nda_required',
    scope,
    version: security.NDA_VERSION,
    detail: scope === 'platform'
      ? 'Sign the Mentor Confidentiality Agreement in your console before opening founder content.'
      : 'Confirm the confidentiality agreement for this founder before opening their brief.',
  });
  return true;
}

/** False when this mentor holds the platform signature and, if named, the
 *  scope. Otherwise it answers 428 itself and returns true. */
async function ndaGate(res, mentorId, scope = null) {
  if (!await security.hasPlatformNda(mentorId)) return ndaRequired(res, 'platform');
  if (scope && !await security.hasScopeNda(mentorId, scope)) return ndaRequired(res, scope);
  return false;
}

const EMPTY_STARTUP = { name: '', oneLiner: '', stage: '', traction: '', asks: '', links: [] };
const EMPTY_FOLLOWUP = { requestedBy: '', note: '', when: '', status: '' };

/* A meeting with everything the founder brought taken out of it. */
const withoutFounderContent = (m, why) => ({
  ...m,
  goal: '',
  founderEmail: '',
  startup: { ...EMPTY_STARTUP },
  files: [],
  chat: [],
  notes: '',
  recommendations: [],
  followUp: { ...EMPTY_FOLLOWUP },
  redacted: why,
});

/**
 * A meeting as THIS caller may see it.
 *
 * `publicMeeting` decides about the video link; this decides about the
 * founder's content, and adds an `nda` block both sides can render from:
 * the mentor sees whether they still have to confirm, the founder sees
 * whether and when the mentor did.
 */
async function meetingFor(m, session) {
  const base = publicMeeting(m);
  if (!base) return base;
  const scope = security.roomScope(m.id);

  if (session?.role === 'admin') return { ...base, nda: { required: true, scope, viewer: 'admin' } };

  if (session?.role === 'mentor' && m.mentorId && m.mentorId === session.sub) {
    const scopes = await security.signedScopes(session.sub);
    const sig = scopes.get(scope);
    const nda = {
      required: true,
      scope,
      version: security.NDA_VERSION,
      platformSigned: await security.hasPlatformNda(session.sub),
      signed: Boolean(sig),
      signedAt: sig?.at ?? null,
    };
    return sig ? { ...base, nda } : { ...withoutFounderContent(base, 'nda'), nda };
  }

  if (session?.role === 'founder' && (!m.founderId || m.founderId === session.sub)) {
    const sig = m.mentorId
      ? (await security.signaturesFor(scope)).find((x) => x.mentorId === m.mentorId)
      : null;
    return {
      ...base,
      nda: { required: Boolean(m.mentorId), scope, signed: Boolean(sig), signedAt: sig?.at ?? null },
    };
  }

  /* Nobody signed in, on a room that belongs to a founder account. The link
     still opens the room — that is how it has always worked — but the
     founder's material is not handed to whoever holds a forwarded URL. The
     room page asks them to sign in. Rooms with no founder account behind
     them (a guest a mentor invited by link) are unchanged. */
  if (m.founderId && !isRoomParty(session)) {
    return { ...withoutFounderContent(base, 'sign_in'), nda: { required: true, scope, signInRequired: true } };
  }
  return { ...base, nda: { required: false, scope } };
}

/* The three roles that can be on a room. Anybody else — nobody signed in, or
   an investor session that happens to be in this browser — is a link holder,
   and a link holder does not get a founder's material from an owned room. */
const isRoomParty = (session) => ['admin', 'mentor', 'founder'].includes(session?.role);

/** Whether this caller may WRITE to a room's shared content. True means it
 *  has already answered with the refusal. */
async function roomWriteBlocked(res, m, session) {
  if (session?.role === 'mentor' && m.mentorId === session.sub) {
    return ndaGate(res, session.sub, security.roomScope(m.id));
  }
  if (m.founderId && !isRoomParty(session)) {
    json(res, 401, {
      error: 'sign_in_required',
      detail: 'Sign in to add to this meeting — it belongs to a founder account.',
    });
    return true;
  }
  return false;
}

/** A booking as its mentor may see it, given the scopes they hold. */
function bookingForMentor(b, scopes) {
  const sig = scopes.get(security.roomScope(b.roomId));
  const agreed = ['confirmed', 'done'].includes(b.status);
  return {
    ...b,
    goal: sig ? b.goal : '',
    briefLocked: !sig,
    /* The founder's address is for arranging a meeting that exists. Before one
       is confirmed there is nothing to arrange, and the mentor terms already
       say contact happens on the platform. */
    founderEmail: sig && agreed ? (b.founderEmail ?? '') : '',
    nda: { scope: security.roomScope(b.roomId), signed: Boolean(sig), signedAt: sig?.at ?? null },
  };
}

/** What an NDA scope refers to, checked against this mentor. */
async function resolveNdaScope(scope, session) {
  const at = scope.indexOf(':');
  const kind = scope.slice(0, at);
  const id = scope.slice(at + 1);
  if (kind === 'room') {
    const m = meetings.find((x) => x.id === id);
    if (m) {
      if (m.mentorId !== session.sub) {
        return { ok: false, status: 403, error: 'not_your_meeting', detail: 'This meeting belongs to a different mentor.' };
      }
      return { ok: true, founderId: m.founderId, label: m.topic || 'Meeting' };
    }
    const b = (await expertsBookingsFor(session.sub)).find((x) => x.roomId === id);
    if (b) return { ok: true, founderId: b.founderId, label: b.topic || 'Booking request', bookingId: b.id };
    return { ok: false, status: 404, error: 'not_found', detail: 'No meeting or booking of yours has that id.' };
  }
  if (kind === 'idea') {
    const row = await ideas.get(id);
    if (!row || row.open !== true) return { ok: false, status: 404, error: 'not_found', detail: 'That idea is not open to mentors.' };
    return { ok: true, founderId: row.founderId, label: ideas.titleOf(row.text) };
  }
  return { ok: false, status: 400, error: 'bad_scope' };
}

/** Who a report is about, resolved from the registries — never from the body. */
function resolveReportSubject(against, session) {
  const id = String(against?.id ?? '');
  const role = String(against?.role ?? '');
  if (!id) return null;
  if (role === 'mentor' && session.role === 'founder') {
    const m = mentors.find((x) => x.id === id);
    return m ? { role: 'mentor', id: m.id, name: m.name } : null;
  }
  if (role === 'founder' && session.role === 'mentor') {
    const f = founderById(id);
    return f ? { role: 'founder', id, name: f.name || 'A founder' } : null;
  }
  return null;
}

/**
 * Suspend a mentor.
 *
 * Four things, in the order a founder would want them:
 *   1. hidden — status `suspended`, which the Experts registry does not list,
 *      and off the instant board;
 *   2. signed out and kept out — the credential is locked;
 *   3. nobody left waiting — pending rings are declined and refunded, and
 *      every upcoming booking is declined or cancelled and refunded IN FULL,
 *      because a founder did nothing to deserve a cancellation fee;
 *   4. everybody told — each affected founder gets a notification.
 *
 * A booking the engine refuses to move is reported back rather than
 * retried: the administrator sees it in the answer and can act by hand.
 */
async function suspendMentor(mentorId, { by = '', reason = '', reportId = '', cancelUpcoming = true } = {}) {
  const i = mentors.findIndex((m) => m.id === mentorId);
  if (i < 0) return { ok: false, status: 404, error: 'unknown mentor' };
  const before = mentors[i];
  if (before.status === 'suspended') {
    return { ok: false, status: 409, error: 'already_suspended', detail: `${before.name} is already suspended.` };
  }
  const wasAvailable = (before.availableUntil ?? 0) > Date.now();
  mentors[i] = shapeMentor({
    status: 'suspended',
    availableUntil: 0,
    suspension: { at: Date.now(), by, reason, prevStatus: before.status, reportId },
  }, before);
  mentors[i].decidedAt = Date.now();
  saveMentors();
  const name = mentors[i].name;
  if (wasAvailable) {
    publish('availability', {
      mentorId, name, available: false, until: 0, sessionMins: mentors[i].sessionMins,
    }, (c) => c.role === 'founder');
  }

  const lock = credBySub('mentor', mentorId)
    ? setLock('mentor', mentorId, { locked: true, by, reason: `Suspended: ${reason}` })
    : null;

  /* Rings in either direction. */
  let ringsStopped = 0;
  try {
    for (const r of await instant.incomingFor('mentor', mentorId)) {
      try {
        /* Waiting for a confirm, or confirmed and not started — both close. */
        const closed = await instant.close(r.id, 'suspended');
        if (!closed) continue;
        await refundInstant(closed, 'the mentor was suspended');
        publish('instant-update', hideRoomUntilStarted(closed),
          (c) => c.role === 'founder' && c.sub === closed.founderId);
        ringsStopped += 1;
      } catch { /* answered or expired in the meantime */ }
    }
    for (const r of await instant.outgoingFor('mentor', mentorId)) {
      if (r.status !== 'pending') continue;
      const gone = await instant.cancel(r.id, mentorId).catch(() => null);
      if (gone) {
        publish('instant-cancelled', gone, (c) => c.role === 'founder' && c.sub === gone.founderId);
        ringsStopped += 1;
      }
    }
  } catch (err) {
    log.warn(`  [SECURITY] could not stop rings for ${mentorId} — ${err.message}`);
  }

  const cancelled = [];
  const failures = [];
  let refunded = 0;
  if (cancelUpcoming) {
    const port = PROXY.find((x) => x.prefix === '/f/experts')?.port;
    let rows = [];
    try { rows = await expertsBookingsFor(mentorId); } catch { rows = []; }
    for (const b of rows) {
      if (b.ended || !['pending', 'rescheduled', 'confirmed'].includes(b.status)) continue;
      const action = b.status === 'confirmed' ? 'cancel' : 'decline';
      try {
        const r = await fetch(`http://127.0.0.1:${port}/api/bookings/${encodeURIComponent(b.id)}/${action}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ by: 'mentor', reason: 'The mentor’s account was suspended by ValWithProof.' }),
          signal: AbortSignal.timeout(6000),
        });
        if (!r.ok) { failures.push({ bookingId: b.id, status: r.status }); continue; }
      } catch (err) {
        failures.push({ bookingId: b.id, error: err.message });
        continue;
      }
      const paidWith = await bookingPayment(b.id).catch(() => null);
      let refundError = null;
      if (paidWith) {
        try {
          const out = await cancelAndRefund(paidWith, {
            by: 'mentor', reason: 'the mentor was suspended', fullRefund: true,
          });
          refundError = out?.refundError ?? null;
          if (!refundError) refunded += 1;
        } catch (err) {
          refundError = err.message;
        }
      }
      cancelled.push({ bookingId: b.id, founderId: b.founderId, action, paid: Boolean(paidWith), refundError });
      if (b.founderId) {
        publish('booking-update', {
          bookingId: b.id, action, status: action === 'cancel' ? 'cancelled' : 'declined',
          mentorId, mentorName: name, at: Date.now(),
        }, (c) => c.role === 'founder' && c.sub === b.founderId);
        await notify({
          role: 'founder',
          sub: b.founderId,
          kind: 'booking-cancelled',
          title: `Your session with ${name} was cancelled`,
          body: `ValWithProof has suspended this mentor. ${!paidWith
            ? 'Nothing was charged.'
            : refundError
              ? 'Your full refund is being released — we will confirm it shortly.'
              : 'You have been refunded in full.'}`,
          href: '/f/experts/#/meetings',
          dedupeKey: `booking:${b.id}:suspended`,
        });
      }
    }
  }

  /* Rooms that have not happened yet are called off; rooms in progress are
     ended. Finished rooms keep their notes and files for the founder. After
     the bookings, deliberately: a closed room makes its booking read as
     "over", and an over booking is not one the loop above would cancel. */
  let roomsClosed = 0;
  for (let k = 0; k < meetings.length; k += 1) {
    const mt = meetings[k];
    if (mt.mentorId !== mentorId || !['scheduled', 'live'].includes(mt.status)) continue;
    meetings[k] = shapeMeeting(mt.status === 'live'
      ? { status: 'done', endedAt: Date.now() }
      : { status: 'cancelled', endedAt: Date.now() }, mt);
    roomsClosed += 1;
    publish('meeting-ended', { meetingId: mt.id, at: Date.now() },
      (c) => c.sub === mt.mentorId || c.sub === mt.founderId);
  }
  if (roomsClosed) saveMeetings();

  await notify({
    role: 'mentor', sub: mentorId, kind: 'account-locked',
    title: 'Your mentor account was suspended',
    body: reason || 'An administrator suspended this account. Contact support to have it reviewed.',
    href: '/mentor',
    dedupeKey: `account-suspended:${mentorId}`,
  });

  log.info(`  [SECURITY] suspended mentor ${mentorId} by ${by} — ${cancelled.length} booking(s) called off, `
    + `${refunded} refunded, ${ringsStopped} ring(s) stopped, ${roomsClosed} room(s) closed`);
  return {
    ok: true, id: mentorId, name, status: 'suspended',
    cancelled, refunded, failures, ringsStopped, roomsClosed,
    sessionsDropped: lock?.sessionsDropped ?? 0,
  };
}

/** Undo a suspension: the status they had before, and their sign-in back. */
async function reinstateMentor(mentorId, { by = '', note = '' } = {}) {
  const i = mentors.findIndex((m) => m.id === mentorId);
  if (i < 0) return { ok: false, status: 404, error: 'unknown mentor' };
  const before = mentors[i];
  if (before.status !== 'suspended') {
    return { ok: false, status: 409, error: 'not_suspended', detail: `${before.name} is not suspended.` };
  }
  const status = before.suspension?.prevStatus || 'active';
  mentors[i] = shapeMentor({ status, suspension: null }, before);
  mentors[i].decidedAt = Date.now();
  saveMentors();
  if (credBySub('mentor', mentorId)) setLock('mentor', mentorId, { locked: false, by, reason: note });
  await notify({
    role: 'mentor', sub: mentorId, kind: 'account-unlocked',
    title: 'Your mentor account was reinstated',
    body: note || 'An administrator has restored your account. You can sign in again.',
    href: '/mentor',
    dedupeKey: `account-suspended:${mentorId}`,
  });
  return { ok: true, id: mentorId, name: before.name, status };
}

/** The context handed to security.handleSecurity. */
const securityCtx = (req) => ({
  json,
  readBody,
  clientIp,
  session: sessionFromReq(req),
  nameOf: (s) => whoIs(s).name,
  mentorById: (id) => mentors.find((m) => m.id === id) ?? null,
  mentors: () => mentors,
  lockStateOf,
  mentorBlocked,
  resolveScope: resolveNdaScope,
  resolveSubject: resolveReportSubject,
  suspendMentor,
  reinstateMentor,
  onReport: async (report) => {
    publish('security-report', { id: report.id, category: report.category, against: report.against.name },
      (c) => c.role === 'admin');
  },
  onReportStatus: async (r) => {
    const said = {
      investigating: 'We are looking into your report.',
      actioned: 'We reviewed your report and took action.',
      dismissed: 'We reviewed your report and did not find a breach of our rules.',
      open: 'Your report is open again.',
    }[r.status];
    if (!said || !['founder', 'mentor'].includes(r.reporter.role)) return;
    await notify({
      role: r.reporter.role, sub: r.reporter.sub, kind: 'report-update',
      title: `Your report about ${r.against.name || 'a user'}`,
      body: r.resolution ? `${said} ${r.resolution}` : said,
      href: r.reporter.role === 'mentor' ? '/mentor' : '/app',
      dedupeKey: `report:${r.id}:${r.status}`,
    });
  },
});

async function handleRequest(req, res) {
  const url = new URL(req.url, `http://${req.headers.host ?? 'localhost'}`);
  const path = url.pathname.replace(/\/{2,}/g, '/').replace(/(.)\/$/, '$1');

  res.setHeader('x-content-type-options', 'nosniff');
  /* Two more headers every response carries. Framing is same-origin only —
     the shell frames the engines on this origin and nothing else has a reason
     to frame a page holding a founder's brief. And a meeting URL is the
     capability to a room, so it must not leak to another site in a Referer. */
  res.setHeader('x-frame-options', 'SAMEORIGIN');
  res.setHeader('referrer-policy', 'strict-origin-when-cross-origin');

  /* ------------------------------------------------------------- proxy -- */
  /* First, because a feature's own paths must not be shadowed by anything
     this file serves. */
  const rule = proxyFor(path);
  /* Who may reach the Experts engine at all. See expertsProxyDecision() in
     security.js — the engine has no authentication of its own. */
  if (rule && path.startsWith('/f/experts/api/')) {
    const denied = security.expertsProxyDecision(req.method, path, sessionFromReq(req));
    if (denied) return json(res, denied.status, denied.body);
  }
  /* Files, not a process. Before the proxy, because a `dir` rule has no port
     to dial and falling through would try to. */
  if (rule?.dir) { await serveBuiltFeature(rule, url, res); return; }
  if (rule) {
    /* ── the meter ────────────────────────────────────────────────────────
       ONE paid action in the whole product: booking a mentor who charges.
       It is recognised here, on the way past, which is the only place in the
       product that sees every feature request.

       Reports used to be metered here too, in Product Credits. It is free
       now — not zero-priced, but unpriced. There is no branch left above
       this one that could charge for a download.

       This is why nothing under features/ had to change to add a paywall.
       A feature is not asked to enforce a rule it was never built to know
       about — it simply never receives the request. */
    /* ── decisions that are not the founder's to make ────────────────────
       The Experts feature is a loopback service with no authentication of
       its own — it trusts the gateway, which is the only thing that can
       reach it. Except that this proxy IS reachable from a browser, so
       `POST /f/experts/api/bookings/:id/confirm` was a founder confirming
       their own booking: opening the Meet room and marking a session agreed
       without the mentor ever having seen it.

       The founder UI had a button that did exactly this (labelled "Simulate
       confirmation") and it has been removed — but removing a button is not
       a fix, because the request does not need the button. This is the fix.

       Accepting, completing and declining a booking belong to the mentor and
       have one door each, behind a mentor session, at
       /api/mentor/bookings/:id/*. A founder accepting a time the MENTOR
       proposed is a real founder action and also has its own door, below —
       it is not this one. */
    /* `decline` is on this list for the same reason the rest are, and it is
       the one with money behind it: reached directly, it would move a booking
       to `declined` without the refund that the gateway route pairs with it —
       a founder cancelling their own payment out of existence, or a founder
       refusing somebody else's booking. It has two proper doors, one per side
       (/api/mentor/bookings/:id/decline and
       /api/founder/bookings/:id/reject-proposal), and both of them refund. */
    const DECISION = /^\/f\/experts\/api\/bookings\/[^/]+\/(confirm|complete|cancel|reschedule|decline)$/;
    if (req.method === 'POST' && DECISION.test(path)) {
      const s = sessionFromReq(req);
      if (s?.role !== 'admin') {
        log.debug(`  [EXPERTS] refused a direct ${path} from ${s?.role ?? 'anonymous'}`);
        return json(res, 403, {
          error: 'not_your_decision',
          detail: 'Accepting, completing or declining a booking is the mentor’s to do, '
            + 'from their console. If your mentor proposed a different time, accept it from your meetings page.',
        });
      }
    }

    if (isExpertBooking(req.method, path)) {
      const s = sessionFromReq(req);
      return gateExpertBooking({
        req, res,
        session: s,
        mentorFor: (id) => mentors.find((m) => m.id === id) ?? null,
        forward: (body, opts) => proxyRequest(rule, req, res, url, {
          ...opts,
          body,
          /* The Experts feature does not record who booked. The gateway is
             already standing here gating the payment, so it writes down the
             one fact the feature never did. */
          transform: async (buf, status) => {
            /* The feature said no — the slot went while the page was open, or
               it did not like the body. A ticket was spent to get here, so it
               goes back: a founder who paid and was then refused must not
               also have lost the session they bought. `onRefused` is the
               meter's, and only the meter knows which ticket. */
            if (status >= 400) { await opts?.onRefused?.(status); return null; }
            if (s?.role !== 'founder') return null;
            try {
              const created = JSON.parse(buf.toString('utf8'));
              /* The ticket the meter spent to get this request through, so
                 the ownership ledger can hold the link between the booking
                 the founder sees and the payment that bought it. Without it
                 a decline has nothing to refund. */
              const paidTicket = opts?.headers?.['x-vwp-expert-booking'] ?? null;
              if (created?.id) await claimBooking(created.id, s.sub, paidTicket);
              /* The booking reserves its own hours now, the way every other
                 booking in the feature does. The checkout hold has done its
                 job and holding it any longer would take the mentor's other
                 offered times off the market for nothing. */
              if (created?.mentorId) {
                await slotHolds.release({ mentorId: String(created.mentorId), founderId: s.sub })
                  .catch(() => { /* it expires on its own; never fail a booking over it */ });
              }
              /* Open the conversation on the booking, not on the first
                 message. A mentor who has just been asked for an hour has
                 something to reply to, and making them wait for the founder
                 to also find the inbox is how a request sits unanswered.
                 Idempotent on the pair, so a second booking with the same
                 mentor continues the same thread. */
              const mentorId = String(created?.mentorId ?? '');
              const mentor = mentors.find((m) => m.id === mentorId);
              const me = founderById(s.sub);
              if (mentor && me) {
                chat.system(s.sub, mentorId,
                  `Meeting requested${created?.topic ? ` · ${created.topic}` : ''}`,
                  { founderName: me.name || 'Founder', mentorName: mentor.name || 'Mentor' });
                publish('thread-open', { mentorId, founderId: s.sub },
                  (c) => c.sub === s.sub || c.sub === mentorId);
              }
            } catch { /* not JSON, or no id — nothing to claim */ }
            return null;   // the body itself is unchanged
          },
        }),
      });
    }

    /* ── whose bookings are these? ────────────────────────────────────────
       The Experts app answers with every booking in its single shared file.
       That was correct when a founder was a role and there was one of them;
       it is a privacy bug now that founders are accounts. Filtered here on
       the way back, so the feature keeps its shared store and nobody is
       handed somebody else's rows out of it. */
    /* ── hours somebody else is part-way through paying for ──────────────
       The feature computes `taken` from its own bookings, which is every
       hour that is spoken for EXCEPT the ones sitting in another founder's
       checkout — it has no booking for those yet and cannot know about them.
       The gateway does, because it placed the holds. Merged on the way back,
       so the slot picker greys them out and the founder never picks an hour
       that will be refused after they have paid for it.

       Their own holds are not merged in: a founder must not be shown their
       own pending choice as unavailable, which would make a reload look like
       somebody had stolen their slot. */
    if (req.method === 'GET' && /^\/f\/experts\/api\/mentors\/[^/]+$/.test(path)) {
      const s = sessionFromReq(req);
      const mentorId = decodeURIComponent(path.slice('/f/experts/api/mentors/'.length));
      return proxyRequest(rule, req, res, url, {
        transform: async (buf, status) => {
          if (status >= 400) return null;
          try {
            const held = await slotHolds.takenBy(mentorId, s?.role === 'founder' ? s.sub : null);
            if (!held.length) return null;
            const data = JSON.parse(buf.toString('utf8'));
            if (!data || typeof data !== 'object') return null;
            data.taken = [...new Set([...(data.taken ?? []), ...held])];
            return Buffer.from(JSON.stringify(data));
          } catch {
            /* A hold store that could not be read must not take a mentor
               profile down. The worst case is the old behaviour: a founder
               can pick an hour somebody else is paying for, and finds out at
               the checkout instead of before it. */
            return null;
          }
        },
      });
    }

    /* ── investor pitches have an owner now ─────────────────────────────
       The engine keeps them in one shared list; see claimPitch() in
       security.js. Written on the way in, filtered on the way out. */
    if (path === '/f/experts/api/pitches') {
      const s = sessionFromReq(req);
      if (s?.role === 'founder' && req.method === 'GET') {
        return proxyRequest(rule, req, res, url, {
          transform: async (buf, status) => {
            if (status >= 400) return null;
            try {
              return Buffer.from(JSON.stringify(
                await security.filterPitches(JSON.parse(buf.toString('utf8')), s.sub)));
            } catch { return Buffer.from('[]'); }
          },
        });
      }
      if (s?.role === 'founder' && req.method === 'POST') {
        return proxyRequest(rule, req, res, url, {
          transform: async (buf, status) => {
            if (status >= 400) return null;
            try {
              const made = JSON.parse(buf.toString('utf8'));
              await security.claimPitch(made?.id ?? made?.pitch?.id, s.sub);
            } catch { /* not JSON — nothing to claim */ }
            return null;
          },
        });
      }
    }

    /* ── a rating belongs to the founder who had the session ─────────── */
    const RATE = /^\/f\/experts\/api\/bookings\/([^/]+)\/rate$/;
    if (req.method === 'POST' && RATE.test(path)) {
      const s = sessionFromReq(req);
      if (s?.role !== 'admin') {
        const bookingId = decodeURIComponent(path.match(RATE)[1]);
        const owner = await bookingOwner(bookingId).catch(() => null);
        if (!s || owner !== s.sub) return json(res, 404, { error: 'Booking not found' });
      }
    }

    if (req.method === 'GET' && EXPERTS_SCOPED.has(path)) {
      const s = sessionFromReq(req);
      /* A mentor reading the engine directly gets their own bookings, with
         the same NDA redaction the console route applies — never the shared
         file. */
      if (s?.role === 'mentor') {
        return proxyRequest(rule, req, res, url, {
          transform: async (buf, status) => {
            if (status >= 400) return null;
            try {
              const scopes = await security.signedScopes(s.sub);
              const scrub = (rows) => rows
                .filter((b) => b?.mentorId === s.sub)
                .map((b) => {
                  const sig = scopes.get(security.roomScope(roomIdForBooking(b)));
                  return sig ? b : { ...b, goal: '', briefLocked: true };
                });
              const data = JSON.parse(buf.toString('utf8'));
              if (Array.isArray(data)) return Buffer.from(JSON.stringify(scrub(data)));
              return Buffer.from(JSON.stringify({
                ...data, account: null, threads: [], pitches: [],
                bookings: scrub(Array.isArray(data?.bookings) ? data.bookings : []),
              }));
            } catch { return Buffer.from('[]'); }
          },
        });
      }
      if (s?.role === 'founder') {
        return proxyRequest(rule, req, res, url, {
          transform: async (buf, status) => {
            if (status >= 400) return null;
            try {
              const data = JSON.parse(buf.toString('utf8'));
              if (Array.isArray(data)) {
                return Buffer.from(JSON.stringify(
                  (await filterBookings(data, s.sub)).map(scrubEndedBooking)));
              }
              if (data && Array.isArray(data.bookings)) {
                data.bookings = (await filterBookings(data.bookings, s.sub)).map(scrubEndedBooking);
                /* The shared account block is one founder's contact details.
                   Replace it with whoever is actually signed in. */
                const me = founderById(s.sub);
                if (me && data.account) {
                  data.account = { ...data.account, name: me.name || data.account.name, email: me.email || data.account.email };
                }
                /* The engine's own thread list is every founder's booking
                   brief, keyed on mentor alone — the app reads the gateway's
                   inbox instead (see store.js) and never needed these. And
                   pitches are filtered to their owner. */
                data.threads = [];
                data.pitches = await security.filterPitches(data.pitches ?? [], s.sub);
                return Buffer.from(JSON.stringify(data));
              }
            } catch { /* leave it alone */ }
            return null;
          },
        });
      }
    }

    return proxyRequest(rule, req, res, url);
  }

  /* ------------------------------------------------------------ liveness */
  /* For the platform's health check, not for a human. `/api/health` is the
     rich one and stays exactly as it was — but it asks all six services about
     themselves and fetches the Reports engine with a 3 s timeout, which is a
     lot to run every few seconds, and it goes "partial" whenever a feature is
     legitimately not deployed. A probe should answer one question: is this
     process serving HTTP. This one does, immediately, and nothing it reads can
     fail. */
  if (path === '/healthz') {
    return json(res, 200, { ok: true, uptimeMs: Math.round(process.uptime() * 1000) });
  }

  /* ---------------------------------------------------------- control API */
  if (path === '/api/modules') {
    return json(res, 200, {
      modules: MODULES.map(({ services, ...rest }) => rest),
    });
  }
  /* Public, non-secret configuration the browser needs before it paints.

     `jitsiDomain` used to be the interesting thing here: which conference
     server the meeting room should embed. Video is Google Meet now, the link
     belongs to the mentor and arrives on the meeting record, so there is no
     video setting left for a page to ask about. */
  if (path === '/api/config') {
    /* The fee model, published. It is not a secret — a founder is shown the
       whole split at checkout — and without it every page that describes the
       deal before there is a mentor to quote has to GUESS which model is in
       force. The mentor application wizard guessed, and promised applicants
       "you keep every rupee you charge" under a deployment where the fee
       comes out of their price. */
    const money = await pricing();
    return json(res, 200, {
      publicUrl: PUBLIC_URL,
      taxonomy: await sharedTaxonomy(),
      expert: {
        platformFeePct: money.expertPlatformFeePct,
        feeModel: money.expertFeeModel,
        payoutHoldHours: money.payoutHoldHours,
      },
    });
  }

  /* ══════════════════════════════════════════════════════════════════════
     Connecting the Google account that instant meetings are created under.

     An administrator does this once. The client secret never leaves this
     process, the refresh token never leaves DATA_DIR, and no route here can
     read either back out — `status()` is deliberately incapable of returning
     them, so there is no accident available.
     ══════════════════════════════════════════════════════════════════════ */
  if (path === '/api/google/status' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (!s) return json(res, 401, { error: 'sign in' });
    const full = await googleOauth.status();
    /* A mentor and a founder are allowed to know THAT instant meetings work on
       this deploy, because their buttons depend on it, and nothing more. */
    if (s.role !== 'admin') return json(res, 200, { ready: full.configured && full.connected });
    return json(res, 200, full);
  }

  if (path === '/api/google/connect' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (s?.role !== 'admin') return json(res, s ? 403 : 401, { error: 'administrators only' });
    try {
      const { url: consent } = googleOauth.authUrl(s.sub);
      res.writeHead(302, { location: consent });
      return res.end();
    } catch (err) {
      return json(res, 500, googleFault(err));
    }
  }

  if (path === '/api/google/callback' && req.method === 'GET') {
    /* Google sends the administrator's BROWSER here, so this answers with a
       page rather than JSON. The `state` nonce minted by /connect is what ties
       the callback back to an administrator who actually started it — without
       it, anyone who could make an admin browser land here with a code of
       their choosing could attach THEIR Google account to this deploy. */
    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state') ?? '';
    const denied = url.searchParams.get('error');
    if (denied) return sendHtml(res, 400, connectResultPage(false, `Google returned "${denied}".`));
    if (!code) return sendHtml(res, 400, connectResultPage(false, 'Google sent no authorization code.'));
    try {
      const { account } = await googleOauth.exchange(code, state);
      console.log(`[MEET] Google account connected: ${account || '(email unknown)'}`);
      return sendHtml(res, 200, connectResultPage(true, account));
    } catch (err) {
      console.log(`  !! [MEET] connect failed: ${err.code ?? 'ERROR'} ${err.detail || err.message}`);
      return sendHtml(res, 400, connectResultPage(false, err.message));
    }
  }

  if (path === '/api/google/disconnect' && req.method === 'POST') {
    const s = sessionFromReq(req);
    if (s?.role !== 'admin') return json(res, s ? 403 : 401, { error: 'administrators only' });
    await googleOauth.disconnect();
    console.log('[MEET] Google account disconnected');
    return json(res, 200, { ok: true });
  }

  /* Prove the chain works, on demand, without a founder involved. Creates one
     throwaway room and reports which API answered — the only way to actually
     settle whether spaces.create works on the account you connected, since
     Google's documentation does not say which account types may call it. */
  if (path === '/api/google/preflight' && req.method === 'POST') {
    const s = sessionFromReq(req);
    if (s?.role !== 'admin') return json(res, s ? 403 : 401, { error: 'administrators only' });
    try {
      return json(res, 200, await googlePreflight());
    } catch (err) {
      return json(res, 502, googleFault(err));
    }
  }
  /* ══════════════════════════════════════════════════════════ the idea ══
     "Write it once, run all four" — and for the life of this product that
     once was a single string on this process, shared by everybody signed in
     to the deployment. Two founders working at the same time overwrote each
     other; a restart lost the lot; and a founder who validated a second idea
     lost the first, because there was only ever one of it.

     An idea belongs to a founder now and is kept. See gateway/ideas.js for
     the record, the per-idea consent that decides whether a mentor may read
     it, and why views are counted as people rather than page loads.

     `idea` — the old process-wide variable — is gone. It was written on every
     save and read back by anybody without a founder session (and folded into
     the module URLs in /api/health), so one founder's idea leaked to other
     founders and to unauthenticated callers. The engines never read this
     route; they are handed the caller's own idea in the framed URL.
     ═══════════════════════════════════════════════════════════════════════ */

  if (path === '/api/idea' && req.method === 'GET') {
    const s = sessionFromReq(req);
    /* Never the process-wide string. That variable was written on EVERY save,
       founders included, and handed to any caller without a founder session —
       so the most recent founder's idea was one unauthenticated GET away. A
       signed-in non-founder (an administrator trying the shell) gets back what
       they themselves typed; a stranger gets nothing. */
    if (s?.role !== 'founder') return json(res, 200, { idea: s ? (guestIdeas.get(`${s.role}:${s.sub}`) ?? '') : '' });
    const row = await ideas.currentFor(s.sub);
    return json(res, 200, { idea: row ? row.text : '', current: row ? ideas.mine(row) : null });
  }

  if (path === '/api/idea' && req.method === 'POST') {
    let raw = '';
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 20000) { req.destroy(); return json(res, 413, { error: 'too long' }); }
    }
    let text;
    try {
      text = String(JSON.parse(raw || '{}').idea ?? '').trim().slice(0, ideas.MAX_LEN);
    } catch {
      return json(res, 400, { error: 'expected {"idea": "..."}' });
    }
    const s = sessionFromReq(req);
    if (s?.role !== 'founder') {
      if (s) {
        guestIdeas.set(`${s.role}:${s.sub}`, text);
        if (guestIdeas.size > 500) guestIdeas.delete(guestIdeas.keys().next().value);
      }
      return json(res, 200, { idea: text });
    }
    const row = await ideas.save(s.sub, text);
    return json(res, 200, { idea: text, current: row ? ideas.mine(row) : null });
  }

  /* Everything this founder has written. The history under the box. */
  if (path === '/api/ideas' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (s?.role !== 'founder') return json(res, s ? 403 : 401, { error: 'founders only' });
    const rows = await ideas.listFor(s.sub);
    const offers = await ideas.offersForFounder(s.sub);
    /* How far each one got. One read of the journeys document for the whole
       list rather than one per row — the history is the only place a founder
       can compare two ideas, and "scored, planned, nothing since" is the
       thing they are comparing. */
    const progress = await journey.progressFor(s.sub).catch(() => ({}));
    const counts = await ideas.commentCounts(rows.map((r) => r.id)).catch(() => new Map());
    return json(res, 200, {
      ideas: rows.map((r) => ({ ...ideas.mine(r), ran: progress[r.id] ?? 0, comments: counts.get(r.id) ?? 0 })),
      /* Attached here rather than fetched separately: an offer is only ever
         read in the context of the idea it was made about. */
      offers: offers.filter((o) => o.status === 'open' || Date.now() - (o.answeredAt ?? 0) < 7 * 86400000),
    });
  }

  /* ── what a mentor may read ──────────────────────────────────────────────
     One filter, and it lives in ideas.browse(): `open === true`, which only a
     founder can set and only for one idea at a time. This route adds the
     person behind the idea — publicProfile(), the same object a mentor is
     already shown on a confirmed booking, which deliberately does not carry
     an email address. */
  if (path === '/api/ideas/browse' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (s?.role !== 'mentor') return json(res, s ? 403 : 401, { error: 'mentors only' });
    /* "A VERIFIED MENTOR may find this" is what ideas.js promises a founder
       who opens an idea. This route checked the role and nothing else, so an
       application nobody had looked at yet could read every open idea. */
    const blocked = mentorBlocked(s.sub);
    if (blocked) return json(res, blocked.status, blocked.body);
    if (await ndaGate(res, s.sub)) return;
    const scopes = await security.signedScopes(s.sub);
    const rows = await ideas.browse({ limit: Number(url.searchParams.get('limit')) || 60 });
    /* One read of the journeys document for the whole page, not one per card.
       What comes back is the stored shape; what a mentor may see of it is
       decided per row below, by the same signature that decides the text. */
    const ran = await journey.manyFor(
      rows.map((r) => ({ ideaId: r.id, founderId: r.founderId, text: r.text })),
    ).catch(() => new Map());
    const commentCounts = await ideas.commentCounts(rows.map((r) => r.id)).catch(() => new Map());
    const mineOffers = await ideas.offersForMentor(s.sub);
    const byIdea = new Map(mineOffers.filter((o) => o.status !== 'withdrawn').map((o) => [o.ideaId, o]));
    const out = [];
    for (const r of rows) {
      const acct = founderById(r.founderId);
      const profile = await founders.get(r.founderId).catch(() => null);
      /* The title stays — a mentor has to be able to decide whether to open
         it — and the text waits until they confirm the NDA for this idea,
         which is what "Read it" does (POST /api/ideas/:id/view). */
      const sig = scopes.get(security.ideaScope(r.id));
      const row = ideas.forMentor(r);
      const jr = ran.get(r.id);
      out.push({
        ...row,
        text: sig ? row.text : '',
        locked: !sig,
        /* A count before the signature, the evidence after it — the same
           line the text is on. See the note above proofForMentor(). */
        ran: ranCount(jr),
        proof: sig ? proofForMentor(jr) : null,
        nda: { scope: security.ideaScope(r.id), signed: Boolean(sig), signedAt: sig?.at ?? null },
        founder: {
          ...(founders.publicProfile(profile, { name: acct?.name })
            ?? { name: acct?.name ?? 'A founder', photo: '', company: '', oneLiner: '' }),
        },
        /* So the console can show "Offered" instead of a second button that
           would make the same offer again. */
        myOffer: byIdea.get(r.id) ?? null,
        comments: commentCounts.get(r.id) ?? 0,
      });
    }
    return json(res, 200, { ideas: out });
  }

  if (path === '/api/offers' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (!s) return json(res, 401, { error: 'sign in first' });
    if (s.role === 'mentor') return json(res, 200, { offers: await ideas.offersForMentor(s.sub) });
    if (s.role === 'founder') return json(res, 200, { offers: await ideas.offersForFounder(s.sub) });
    return json(res, 403, { error: 'founders and mentors only' });
  }

  /* ══════════════════════════════════════════════════ the validation journey ══

     What has actually been run over one idea, and what to do next.

     The engines were joined by a query string and by nothing else: the shell
     handed each one `?idea=` and no part of the product knew whether any of
     them had answered. A founder who scored an idea on Monday had nothing to
     show for it on Tuesday, and Experts could not tell a mentor that the idea
     they were about to spend an hour on had scored 41 against 278,288
     records — because nothing had kept the 41.

     Two steps are RUN by gateway/journey.js and kept. Two more are DERIVED
     here from records that already exist — a booking, a pitch — because a
     second copy of a fact that lives somewhere else is a second copy that can
     be wrong. `next` is a lookup over those four statuses, not a suggestion
     engine: the product's rule is that nothing it says is invented, and that
     has to hold in the layer that ties the engines together as much as in the
     ones that do the work.
     ═══════════════════════════════════════════════════════════════════════ */

  if (path === '/api/journey' || path === '/api/journey/run') {
    const s = sessionFromReq(req);
    if (!s) return json(res, 401, { error: 'sign in first' });
    if (s.role !== 'founder') return json(res, 403, { error: 'founders only' });

    /* Whichever idea was asked for, or the one they are working on. Always
       checked against the owner: an idea id is guessable and a journey
       carries the idea's results. */
    const wantedId = url.searchParams.get('idea');
    let row;
    if (wantedId) {
      row = await ideas.get(wantedId);
      if (!row || row.founderId !== s.sub) return json(res, 404, { error: 'unknown idea' });
    } else {
      row = await ideas.currentFor(s.sub);
    }
    if (!row) {
      return json(res, 200, {
        idea: null, steps: [], next: { id: 'idea', label: 'Write your idea' }, running: [],
      });
    }

    if (path === '/api/journey/run') {
      if (req.method !== 'POST') return json(res, 405, { error: 'POST only' });
      let body = {};
      try { body = await readBody(req); } catch { body = {}; }
      const asked = Array.isArray(body?.steps) && body.steps.length
        ? body.steps.filter((x) => journey.STEP_IDS.includes(x))
        : journey.STEP_IDS;
      /* Never start a step whose engine this image does not ship. It would
         run, fail, and write `off` over a card that already said `off` —
         a founder watching "Run every step" would see two of the five flash
         through running on their way back to where they started. */
      const can = journey.availability();
      journey.run(s.sub, row.id, row.text, asked.filter((x) => can[x] !== 'off'));
    }

    return json(res, 200, await journeyView(s.sub, row));
  }

  /* ── one idea, by id ───────────────────────────────────────────────────── */
  if (path.startsWith('/api/ideas/')) {
    const [ideaId, action] = path.slice('/api/ideas/'.length).split('/');
    const s = sessionFromReq(req);
    if (!s) return json(res, 401, { error: 'sign in first' });

    /* The founder's own switch. This is the entire privacy model: nothing is
       readable by a mentor until it is turned on here, one idea at a time. */
    if (!action && req.method === 'PATCH') {
      if (s.role !== 'founder') return json(res, 403, { error: 'founders only' });
      let body = {};
      try { body = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }
      const row = await ideas.setOpen(ideaId, s.sub, body?.open === true);
      if (!row) return json(res, 404, { error: 'unknown idea' });
      return json(res, 200, { idea: ideas.mine(row) });
    }

    /* "Work on this" in the history. Makes an older idea the current one, so
       the validation panel above the list is about the idea whose button was
       just pressed rather than about whichever was saved last. */
    if (action === 'work' && req.method === 'POST') {
      if (s.role !== 'founder') return json(res, 403, { error: 'founders only' });
      const row = await ideas.touch(ideaId, s.sub);
      if (!row) return json(res, 404, { error: 'unknown idea' });
      return json(res, 200, { idea: ideas.mine(row) });
    }

    if (!action && req.method === 'DELETE') {
      if (s.role !== 'founder') return json(res, 403, { error: 'founders only' });
      const row = await ideas.remove(ideaId, s.sub);
      if (!row) return json(res, 404, { error: 'unknown idea' });
      /* The score and the API plan were about THIS idea. An
         idea a founder has deleted must not leave its results behind in a
         second file nobody thinks to look in. */
      await journey.removeForIdea(s.sub, ideaId).catch(() => { /* best effort */ });
      await ideas.removeCommentsForIdea(ideaId).catch(() => { /* best effort */ });
      return json(res, 200, { ok: true });
    }

    /* ── comments on an idea ────────────────────────────────────────────
       The founder who owns it, and mentors who have confirmed the NDA for it
       while it is open. Everyone in that set reads the same thread. A
       mentor's comment tells the founder; a founder's reply tells every
       mentor who has commented. */
    if (action === 'comments' && (req.method === 'GET' || req.method === 'POST' || req.method === 'DELETE')) {
      const row = await ideas.get(ideaId);
      if (!row) return json(res, 404, { error: 'unknown idea' });
      let who = null;
      if (s.role === 'founder') {
        if (row.founderId !== s.sub) return json(res, 404, { error: 'unknown idea' });
        const acct = founderById(s.sub);
        who = { role: 'founder', id: s.sub, name: acct?.name ?? 'The founder' };
      } else if (s.role === 'mentor') {
        if (row.open !== true) return json(res, 404, { error: 'unknown idea' });
        const blockedC = mentorBlocked(s.sub);
        if (blockedC) return json(res, blockedC.status, blockedC.body);
        if (await ndaGate(res, s.sub, security.ideaScope(row.id))) return;
        const mentor = mentors.find((m) => m.id === s.sub);
        who = { role: 'mentor', id: s.sub, name: mentor?.name ?? 'A mentor' };
      } else {
        return json(res, 403, { error: 'founders and mentors only' });
      }

      if (req.method === 'POST') {
        let body = {};
        try { body = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }
        let c;
        try {
          c = await ideas.addComment({
            ideaId: row.id, founderId: row.founderId,
            authorRole: who.role, authorId: who.id, authorName: who.name, text: body?.text,
          });
        } catch (err) {
          return json(res, 400, { error: err.code === 'EMPTY' ? 'empty' : 'bad_request', detail: err.message });
        }
        const title = ideas.titleOf(row.text);
        if (who.role === 'mentor') {
          await notify({
            role: 'founder', sub: row.founderId, kind: 'idea-comment',
            title: `${who.name} commented on "${title}"`,
            body: c.text.slice(0, 160), href: '/app', meta: { ideaId: row.id, commentId: c.id },
            dedupeKey: `comment:${c.id}`,
          });
        } else {
          const thread = await ideas.commentsFor(row.id);
          const mentorIds = [...new Set(thread.filter((x) => x.authorRole === 'mentor').map((x) => x.authorId))];
          for (const mid of mentorIds) {
            await notify({
              role: 'mentor', sub: mid, kind: 'idea-comment',
              title: `${who.name} replied on "${title}"`,
              body: c.text.slice(0, 160), href: '/mentor', meta: { ideaId: row.id, commentId: c.id },
              dedupeKey: `comment:${c.id}:${mid}`,
            });
          }
        }
        /* The id only, never the text: the stream reaches every connected
           mentor, and the text is behind the NDA. Each reader refetches
           through the gated GET above. */
        publish('idea-comment', { ideaId: row.id },
          (x) => (x.role === 'founder' && x.sub === row.founderId) || x.role === 'mentor');
        return json(res, 201, { comment: decorateComment(c, who) });
      }

      if (req.method === 'DELETE') {
        const cid = url.searchParams.get('id');
        const gone = cid ? await ideas.removeComment(cid, who.role, who.id) : null;
        if (!gone) return json(res, 404, { error: 'unknown comment' });
        return json(res, 200, { ok: true });
      }

      const list = await ideas.commentsFor(row.id);
      return json(res, 200, { comments: list.map((c) => decorateComment(c, who)) });
    }

    /* A mentor opened it. Counted once per mentor — see recordView(). */
    /* Opening an idea IS confirming the NDA for it: the console's "Read it"
       button says so, the signature is written first, and only then is the
       text handed over and the read recorded. */
    if (action === 'view' && req.method === 'POST') {
      if (s.role !== 'mentor') return json(res, 403, { error: 'mentors only' });
      const blocked = mentorBlocked(s.sub);
      if (blocked) return json(res, blocked.status, blocked.body);
      if (await ndaGate(res, s.sub)) return;
      const open = await ideas.get(ideaId);
      if (!open || open.open !== true) return json(res, 404, { error: 'unknown idea' });
      const mentor = mentors.find((m) => m.id === s.sub);
      const scope = security.ideaScope(open.id);
      let signature;
      let replayed;
      try {
        ({ signature, replayed } = await security.signNda(s.sub, {
          scope, method: 'idea-read', ip: clientIp(req), userAgent: req.headers['user-agent'] ?? '',
          mentorName: mentor?.name, founderId: open.founderId,
        }));
      } catch (err) {
        return json(res, err.code === 'NDA_REQUIRED' ? 428 : 400, {
          error: err.code === 'NDA_REQUIRED' ? 'nda_required' : (err.code ?? 'bad_request'),
          detail: err.message,
        });
      }
      if (!replayed) {
        await security.record({
          actor: { role: 'mentor', sub: s.sub, name: mentor?.name },
          action: 'nda.confirmed',
          target: { kind: 'idea', id: open.id, label: ideas.titleOf(open.text) },
          founderId: open.founderId, mentorId: s.sub, ip: clientIp(req),
          meta: { version: security.NDA_VERSION },
        });
      }
      const row = await ideas.recordView(ideaId, s.sub);
      if (!row) return json(res, 404, { error: 'unknown idea' });
      await security.record({
        actor: { role: 'mentor', sub: s.sub, name: mentor?.name },
        action: 'idea.read',
        target: { kind: 'idea', id: open.id, label: ideas.titleOf(open.text) },
        founderId: open.founderId, mentorId: s.sub, ip: clientIp(req),
        once: 30 * 60_000,
      });
      /* The signature that unlocks the text unlocks the evidence behind it in
         the same answer, so the card does not have to ask twice for two
         halves of one disclosure. Redacted by proofForMentor() — no PDF
         handle, and nothing that has gone stale under an edit. */
      const jr = (await journey.manyFor([{ ideaId: open.id, founderId: open.founderId, text: open.text }])
        .catch(() => new Map())).get(open.id);
      return json(res, 200, {
        ok: true,
        text: open.text,
        ran: ranCount(jr),
        proof: proofForMentor(jr),
        nda: { scope, signed: true, signedAt: signature.at },
      });
    }

    /* ── "I would like to talk about this" ───────────────────────────────
       Free, unexpiring, and tied to the idea rather than to the founder. A
       mentor with no room to open cannot make one, for the same reason they
       cannot ring somebody: an offer the founder accepts has to lead
       somewhere. */
    if (action === 'offer' && req.method === 'POST') {
      if (s.role !== 'mentor') return json(res, 403, { error: 'mentors only' });
      const mentor = mentors.find((m) => m.id === s.sub);
      if (!mentor) return json(res, 404, { error: 'unknown mentor' });
      if (mentor.status !== 'active') {
        return json(res, 403, {
          error: 'not_verified',
          detail: 'Your profile is still being verified. Offers go out under a verified name.',
        });
      }
      const blockedOffer = mentorBlocked(s.sub);
      if (blockedOffer) return json(res, blockedOffer.status, blockedOffer.body);

      if (!mentor.meetLink) {
        return json(res, 409, {
          error: 'no_video',
          detail: 'Add your Google Meet link first — accepting an offer opens your room, and there is '
            + 'nothing to open until it is set.',
        });
      }
      const row = await ideas.get(ideaId);
      if (!row || row.open !== true) return json(res, 404, { error: 'unknown idea' });
      /* An offer is about an idea the mentor has read — which means read under
         the NDA. Offering on a title alone is not a thing a founder should
         receive. Asked after the idea is known to be open, so a closed idea
         answers the same 404 to everybody. */
      if (await ndaGate(res, s.sub, security.ideaScope(row.id))) return;

      let body = {};
      try { body = await readBody(req); } catch { /* a bare offer is fine */ }
      const { offer, replayed } = await ideas.offer({
        ideaId: row.id,
        founderId: row.founderId,
        mentorId: mentor.id,
        mentorName: mentor.name,
        sessionMins: Number(body?.sessionMins) || mentor.sessionMins || 30,
        note: String(body?.note ?? ''),
      });
      if (!replayed) {
        await notify({
          role: 'founder', sub: row.founderId, kind: 'idea-offer',
          title: `${mentor.name} offered to talk about "${ideas.titleOf(row.text)}"`,
          body: offer.note
            ? offer.note.slice(0, 160)
            : `${offer.sessionMins} minutes, free — they read your idea and offered the time.`,
          href: '/app',
          meta: { offerId: offer.id, ideaId: row.id },
          dedupeKey: `offer:${offer.id}`,
        });
        publish('idea-offer', offer, (c) => c.role === 'founder' && c.sub === row.founderId);
      }
      return json(res, replayed ? 200 : 201, { offer, replayed });
    }
  }

  /* ── the founder answers an offer ──────────────────────────────────────
     Accepting creates the room, here, because meetings are this file's. It is
     free and it is scheduled rather than live: the mentor offered a slot of
     their time, not their next thirty seconds, so nobody is dropped into a
     call they did not know was starting. Both consoles then show it exactly
     as they show any other confirmed meeting. */
  if (path.startsWith('/api/offers/') && req.method === 'POST') {
    const [offerId, action] = path.slice('/api/offers/'.length).split('/');
    const s = sessionFromReq(req);
    if (!s) return json(res, 401, { error: 'sign in first' });

    if (action === 'withdraw') {
      if (s.role !== 'mentor') return json(res, 403, { error: 'mentors only' });
      const gone = await ideas.withdrawOffer(offerId, s.sub);
      return json(res, 200, { offer: gone });
    }

    if (action === 'accept' || action === 'decline') {
      if (s.role !== 'founder') return json(res, 403, { error: 'founders only' });
      const existing = await ideas.getOffer(offerId);
      if (!existing) return json(res, 404, { error: 'unknown offer' });
      if (existing.founderId !== s.sub) return json(res, 403, { error: 'not your offer' });

      let meetingId = null;
      if (action === 'accept' && existing.status === 'open') {
        const mentor = mentors.find((m) => m.id === existing.mentorId);
        if (!mentor?.meetLink) {
          return json(res, 409, {
            error: 'no_video',
            detail: `${existing.mentorName.split(' ')[0]} has not set up their meeting room yet.`,
          });
        }
        const row = await ideas.get(existing.ideaId);
        const acct = founderById(s.sub);
        const profile = await founders.get(s.sub).catch(() => null);
        meetingId = `mt-offer-${existing.id}`;
        if (!meetings.some((m) => m.id === meetingId)) {
          meetings.push(shapeMeeting({
            id: meetingId,
            mentorId: mentor.id,
            mentorName: mentor.name,
            founderId: s.sub,
            founderName: acct?.name ?? 'A founder',
            founderCompany: profile?.company ?? '',
            topic: row ? ideas.titleOf(row.text) : 'Mentorship',
            goal: row ? row.text.slice(0, 600) : '',
            durationMin: existing.sessionMins,
            /* A mentor offering their own time is not selling anything, and
               instant.create() zeroes the price for the same reason. */
            priceInr: 0,
            googleMeetUrl: mentor.meetLink,
            status: 'scheduled',
          }));
          saveMeetings();
        }
      }

      /* The mentor confirmed the NDA for this idea before they could offer on
         it; the room the founder just opened for that offer is the same
         conversation, so the confirmation carries over — recorded as its own
         line, with the method saying where it came from. */
      if (meetingId && await security.hasScopeNda(existing.mentorId, security.ideaScope(existing.ideaId))) {
        await security.signNda(existing.mentorId, {
          scope: security.roomScope(meetingId), method: 'offer-accepted',
          mentorName: existing.mentorName, founderId: s.sub,
        }).catch((err) => log.warn(`  [SECURITY] could not carry the NDA into ${meetingId} — ${err.message}`));
      }

      let out;
      try {
        out = await ideas.answerOffer(offerId, s.sub, action === 'accept' ? 'accepted' : 'declined', meetingId);
      } catch (err) {
        return json(res, err.code === 'FORBIDDEN' ? 403 : 404, { error: err.message });
      }
      const o = out.offer;
      const who = founderById(s.sub)?.name ?? 'A founder';
      await notify({
        role: 'mentor', sub: o.mentorId, kind: 'idea-offer-answer',
        title: o.status === 'accepted' ? `${who} accepted your offer` : `${who} passed on your offer`,
        body: o.status === 'accepted'
          ? 'The room is open — it is under Confirmed.'
          : 'Nothing was charged and nothing is scheduled.',
        href: o.status === 'accepted' ? '/mentor' : '',
        meta: { offerId: o.id, ideaId: o.ideaId, meetingId: o.meetingId },
        dedupeKey: `offer:${o.id}:answer`,
      });
      publish('idea-offer-answer', o, (c) => c.role === 'mentor' && c.sub === o.mentorId);
      return json(res, 200, { offer: o, meetingId: o.meetingId });
    }
  }

  /* ─────────────────────────────────────────────────────────── auth ──── */
  /* Who am I. Always 200 so the portals can branch on the role without
     treating "signed out" as an error.

     Founders used to land here as role:null — they were a role, not an
     account. They are accounts now, because the things a founder owns —
     bookings, meetings, message threads — have to belong to somebody that
     survives a cleared tab. Mentors and administrators are untouched. */
  if (path === '/api/auth/me') {
    const s = sessionFromReq(req);
    if (!s) return json(res, 200, { role: null });
    if (s.role === 'founder') {
      const f = founderById(s.sub);
      if (!f) { destroySession(s.token); clearSessionCookie(res, secureFor(req), 'founder'); return json(res, 200, { role: null }); }
      return json(res, 200, { role: 'founder', founder: f });
    }
    if (s.role === 'mentor') {
      const m = mentors.find((x) => x.id === s.sub);
      /* A session whose mentor was deleted is no session. Clear it rather than
         answer with a role and no record behind it. */
      if (!m) { destroySession(s.token); clearSessionCookie(res, secureFor(req), 'mentor'); return json(res, 200, { role: null }); }
      return json(res, 200, { role: 'mentor', mentor: m });
    }
    if (s.role === 'investor') {
      const iv = await investors.byId(s.sub);
      /* Same rule as the mentor above: a session whose record is gone is no
         session. Cleared rather than answered with a role and nothing behind
         it, which is a state every consumer of this route would have to
         special-case. */
      if (!iv) { destroySession(s.token); clearSessionCookie(res, secureFor(req), 'investor'); return json(res, 200, { role: null }); }
      return json(res, 200, { role: 'investor', investor: investors.selfInvestor(iv) });
    }
    return json(res, 200, { role: 'admin', user: s.sub, label: s.name });
  }

  if (path === '/api/auth/logout' && req.method === 'POST') {
    const s = sessionFromReq(req);
    if (s) destroySession(s.token);
    /* Only the role that asked. Somebody signed in as both — a founder who
       also mentors — pressing Sign out in the mentor console means the mentor
       console, not every tab they have open. */
    clearSessionCookie(res, secureFor(req), s?.role ?? null);
    return json(res, 200, { ok: true });
  }

  /* ── founders ───────────────────────────────────────────────────────────
     Registration creates the account and signs it in, and that is the whole
     of it. There is no balance to seed and nothing to grant: every feature
     except a paid mentor session is free, and a paid mentor session is paid
     for in rupees at the moment it is booked. */
  if (path === '/api/auth/founder/register' && req.method === 'POST') {
    const ip = clientIp(req);
    if (throttled(ip)) return json(res, 429, { error: 'too many attempts — wait a minute and try again' });
    let raw;
    try { raw = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }
    const email = String(raw?.email ?? '').trim().toLowerCase();
    const pw = String(raw?.password ?? raw?.pw ?? '');
    const name = str(raw?.name, 80);
    if (!/^\S+@\S+\.\S+$/.test(email)) return json(res, 400, { error: 'a valid email is required' });
    if (pw.length < 8) return json(res, 400, { error: 'password must be at least 8 characters' });
    if (getFounderCred(email)) return json(res, 409, { error: 'an account with that email already exists — sign in instead' });
    if (founderCount() >= 20000) return json(res, 507, { error: 'registration is closed' });

    const founderId = mkid('f');
    await putFounderCred(email, founderId, pw, name || email.split('@')[0]);

    const s = await createSession('founder', founderId, name || email.split('@')[0]);
    setSessionCookie(res, s, secureFor(req));
    return json(res, 201, {
      role: 'founder',
      founder: founderById(founderId),
    });
  }

  if (path === '/api/auth/founder/login' && req.method === 'POST') {
    const ip = clientIp(req);
    if (throttled(ip)) return json(res, 429, { error: 'too many attempts — wait a minute and try again' });
    let raw;
    try { raw = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }
    const email = String(raw?.email ?? '').trim().toLowerCase();
    const pw = String(raw?.password ?? raw?.pw ?? '');
    const keys = attemptKeys(req, 'founder', email);
    if (throttled(keys)) return json(res, 429, { error: 'too many attempts — wait a minute and try again' });
    const cred = getFounderCred(email);
    /* Hash either way, so a wrong email and a wrong password cost the same
       and this endpoint is not a "which emails are registered" oracle. The
       same defence the mentor login already had. */
    const ok = cred ? await verifyPassword(pw, cred.pass) : await burnTime(pw);
    if (!cred || !ok) { noteFail(keys); return json(res, 401, { error: 'wrong email or password' }); }
    clearFail(keys);
    const locked = lockedAnswer('founder', cred.founderId);
    if (locked) return json(res, 423, locked);
    const s = await createSession('founder', cred.founderId, cred.name);
    setSessionCookie(res, s, secureFor(req));
    return json(res, 200, { role: 'founder', founder: founderById(cred.founderId) });
  }

  /* ══════════════════════════════════════════════════════════════════════
     The founder's profile.

     A mentor has been asked who they are since the day they could apply. A
     founder was asked for a name and an email, and then asked a mentor for
     an hour. These three routes are the other half of that introduction.

     Nothing here is verified and nothing here may decide anything: it is
     context for a human being, and the money layer and the permission checks
     never read it. See gateway/founders.js.
     ══════════════════════════════════════════════════════════════════════ */
  if (path === '/api/founder/profile' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (s?.role !== 'founder') return json(res, s ? 403 : 401, { error: 'sign in as a founder' });
    const me = founderById(s.sub);
    const profile = await founders.get(s.sub);
    return json(res, 200, {
      account: { name: me?.name ?? '', email: me?.email ?? '', since: me?.since ?? null },
      profile,
      completeness: founders.completeness(profile),
      taxonomy: founders.TAXONOMY,
    });
  }

  if (path === '/api/founder/profile' && (req.method === 'PATCH' || req.method === 'PUT' || req.method === 'POST')) {
    const s = sessionFromReq(req);
    if (s?.role !== 'founder') return json(res, s ? 403 : 401, { error: 'sign in as a founder' });
    let raw;
    try { raw = await readBody(req, PROFILE_BODY_LIMIT); } catch (err) { return json(res, 400, { error: err.message }); }
    if (!raw || typeof raw !== 'object') return json(res, 400, { error: 'expected an object' });

    /* The display name lives on the credential, not on the profile — it is
       what signs threads and bookings, and having two of it is how a founder
       shows up under one name in an inbox and another on a booking. Changing
       it here changes the one. */
    if (typeof raw.name === 'string' && raw.name.trim()) {
      await renameFounder(s.sub, raw.name.trim());
    }

    const profile = await founders.save(s.sub, raw);
    return json(res, 200, { profile, completeness: founders.completeness(profile) });
  }

  /* ── Browse founders (mentor console) ─────────────────────────────────
     A catalog of founders for a verified mentor. Who is in it is the whole
     privacy decision, and it is the same line the rest of the product draws:
     a founder profile is written for mentors, but "any mentor" is not
     "public". So the catalog holds two kinds of founder and nobody else:

       • a founder who has OPENED at least one idea to mentors — that switch
         is their own "let mentors find me", and Browse founder ideas already
         shows these people's names and profiles on every card;
       • a founder this mentor is already dealing with — a thread or a
         booking — whose profile /api/founders/:id already gives them.

     A founder who has done neither stays invisible, exactly as before. What
     each row carries is publicProfile(): no email, no phone. */
  if (path === '/api/founders/browse' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (s?.role !== 'mentor') return json(res, s ? 403 : 401, { error: 'mentors only' });
    const blocked = mentorBlocked(s.sub);
    if (blocked) return json(res, blocked.status, blocked.body);

    const openIdeas = await ideas.browse({ limit: 200 });
    const commentCounts = await ideas.commentCounts(openIdeas.map((r) => r.id)).catch(() => new Map());
    const byFounder = new Map();
    const add = (fid, why) => {
      if (!fid) return null;
      if (!byFounder.has(fid)) byFounder.set(fid, { ideas: [], why: new Set() });
      const e = byFounder.get(fid); e.why.add(why); return e;
    };
    for (const r of openIdeas) {
      const row = ideas.forMentor(r);
      add(r.founderId, 'ideas').ideas.push({ id: row.id, title: row.title, updatedAt: row.updatedAt, comments: commentCounts.get(r.id) ?? 0 });
    }
    for (const t of chat.mine({ role: 'mentor', sub: s.sub })) add(t.founderId, 'thread');
    for (const b of await listBookings({ mentorId: s.sub }).catch(() => [])) add(b.founderId, 'booking');

    const out = [];
    for (const [fid, e] of byFounder) {
      const acct = founderById(fid);
      if (!acct) continue;                       // a removed account stays removed
      const profile = await founders.get(fid).catch(() => null);
      const pub = founders.publicProfile(profile, { name: acct.name })
        ?? { name: acct.name ?? 'A founder', photo: '', company: '', oneLiner: '' };
      out.push({
        id: fid,
        ...pub,
        ideas: e.ideas.sort((a, b) => b.updatedAt - a.updatedAt),
        known: e.why.has('thread') || e.why.has('booking'),
        lastActive: Math.max(pub.updatedAt ?? 0, ...e.ideas.map((i) => i.updatedAt ?? 0)),
      });
    }
    out.sort((a, b) => (b.ideas.length > 0) - (a.ideas.length > 0) || b.lastActive - a.lastActive);
    return json(res, 200, { founders: out });
  }

  /* Who am I talking to? Answered for the mentor on the other side of a
     conversation or a booking, and for an administrator. Not for anyone
     else — a founder profile is written to be read by the mentor it was
     written for, which is not the same as being public. */
  if (path.startsWith('/api/founders/') && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (!s) return json(res, 401, { error: 'sign in' });
    const founderId = decodeURIComponent(path.slice('/api/founders/'.length));
    const who = founderById(founderId);
    if (!who) return json(res, 404, { error: 'unknown founder' });

    const isSelf = s.role === 'founder' && s.sub === founderId;
    const isAdmin = s.role === 'admin';
    /* A mentor sees a founder they are actually dealing with. "Dealing with"
       is a thread or a booking — not a mentor id typed into a URL. */
    const isTheirMentor = s.role === 'mentor'
      && (Boolean(chat.between(founderId, s.sub))
        || (await bookingsBetween(founderId, s.sub)));
    if (!isSelf && !isAdmin && !isTheirMentor) {
      return json(res, 404, { error: 'unknown founder' });
    }

    const profile = await founders.get(founderId);
    return json(res, 200, { founder: founders.publicProfile(profile, { name: who.name }) });
  }

  if (path === '/api/auth/mentor/register' && req.method === 'POST') {
    let raw;
    try { raw = await readBody(req, PROFILE_BODY_LIMIT); } catch (err) { return json(res, 400, { error: err.message }); }
    if (!raw || typeof raw !== 'object') return json(res, 400, { error: 'expected an object' });
    const email = String(raw.email ?? '').trim().toLowerCase();
    const pw = String(raw.password ?? raw.pw ?? '');
    if (!/^\S+@\S+\.\S+$/.test(email)) return json(res, 400, { error: 'a valid email is required' });
    if (pw.length < 6) return json(res, 400, { error: 'password must be at least 6 characters' });
    if (getMentorCred(email)) return json(res, 409, { error: 'an account with that email already exists — sign in instead' });
    if (mentors.length >= MAX_MENTORS) return json(res, 507, { error: 'registry is full' });
    /* Same shaping the old open POST used: lands pending, every check off. The
       new part is that a credential is created alongside it, so the password
       the form always collected finally means something. */
    const mentor = shapeMentor({
      ...raw, id: undefined, status: 'pending',
      idVerified: false, linkedinVerified: false, companyVerified: false, revenueVerified: false,
      onboarding: 'required',
    });
    mentors.push(mentor);
    saveMentors();
    await putMentorCred(email, mentor.id, pw);
    const s = await createSession('mentor', mentor.id, mentor.name);
    setSessionCookie(res, s, secureFor(req));
    return json(res, 201, { role: 'mentor', mentor });
  }

  if (path === '/api/auth/mentor/login' && req.method === 'POST') {
    /* This route had no brake at all — unlimited guesses at the accounts
       that can read founders' ideas under NDA. Same throttle as every other
       sign-in now. */
    if (throttled(clientIp(req))) return json(res, 429, { error: 'too many attempts — wait a minute and try again' });
    let raw;
    try { raw = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }
    const email = String(raw?.email ?? '').trim().toLowerCase();
    const pw = String(raw?.password ?? raw?.pw ?? '');
    const keys = attemptKeys(req, 'mentor', email);
    if (throttled(keys)) return json(res, 429, { error: 'too many attempts — wait a minute and try again' });
    const cred = getMentorCred(email);
    /* Hash either way, so a wrong email and a wrong password take the same
       time and the endpoint does not become a "which emails are registered"
       oracle. */
    const ok = cred ? await verifyPassword(pw, cred.pass) : await burnTime(pw);
    if (!cred || !ok) { noteFail(keys); return json(res, 401, { error: 'wrong email or password' }); }
    clearFail(keys);
    const m = mentors.find((x) => x.id === cred.mentorId);
    if (!m) return json(res, 410, { error: 'your application is no longer on file' });
    /* Checked AFTER the password, deliberately. Telling somebody their
       account is locked before they have proved it is theirs turns the login
       form into a "which of these emails is suspended" lookup. */
    const lockedM = lockedAnswer('mentor', m.id);
    if (lockedM) return json(res, 423, lockedM);
    const s = await createSession('mentor', m.id, m.name);
    setSessionCookie(res, s, secureFor(req));
    return json(res, 200, { role: 'mentor', mentor: m });
  }

  /* ── forgot password ────────────────────────────────────────────────────
     Two routes, both open, both for founders and mentors. Administrators are
     deliberately absent: an admin password comes from VWP_ADMIN_ACCOUNTS and
     is re-seeded from it on every boot, so a self-service reset would be
     overwritten on the next restart and is the wrong mechanism entirely —
     the fix for a forgotten admin password is the environment variable.

     THE REQUEST ROUTE ALWAYS ANSWERS THE SAME. Whether or not the email has
     an account, the reply is 200 with the identical body. Anything else —
     a 404, a different message, a measurably different response time — turns
     this into a way to enumerate who is registered, which is the exact
     property the login route already goes out of its way not to have.

     Delivery is in auth.js: always the server console, and additionally back
     to the caller on plain loopback so local development is self-service. No
     mail server exists in this product yet; when one does, `deliverReset` is
     the single function that changes. */
  if (path === '/api/auth/forgot' && req.method === 'POST') {
    const ip = clientIp(req);
    if (throttled(ip)) return json(res, 429, { error: 'too many attempts — wait a minute and try again' });
    let raw;
    try { raw = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }
    const kind = raw?.role === 'mentor' ? 'mentor' : 'founder';
    const email = String(raw?.email ?? '').trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) return json(res, 400, { error: 'a valid email is required' });
    const keys = attemptKeys(req, `reset-${kind}`, email);
    if (throttled(keys)) return json(res, 429, { error: 'too many attempts — wait a minute and try again' });

    /* Counted as a failure so a script cannot walk an address list at speed.
       Counted on every request, including the ones that find an account, so
       the throttle does not itself distinguish the two cases. The address is
       counted too, so one inbox cannot be flooded with reset mail. */
    noteFail(keys);

    /* A deploy that cannot send mail must not answer "a reset link is on its
       way" — that sentence sent founders to an inbox that never received
       anything. This is a fact about the server, the same for every address,
       so saying it reveals nothing about which emails have accounts. */
    if (!isLoopback(req) && !(mailEnabled() && PUBLIC_URL)) {
      log.warn('  [AUTH] password reset requested but SMTP_HOST / SMTP_FROM / PUBLIC_URL are not configured');
      return json(res, 503, {
        error: 'Password reset by email is not available right now. Sign in with Google or LinkedIn '
          + 'if you used one of them, or write to contact@valwithproof.com and we will reset it for you.',
      });
    }

    const minted = createResetToken(kind, email);
    let echo = null;
    if (minted) {
      /* PUBLIC_URL when the deploy has one; otherwise the Host header this
         request actually arrived on, which on a laptop is the localhost:PORT
         the operator has open. A bare path is not clickable out of a log. */
      const origin = PUBLIC_URL
        || `http://${String(req.headers.host || `localhost:${GATEWAY_PORT}`).replace(/[^\w.:\[\]-]/g, '')}`;
      const link = `${origin}${kind === 'mentor' ? '/mentor' : '/founder'}`
        + `?reset=${encodeURIComponent(minted.token)}`;
      echo = deliverReset({
        kind, email, token: minted.token, link,
        ttlMinutes: minted.ttlMinutes, local: isLoopback(req),
      });
      /* The page promises "a reset link is on its way", and until now
         nothing sent one: deployed, the link went nowhere at all. It goes by
         mail whenever SMTP is configured. Not awaited — the answer must not
         take longer for an address that exists than for one that does not,
         or the timing becomes the "is this email registered" oracle the
         single response body exists to prevent. */
      /* PUBLIC_URL is required: without it the link's origin is the Host
         header, which the requester chose — mailing that would hand the
         victim's token to whatever host an attacker named. */
      if (!echo && mailEnabled() && PUBLIC_URL) {
        const who = kind === 'mentor' ? 'mentor' : 'founder';
        sendMail({
          to: email,
          subject: 'Reset your ValWithProof password',
          text: `Someone asked to reset the password on the ValWithProof ${who} account for ${email}.\n\n`
            + `Open this link to choose a new password. It works once and expires in ${minted.ttlMinutes} minutes:\n\n`
            + `${link}\n\nIf this was not you, ignore this email — your password has not changed.\n`,
          html: `<p>Someone asked to reset the password on the ValWithProof ${who} account for `
            + `<b>${email.replace(/[<>&"]/g, '')}</b>.</p>`
            + `<p><a href="${link}">Choose a new password</a> — the link works once and expires in `
            + `${minted.ttlMinutes} minutes.</p>`
            + '<p>If this was not you, ignore this email — your password has not changed.</p>',
        }).then((out) => {
          if (!out.ok) log.warn(`  [AUTH] reset mail for ${kind} could not be sent — ${out.error}`);
        }).catch(() => {});
      } else if (!echo) {
        log.warn('  [AUTH] password reset requested but SMTP_HOST / PUBLIC_URL are not configured — no link was delivered');
      }
    }

    /* One body, both cases. */
    return json(res, 200, {
      ok: true,
      sent: true,
      detail: 'If an account exists for that address, a reset link is on its way. '
        + 'The link is valid for 30 minutes and can be used once.',
      ...(echo ? { dev: echo } : {}),
    });
  }

  /* Check a token without spending it, so the page can show "this link has
     expired" before the user types a new password rather than after. */
  if (path === '/api/auth/reset' && req.method === 'GET') {
    const found = peekResetToken(url.searchParams.get('token') ?? '');
    if (!found) return json(res, 404, { error: 'invalid_or_expired', detail: 'This reset link is no longer valid. Request a new one.' });
    return json(res, 200, { ok: true, role: found.kind, email: found.email, expiresAt: found.expiresAt });
  }

  if (path === '/api/auth/reset' && req.method === 'POST') {
    const ip = clientIp(req);
    if (throttled(ip)) return json(res, 429, { error: 'too many attempts — wait a minute and try again' });
    let raw;
    try { raw = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }
    const pw = String(raw?.password ?? raw?.pw ?? '');
    if (pw.length < 8) return json(res, 400, { error: 'password must be at least 8 characters' });

    const out = await consumeResetToken(raw?.token, pw);
    if (!out.ok) {
      noteFail(ip);
      return json(res, 400, { error: 'invalid_or_expired', detail: 'This reset link is no longer valid. Request a new one.' });
    }
    clearFail(ip);
    console.log(`  [AUTH] password reset completed for ${out.kind} ${out.email}`);
    /* Deliberately NOT signed in here. Setting the password and taking the
       session are two different authorisations, and a reset link that logs
       you straight in is a link that logs in whoever else opened the inbox.
       Every existing session for the account was dropped in setPassword, so
       the only way back in — for anybody — is the new password. */
    return json(res, 200, { ok: true, role: out.kind, detail: 'Password changed. Sign in with your new password.' });
  }

  if (path === '/api/auth/admin/login' && req.method === 'POST') {
    const ip = clientIp(req);
    if (throttled(ip)) return json(res, 429, { error: 'too many attempts — wait a minute and try again' });
    let raw;
    try { raw = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }
    const user = String(raw?.user ?? '').trim();
    const pw = String(raw?.password ?? raw?.pw ?? '');
    const keys = attemptKeys(req, 'admin', user);
    if (throttled(keys)) return json(res, 429, { error: 'too many attempts — wait a minute and try again' });
    const acct = getAdminCred(user);
    const ok = acct ? await verifyPassword(pw, acct.pass) : await burnTime(pw);
    if (!acct || !ok) { noteFail(keys); return json(res, 401, { error: 'wrong username or password' }); }
    clearFail(keys);
    const label = acct.label || 'Administrator';
    const s = await createSession('admin', user, label);
    setSessionCookie(res, s, secureFor(req));
    return json(res, 200, { role: 'admin', user, label });
  }

  /* ------------------------------------------------- the mentor registry */
  if (path === '/api/public/mentors' && req.method === 'GET') {
    /* The landing page's "Browse mentors" section. Public, so it is the
       listing and nothing else: verified (active) mentors only, and only the
       fields a founder sees on a catalog card. No email, phone, LinkedIn URL,
       Meet link, revenue, payout details or anything an admin set privately. */
    const pub = mentors
      .filter((m) => m && m.status === 'active' && m.id && m.name)
      .map((m) => ({
        id: m.id,
        name: m.name,
        photo: typeof m.photo === 'string' ? m.photo : '',
        occupation: m.occupation || '',
        company: m.company || '',
        years: Number(m.years) || 0,
        band: m.band || '',
        tz: m.tzLabel || '',
        geos: Array.isArray(m.geos) ? m.geos.slice(0, 2) : [],
        expertise: Array.isArray(m.expertise) ? m.expertise.slice(0, 6) : [],
        domains: Array.isArray(m.domains) ? m.domains.slice(0, 3) : [],
        bio: String(m.bio || '').slice(0, 400),
        rating: Number(m.rating) || 0,
        reviews: Number(m.reviews) || 0,
        sessions: Number(m.sessions) || 0,
        sessionMins: Number(m.sessionMins) || 45,
        priceMode: m.priceMode === 'paid' ? 'paid' : 'free',
        sessionPriceInr: m.priceMode === 'paid' ? Number(m.sessionPriceInr) || 0 : 0,
        verified: [m.idVerified, m.linkedinVerified, m.companyVerified].filter(Boolean).length,
      }));
    return json(res, 200, { mentors: pub });
  }

  if (path === '/api/mentors' && req.method === 'GET') {
    /* The whole list is every applicant's contact details. Admin-only. The
       founder-facing Experts app never reads this — it reads verified mentors
       straight off the shared file (features/experts/server/registry.js), so
       closing this route does not hide a single verified mentor from anyone. */
    const s = sessionFromReq(req);
    if (!s) return json(res, 401, { error: 'administrator sign-in required' });
    if (s.role !== 'admin') return json(res, 403, { error: 'administrators only' });
    /* Lock state folded in on the way out rather than stored on the mentor
       record. A lock is a property of the CREDENTIAL — the thing that lets
       somebody sign in — and a mentor is a profile that may or may not have
       one behind it. Keeping the two apart means a mentor entered by an
       administrator as a record, with no sign-in, cannot be "locked" into a
       state that has no meaning, and the console can tell the difference and
       say so rather than offering a button that does nothing. */
    return json(res, 200, {
      mentors: mentors.map((m) => ({
        ...m,
        ...lockStateOf('mentor', m.id),
        hasAccount: Boolean(credBySub('mentor', m.id)),
      })),
    });
  }
  if (path === '/api/mentors' && req.method === 'POST') {
    /* Adding a profile by hand — administrator-only. A mentor does not arrive
       this way any more; they register (which also creates their credential).
       Kept so an administrator can enter someone directly, still pending. */
    const s = sessionFromReq(req);
    if (!s) return json(res, 401, { error: 'administrator sign-in required' });
    if (s.role !== 'admin') return json(res, 403, { error: 'administrators only' });
    if (mentors.length >= MAX_MENTORS) return json(res, 507, { error: 'registry is full' });
    let raw;
    try {
      raw = await readBody(req, PROFILE_BODY_LIMIT);
    } catch (err) {
      return json(res, 400, { error: err.message });
    }
    if (!raw || typeof raw !== 'object') return json(res, 400, { error: 'expected an object' });
    const mentor = shapeMentor({
      ...raw,
      id: undefined,
      onboarding: 'required',
      status: 'pending',
      idVerified: false,
      linkedinVerified: false,
      companyVerified: false,
      revenueVerified: false,
    });
    mentors.push(mentor);
    saveMentors();
    return json(res, 201, { mentor });
  }
  if (path.startsWith('/api/mentors/') && (req.method === 'PATCH' || req.method === 'POST')) {
    const id = decodeURIComponent(path.slice('/api/mentors/'.length));
    const i = mentors.findIndex((m) => m.id === id);
    if (i < 0) return json(res, 404, { error: 'unknown mentor' });

    /* Three callers, three sets of rights:
         • an administrator may change anything, verification included;
         • the mentor whose record it is may edit their own profile, but the
           verification flags and their own status are stripped out first —
           self-verification is exactly the exploit this gate closes;
         • the product itself (the Experts feature, proving it with the shared
           internal token) may bump the delivered-session count — it is treated
           like the owner: bookkeeping, not verification. */
    const s = sessionFromReq(req);
    const internal = INTERNAL_TOKEN && req.headers['x-vwp-internal'] === INTERNAL_TOKEN;
    const isAdmin = s?.role === 'admin';
    const isOwner = s?.role === 'mentor' && s.sub === id;
    if (!isAdmin && !isOwner && !internal) {
      return json(res, s ? 403 : 401, { error: 'you may not edit this profile' });
    }

    let raw;
    try {
      raw = await readBody(req, PROFILE_BODY_LIMIT);
    } catch (err) {
      return json(res, 400, { error: err.message });
    }
    if (!raw || typeof raw !== 'object') return json(res, 400, { error: 'expected an object' });

    /* A suspension is written by suspendMentor() and nothing else — not by a
       profile PATCH from anybody, administrators included, because the status
       alone would hide the mentor without signing them out or refunding the
       founders waiting on them. */
    let incoming = { ...raw, id: undefined, suspension: undefined };
    delete incoming.suspension;
    if (isAdmin && incoming.status !== undefined && incoming.status !== mentors[i].status
        && (incoming.status === 'suspended' || mentors[i].status === 'suspended')) {
      return json(res, 409, {
        error: 'use_the_suspension_controls',
        detail: incoming.status === 'suspended'
          ? 'Suspend a mentor from Trust & Safety, so their sessions are cancelled and refunded too.'
          : 'Reinstate a suspended mentor from Trust & Safety, so their sign-in is restored too.',
      });
    }
    let revoked = [];
    /* A mentor may finish their own onboarding, never restart or skip past a
       value an administrator set otherwise. */
    if (!isAdmin && incoming.onboarding !== undefined && incoming.onboarding !== 'done') delete incoming.onboarding;
    if (!isAdmin) {
      /* Everything a non-administrator is not allowed to assert about itself.
         shapeMentor merges over the previous record, so dropping these keys
         leaves each one exactly as the administrator last set it. */
      const {
        status, idVerified, linkedinVerified, companyVerified, revenueVerified,
        decidedAt, rating, reviews,
        /* An identity document is not a profile field. It arrives through its
           own route, which checks that the file exists and that this session
           is the one that uploaded it — assertions a PATCH body cannot make.
           Dropped here so a mentor cannot point their record at somebody
           else's upload. */
        idDoc,
        ...safe
      } = incoming;
      incoming = safe;

      /* ── editing a claim that was already checked ──────────────────────
         The flags above cannot be SET by a mentor. This is the other half:
         they must not be kept, either, when the thing they vouch for
         changes underneath them.

         An administrator verified "6–9 yrs at Freshworks". If the mentor can
         then edit that to "15+ yrs" and keep the tick, the tick means
         nothing and the tier — which is supposed to be earned — becomes
         self-service. So a change to a verified claim revokes the check on
         that claim and only that one; the profile stays live, and the
         admin queue picks it up again.

         Email is not in this list because email is not editable at all: it
         is the login, and it lives in credentials.json rather than here.
         Changing it in one place and not the other would lock the mentor
         out of their own account. */
      const CLAIMS = [
        ['band', ['companyVerified']],
        ['company', ['companyVerified']],
        ['occupation', ['companyVerified']],
        ['revenue', ['revenueVerified']],
        ['linkedin', ['linkedinVerified']],
      ];
      for (const [field, flags] of CLAIMS) {
        if (incoming[field] === undefined) continue;
        if (String(incoming[field]) === String(mentors[i][field] ?? '')) continue;
        for (const flag of flags) {
          if (mentors[i][flag]) { incoming[flag] = false; revoked.push(flag); }
        }
      }
      revoked = [...new Set(revoked)];
      delete incoming.email;
    }

    const next = shapeMentor(incoming, mentors[i]);
    /* When the status moves, record when — a decision with no date on it is
       hard to audit later. Only an administrator can move it, so only that
       path can reach here with a changed status. */
    if (next.status !== mentors[i].status) next.decidedAt = Date.now();
    const wasAvailable = (mentors[i].availableUntil ?? 0) > Date.now();
    mentors[i] = next;
    saveMentors();

    /* Availability is the founder-facing half of the same promise. A mentor
       who has just gone free should appear free to anyone looking, without a
       reload. */
    if (revoked.length) {
      console.log(`  [MENTOR] ${next.name} (${next.id}) edited a verified claim — `
        + `re-checking ${revoked.join(', ')}`);
    }
    const nowAvailable = (next.availableUntil ?? 0) > Date.now();
    if (wasAvailable !== nowAvailable) {
      publish('availability', {
        mentorId: next.id,
        name: next.name,
        available: nowAvailable,
        until: next.availableUntil ?? 0,
        sessionMins: next.sessionMins,
      }, (c) => c.role === 'founder');
    }
    return json(res, 200, { mentor: next, ...(revoked.length ? { reverifying: revoked } : {}) });
  }

  /* ------------------------------------------------------------ meetings

     The list is the enumeration risk the security note warned about: it is
     every meeting on the box — chat, notes, uploaded decks — so it is behind a
     session. A mentor may list only their own, whatever ?mentorId= says; an
     administrator may list all. A founder has no session and never needs this:
     a founder acts on one meeting whose id they already hold, and that id is
     the capability for the participant routes below (which stay open, because
     a founder joining a room they were sent is the whole point). */
  if (path === '/api/meetings' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (!s) return json(res, 401, { error: 'sign in to list meetings' });
    closeStaleMeetings();
    if (s.role === 'mentor') {
      const mine = meetings.filter((m) => m.mentorId === s.sub);
      return json(res, 200, { meetings: await Promise.all(mine.map((m) => meetingFor(m, s))) });
    }
    if (s.role !== 'admin') return json(res, 403, { error: 'administrators only' });
    const wanted = url.searchParams.get('mentorId');
    const list = wanted ? meetings.filter((m) => m.mentorId === wanted) : meetings;
    return json(res, 200, { meetings: list });
  }

  /* ══════════════════════════════════════════════════════════════════════
     The instant-meeting API.

     Four routes, and the interesting thing about three of them is what they
     CANNOT do: /join, /end and /my-active contain no path to Google. Creating
     a room is reachable from exactly one place in this server — the founder's
     request, above — so "the mentor must never create a second meeting" is a
     property of the call graph rather than a rule somebody has to remember
     while editing.

     Every one of them answers 403 to somebody who is neither the founder nor
     the mentor named on the record. A guessed meeting id is not a way in.
     ══════════════════════════════════════════════════════════════════════ */

  /* What this user is currently in, or waiting on. The founder's page reads it
     on load, which is what makes a refresh mid-request pick the meeting back
     up rather than starting a second one. */
  /* The founder's button, under the name the integration spec gives it. The
     handler is the same function /api/instant/request reaches — one code path
     to a Google space, whichever door it was knocked on.

     Matched here, above the generic `/api/meetings/<id>` block, or that one
     would claim this path and go looking for a meeting called "instant". */
  if (path === '/api/meetings/instant' && req.method === 'POST') {
    return startInstantMeeting(req, res);
  }

  if (path === '/api/meetings/my-active' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (!s) return json(res, 401, { error: 'sign in' });
    await expireInstant();

    const live = meetings.filter((m) =>
      ['scheduled', 'live'].includes(m.status)
      && (s.role === 'admin'
        || (s.role === 'mentor' && m.mentorId === s.sub)
        || (s.role === 'founder' && m.founderId === s.sub)));

    /* Requests that have not been accepted yet are not meetings, but they are
       exactly what a founder is looking at while they wait — and what a mentor
       has to answer. Returned alongside, labelled, rather than blurred into
       the same list. */
    const pending = s.role === 'founder' ? await instant.mineFor(s.sub)
      : s.role === 'mentor' ? await instant.inboxFor(s.sub)
        : [];

    return json(res, 200, {
      meetings: await Promise.all(live.map((m) => meetingFor(m, s))),
      pending: pending.map(publicRequest),
    });
  }

  /* Join. Returns the URL that is already on the record — nothing is created,
     nothing is chosen, nothing is derived. Called by the mentor's Join button
     and by the founder's, and both get the identical string because both are
     reading one field of one row. */
  if (/^\/api\/meetings\/[^/]+\/join$/.test(path) && req.method === 'POST') {
    const s = sessionFromReq(req);
    const id = decodeURIComponent(path.split('/')[3]);
    const meeting = meetings.find((m) => m.id === id);
    if (!meeting) {
      return json(res, 404, {
        error: 'not_found',
        detail: 'No meeting exists at that link.',
      });
    }
    if (!participantOf(meeting, s)) {
      return json(res, 403, {
        error: 'forbidden',
        detail: 'This meeting belongs to a different account.',
      });
    }
    /* The mentor walks into a founder's room under the NDA, or not at all. */
    if (s?.role === 'mentor' && meeting.mentorId === s.sub) {
      if (await ndaGate(res, s.sub, security.roomScope(meeting.id))) return;
    }
    if (meeting.status === 'done' || meeting.status === 'cancelled') {
      return json(res, 409, {
        error: 'meeting_ended',
        detail: meeting.status === 'cancelled'
          ? 'This meeting was cancelled.'
          : 'This meeting has ended. Its notes and files are still in the workspace.',
        meeting: { id: meeting.id, status: meeting.status, endedAt: meeting.endedAt },
      });
    }

    const joinUrl = joinUrlFor(meeting);
    if (!joinUrl) {
      return json(res, 409, {
        error: 'no_video_yet',
        detail: 'No video link is on this meeting yet.',
        meeting: { id: meeting.id, status: meeting.status },
      });
    }

    /* First one through the door starts the clock, exactly as the room does. */
    const i2 = meetings.findIndex((m) => m.id === id);
    if (!meeting.startedAt) {
      meetings[i2] = shapeMeeting({ startedAt: Date.now(), status: 'live' }, meetings[i2]);
    }
    /* And it is an arrival, recorded here rather than waiting for the room's
       first heartbeat. This route is the strongest evidence the server has
       that somebody actually went into the call — it answered them with the
       video URL — and it is the evidence a payout will later rest on.

       A link-holding guest counts as the founder: they are the person on the
       other side of the mentor, whether or not they have an account. */
    const arriving = s?.role === 'mentor' && meetings[i2].mentorId === s.sub ? 'mentor' : 'founder';
    const seen = meetings[i2].attendance?.[arriving] ?? { firstAt: 0, lastAt: 0, msPresent: 0, joins: 0 };
    if (!seen.firstAt) {
      meetings[i2].attendance = {
        ...meetings[i2].attendance,
        [arriving]: { ...seen, firstAt: Date.now(), lastAt: Date.now(), joins: (seen.joins ?? 0) + 1 },
      };
    }
    saveMeetings();
    await security.record({
      actor: s ? { role: s.role, sub: s.sub, name: whoIs(s).name } : { role: 'guest', sub: '', name: 'Link holder' },
      action: 'meeting.joined',
      target: { kind: 'meeting', id, label: meeting.topic },
      founderId: meeting.founderId, mentorId: meeting.mentorId, ip: clientIp(req),
      once: 30 * 60_000,
    });
    console.log(`[MEET] join id=${id} as=${s?.role ?? 'link-holder'} url=${joinUrl}`);
    return json(res, 200, {
      success: true,
      meeting: {
        id: meeting.id,
        mentorId: meeting.mentorId,
        founderId: meeting.founderId,
        googleMeetUrl: meeting.googleMeetUrl,
        joinUrl,
        status: meeting.status,
      },
    });
  }

  /* End. Marks the record and nothing else — the Google room is left alone,
     because a founder pressing "end" in this product should not be able to
     hang up on a conversation the two of them are still having in the other
     tab. The workspace closes; the call is theirs. */
  if (/^\/api\/meetings\/[^/]+\/end$/.test(path) && req.method === 'POST') {
    const s = sessionFromReq(req);
    const id = decodeURIComponent(path.split('/')[3]);
    const i2 = meetings.findIndex((m) => m.id === id);
    if (i2 < 0) return json(res, 404, { error: 'not_found', detail: 'No meeting exists at that link.' });
    if (!participantOf(meetings[i2], s)) {
      return json(res, 403, { error: 'forbidden', detail: 'This meeting belongs to a different account.' });
    }
    if (meetings[i2].status === 'done') {
      return json(res, 200, { success: true, meeting: publicMeeting(meetings[i2]), alreadyEnded: true });
    }
    meetings[i2] = shapeMeeting({ status: 'done', endedAt: Date.now() }, meetings[i2]);
    saveMeetings();
    /* Both consoles are told, so the Join button disappears from the other
       side's screen without waiting for a poll. The record they get back has
       already had the URL taken off it. */
    publish('meeting-ended', { meetingId: id, at: meetings[i2].endedAt },
      (c) => c.sub === meetings[i2].mentorId || c.sub === meetings[i2].founderId);
    return json(res, 200, { success: true, meeting: publicMeeting(meetings[i2]) });
  }
  /* The participant routes — create, read one, patch one, append chat/files —
     are deliberately open. A founder has no account, so the thing that proves
     they belong in a meeting is that they hold its id, exactly the way an
     open meeting link works anywhere else. That only holds while the id is
     unguessable, so every place that mints one (the instant-meeting button,
     the booking flow, the mentor console) gives it a random component; a low
     entropy id an attacker makes up only ever names their own meeting. The
     enumeration that would expose everyone else's is the LIST route above,
     and that one is closed. */
  if (path === '/api/meetings' && req.method === 'POST') {
    let raw;
    try { raw = await readBody(req, 6_000_000); } catch (err) { return json(res, 400, { error: err.message }); }
    if (!raw || typeof raw !== 'object') return json(res, 400, { error: 'expected an object' });
    /* Whatever the caller claims about which booking paid for this, drop it.
       The only thing that may set it is the ticket actually spent below —
       otherwise a founder could name somebody else's payment and walk in on
       it. Stripped here rather than validated, because there is no version of
       this field arriving from a browser that is worth trusting. */
    delete raw.expertBookingId;
    /* Same reasoning: an identity a request asserts about itself is not an
       identity. Stripped, then set below from the session that is actually
       carrying this request. */
    delete raw.founderId;
    /* Upsert on id, so a room that opens twice does not create two meetings. */
    const existing = raw.id ? meetings.findIndex((m) => m.id === raw.id) : -1;
    if (existing >= 0) {
      const who = sessionFromReq(req);
      const room = meetings[existing];
      /* The same door rules as reading the room: an account that is not on
         it may not write to it, and the mentor on it writes under the NDA. */
      if ((who?.role === 'founder' && room.founderId && room.founderId !== who.sub)
          || (who?.role === 'mentor' && room.mentorId && room.mentorId !== who.sub)) {
        return json(res, 403, { error: 'not your meeting' });
      }
      if (await roomWriteBlocked(res, room, who)) return;
      /* Nobody re-points an existing room at a different mentor by naming one
         in the body — that was a way to hand a founder's room to a stranger. */
      if (who?.role !== 'admin') delete raw.mentorId;
      /* A console that could not read the brief sends it back empty; an empty
         string must not overwrite the founder's words. */
      for (const k of ['goal', 'founderEmail', 'founderCompany']) if (raw[k] === '') delete raw[k];
      meetings[existing] = shapeMeeting(raw, room);
      saveMeetings();
      return json(res, 200, { meeting: await meetingFor(meetings[existing], who) });
    }

    /* ── a room an instant request has reserved ───────────────────────────
       The request mints its meeting id when the founder asks, and the room is
       built when the MENTOR STARTS it. Creating it here first would be a way
       for the founder to be "in" a meeting the mentor has only confirmed — or
       not even that — so an id that belongs to an instant request is only
       ever created by the start route. */
    if (raw.id && String(raw.id).startsWith('mt-now-')) {
      const reserved = await instant.byMeetingId(String(raw.id));
      if (reserved && sessionFromReq(req)?.role !== 'admin') {
        return json(res, 409, {
          error: 'not_started',
          detail: reserved.status === 'accepted' && !reserved.startedAt
            ? 'The mentor has confirmed but not started this meeting yet. You can join as soon as they do.'
            : 'This meeting has not been started.',
        });
      }
    }

    /* ── the instant-meeting paywall ──────────────────────────────────────
       This route creates a room, and a room with a paid mentor in it IS the
       thing being sold. It was open, which was correct when every meeting was
       free — and became a hole the moment expert sessions started costing
       money: the Experts feature's "Start now" button posts here directly,
       never touching the booking route the paywall was watching, so a founder
       could walk into a ₹1,000 mentor's room for nothing.

       Two doors into one room have to want the same ticket.

       Left deliberately open, because none of it is the thing being sold:
         • upserting an EXISTING meeting — handled above; the room itself does
           this on every heartbeat, and gating it would break the call;
         • a mentor opening a room for their own booking, or their own instant
           meeting — they are the seller, not the buyer;
         • an administrator;
         • a free mentor, or a meeting naming no mentor at all — a founder who
           holds an unguessable room id is still a participant, which is the
           capability the product has always run on. */
    /* A NEW room needs a person behind it and a mentor in it. Both used to be
       optional, and the meeting page minted a fresh record for every bare
       /meeting visit — anonymous, mentor-less rooms that nobody could ever
       be in, each one a step towards MAX_MEETINGS. Every real creation path
       (a booking, an instant call, the mentor console) is signed in and names
       its mentor. */
    const creator = sessionFromReq(req);
    if (!creator) {
      return json(res, 401, { error: 'sign_in_required', detail: 'Sign in to open a meeting room.' });
    }
    if (creator.role !== 'admin' && !(raw.mentorId && mentors.some((m) => m.id === raw.mentorId))) {
      return json(res, 400, { error: 'mentor_required', detail: 'A meeting room has to name a mentor on ValWithProof.' });
    }
    if (meetings.length >= MAX_MEETINGS && !pruneMeetings()) {
      return json(res, 507, { error: 'too many meetings on file' });
    }

    const mentorForMeeting = raw.mentorId ? mentors.find((m) => m.id === raw.mentorId) : null;
    const isPaidMentor = mentorForMeeting?.priceMode === 'paid'
      && Number(mentorForMeeting.sessionPriceInr) > 0;

    if (isPaidMentor) {
      const s = sessionFromReq(req);
      const isTheMentor = s?.role === 'mentor' && s.sub === mentorForMeeting.id;
      const isAdmin = s?.role === 'admin';

      if (!isTheMentor && !isAdmin) {
        if (s?.role !== 'founder') {
          return json(res, 401, {
            error: 'sign_in_required',
            detail: 'Sign in as a founder to start a paid expert session.',
          });
        }
        /* Spend the ticket. One payment admits one session — the find and the
           consume happen in a single critical section, so a double-clicked
           Start now cannot open two rooms on one payment. */
        const claimed = await claimPaidBooking(s.sub, mentorForMeeting.id);
        if (!claimed) {
          const q = await quoteFor(mentorForMeeting, { sessionMins: raw.durationMin });
          return json(res, 402, paymentRequired(q, mentorForMeeting.id, { instant: true }));
        }
        raw.expertBookingId = claimed.id;
      }
    }

    /* Stamp the founder who is actually opening this room, and use their
       real name rather than whatever the Experts feature's single shared
       account.json says. That file names one person; the product now has
       many, and a room labelled with the wrong founder is exactly the
       "who is connected to whom" problem. */
    const opener = sessionFromReq(req);
    if (opener?.role === 'founder') {
      const me = founderById(opener.sub);
      raw.founderId = opener.sub;
      if (me?.name) raw.founderName = me.name;
      if (me?.email) raw.founderEmail = me.email;
    }

    /* A mentor opening a room names themselves, not somebody else. */
    if (opener?.role === 'mentor' && raw.mentorId && raw.mentorId !== opener.sub) {
      return json(res, 403, { error: 'not your meeting', detail: 'A mentor can only open rooms of their own.' });
    }

    const meeting = shapeMeeting(raw);
    meetings.push(meeting);
    saveMeetings();

    /* The moment that had no messenger. A mentor who said "I am free now"
       finds out somebody took them up on it while the founder is still
       reading the room, not ten seconds later if they happened to look. */
    publish('walk-in', {
      meetingId: meeting.id,
      mentorId: meeting.mentorId,
      founderName: meeting.founderName,
      founderCompany: meeting.founderCompany,
      topic: meeting.topic,
      goal: meeting.goal,
      durationMin: meeting.durationMin,
      priceInr: meeting.priceInr,
      at: Date.now(),
    }, (c) => c.role === 'mentor' && c.sub === meeting.mentorId);

    return json(res, 201, { meeting: await meetingFor(meeting, opener) });
  }
  if (path.startsWith('/api/meetings/')) {
    const rest = path.slice('/api/meetings/'.length).split('/');
    const id = decodeURIComponent(rest[0]);
    let i = meetings.findIndex((m) => m.id === id);

    /* Not on file — but it may still be a real meeting that nobody ever wrote
       down. See materializeFromExperts(): the Experts feature hands out room
       links for its own bookings, and until now the room they pointed at was
       never created. */
    if (i < 0 && req.method === 'GET' && rest.length === 1) {
      const made = await materializeFromExperts(id, sessionFromReq(req));
      if (made) i = meetings.findIndex((m) => m.id === id);
    }

    if (i < 0) {
      return json(res, 404, {
        error: 'unknown meeting',
        detail: 'No meeting exists at that link. If it came from a booking, the mentor has to open the room once before the link works.',
      });
    }

    /* Defence in depth. The list route is already closed and the booking
       filter above means one founder never SEES another's room link — this
       catches the case where they got hold of one anyway.

       Only a signed-in founder who is not the owner is refused. No session,
       a mentor, or an administrator all pass, because holding an unguessable
       link is what makes somebody a participant and that is how a founder
       joins a room a mentor sent them. */
    const asker = sessionFromReq(req);
    const room = meetings[i];
    /* A signed-in account may only open a room it is named on. Checked for
       BOTH roles now — a mentor could previously open any room in the
       product, which was the same hole the founder side already had closed.

       Anonymous callers still pass, deliberately: holding an unguessable link
       is what makes somebody a participant here, and it is how a founder
       joins a room a mentor sent them over WhatsApp. Closing that would break
       every "copy founder link" in the product. The link IS the credential;
       what this stops is a logged-in user wandering into somebody else's. */
    const wrongFounder = asker?.role === 'founder' && room.founderId && room.founderId !== asker.sub;
    const wrongMentor = asker?.role === 'mentor' && room.mentorId && room.mentorId !== asker.sub;
    if (wrongFounder || wrongMentor) {
      return json(res, 403, {
        error: 'not your meeting',
        detail: `This room belongs to a different ${wrongFounder ? 'founder' : 'mentor'} account.`,
      });
    }
    if (req.method === 'GET' && rest.length === 1) {
      const view = await meetingFor(meetings[i], asker);
      /* One line per person per visit, not per poll. */
      if (!view.redacted) {
        const opened = await security.record({
          actor: asker ? { role: asker.role, sub: asker.sub, name: whoIs(asker).name }
            : { role: 'guest', sub: '', name: 'Link holder' },
          action: 'meeting.opened',
          target: { kind: 'meeting', id: room.id, label: room.topic },
          founderId: room.founderId, mentorId: room.mentorId, ip: clientIp(req),
          once: 30 * 60_000,
        });
        if (opened) {
          console.log(`[MEETING] open  id=${room.id}  meet=${room.meetLink || '(mentor has set no link)'}  `
            + `mentor=${room.mentorId}  founder=${room.founderId || '(guest)'}  as=${asker?.role ?? 'link-holder'}`);
        }
      }
      return json(res, 200, { meeting: view });
    }

    /* Everything below writes to the room. */
    if (await roomWriteBlocked(res, room, asker)) return;

    /* Append-only sub-resources. A whole-record PATCH would drop whichever
       message or file the other side added between this window's last read
       and its write — the classic two-people-in-a-room lost update. */
    if (rest[1] === 'chat' && req.method === 'POST') {
      let raw;
      try { raw = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }
      const msg = shapeMessage({ ...raw, at: Date.now() });
      /* An attachment on its own is a message — see the note in threads.js. */
      if (!msg.text && !msg.files.length) return json(res, 400, { error: 'empty message' });
      meetings[i].chat = [...meetings[i].chat, msg].slice(-MAX_CHAT);
      saveMeetings();
      return json(res, 201, { message: msg, meeting: await meetingFor(meetings[i], asker) });
    }
    if (rest[1] === 'files' && req.method === 'POST') {
      let raw;
      try { raw = await readBody(req, 6_000_000); } catch (err) { return json(res, 400, { error: err.message }); }
      if (meetings[i].files.length >= MAX_FILES) return json(res, 507, { error: 'file limit reached' });
      if (num(raw.bytes) > MAX_FILE_BYTES) {
        return json(res, 413, { error: `files are limited to ${Math.round(MAX_FILE_BYTES / 1024 / 1024)} MB` });
      }
      const file = shapeFile({ ...raw, at: Date.now() });
      if (!file.data) return json(res, 400, { error: 'file has no contents' });
      meetings[i].files = [...meetings[i].files, file];
      saveMeetings();
      await security.record({
        actor: asker ? { role: asker.role, sub: asker.sub, name: whoIs(asker).name } : { role: 'guest', sub: '', name: 'Link holder' },
        action: 'meeting.file_shared',
        target: { kind: 'meeting', id: meetings[i].id, label: file.name },
        founderId: meetings[i].founderId, mentorId: meetings[i].mentorId, ip: clientIp(req),
      });
      return json(res, 201, { file, meeting: await meetingFor(meetings[i], asker) });
    }

    if (rest.length === 1 && (req.method === 'PATCH' || req.method === 'POST')) {
      let raw;
      try { raw = await readBody(req, 6_000_000); } catch (err) { return json(res, 400, { error: err.message }); }
      if (!raw || typeof raw !== 'object') return json(res, 400, { error: 'expected an object' });
      /* chat and files are append-only through their own routes; ignore them
         here so a stale PATCH cannot truncate either. */
      /* Renamed off `chat`/`files` because both are module imports at the top
         of this file now; a block-scoped shadow of an import reads like a bug
         even when it is not one. */
      const { chat: _chat, files: _files, id: _ignored, ...safe } = raw;
      /* Same as the upsert: the mentor on a room is not a field a participant
         can edit. */
      if (asker?.role !== 'admin') delete safe.mentorId;
      for (const k of ['goal', 'founderEmail', 'founderCompany']) if (safe[k] === '') delete safe[k];
      const before = meetings[i];
      meetings[i] = shapeMeeting(safe, meetings[i]);
      /* The one place attendance is written. Computed from the two records
         the server holds, not from anything in `safe`. */
      meetings[i].attendance = accrueAttendance(before, meetings[i]);
      saveMeetings();

      /* Presence is the only field in a meeting that the other person is
         actively waiting on. Sending the whole record on every heartbeat
         would be chatter; sending it when someone actually arrives or leaves
         is the difference between "waiting…" and "they're here". */
      const wasHere = (r) => Boolean(before.presence?.[r]?.here);
      const isHere = (r) => Boolean(meetings[i].presence?.[r]?.here);
      if (wasHere('mentor') !== isHere('mentor') || wasHere('founder') !== isHere('founder')) {
        publish('presence', {
          meetingId: meetings[i].id,
          mentorId: meetings[i].mentorId,
          presence: meetings[i].presence,
        }, (c) => (c.role === 'mentor' && c.sub === meetings[i].mentorId)
               || (c.role === 'founder' && c.sub === meetings[i].founderId));

        /* And the part the live event alone could never do: tell the person
           who is NOT looking at this page.

           The publish above reaches an open socket. That is the whole of what
           it can do, and it is not enough for this event — the entire reason
           somebody needs to know their mentor has arrived is that they are
           somewhere else. A founder in another tab, a mentor with the console
           minimised: both are exactly the audience the SSE bus cannot reach,
           and both lose the meeting by not being told.

           So this goes through the bell, which is stored, counted and rings.
           Awaited deliberately — see announceArrival for why the response is
           worth holding for it. */
        await announceArrival(before, meetings[i]);
      }
      return json(res, 200, { meeting: await meetingFor(meetings[i], asker) });
    }
    return json(res, 405, { error: 'method not allowed' });
  }


  /* ═══════════════════════════════════════════════════════════ investors ══
     The third role's routes: applying, being decided about, and asking a
     founder for an introduction.

     Every one of them is deliberately dull, because the interesting decisions
     were already made in `gateway/investors.js` — who may see whom, who has
     to say yes, and what a "no" means. These are the doors on that. */


  /* ═══════════════════════════════════════════════════ Supabase sign-in ══
     Trading a Supabase access token for a session of this product's own.

     One route, three ways in — email and password, Google, a phone number —
     because all three end the same way: Supabase hands the browser an access
     token, and the browser hands it here. What happened before that is
     Supabase's problem, which is the entire point of using it.

     See gateway/supabase.js for why the token is checked by ASKING Supabase
     rather than by verifying its signature locally, and for the rule that
     an unconfirmed email address is not an identity. */

  if (path === '/api/auth/supabase/config' && req.method === 'GET') {
    /* The anon key is meant to be public — it ships in every Supabase client
       on the web. Served from here rather than baked into four HTML documents
       so a deployment is one environment variable, and so a fork with no
       project renders a page that says so instead of one pointing at
       somebody else's. */
    return json(res, 200, supabase.publicConfig());
  }

  if (path === '/api/auth/supabase' && req.method === 'POST') {
    const ip = clientIp(req);
    if (throttled(ip)) return json(res, 429, { error: 'too many attempts — wait a minute and try again' });

    if (!supabase.enabled()) {
      return json(res, 501, {
        error: 'Supabase sign-in is not configured',
        detail: 'Set SUPABASE_URL and SUPABASE_ANON_KEY. Password sign-in works either way.',
      });
    }

    let raw;
    try { raw = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }
    const role = String(raw?.role ?? 'founder');
    if (!ACCOUNT_KINDS.includes(role)) {
      return json(res, 400, { error: `role must be one of ${ACCOUNT_KINDS.join(', ')}` });
    }

    const check = await supabase.verifyAccessToken(raw?.accessToken);
    if (!check.ok) {
      /* A provider that could not be reached is not a failed credential, and
         throttling it would punish somebody for an outage they did not cause.
         Only a rejected TOKEN counts against the brake. */
      if (check.status === 401) noteFail(ip);
      return json(res, check.status === 401 ? 401 : 503, {
        error: check.error,
        detail: check.status === 401
          ? 'Sign in with Supabase again, or use a password.'
          : 'This is on our side, not yours. A password sign-in still works.',
      });
    }
    clearFail(ip);

    const who = supabase.identityOf(check.user);

    /* ── nothing confirmed, nothing doing ──────────────────────────────
       An unconfirmed email or phone number is not an identity — anybody can
       type an address into a sign-up form. `identityOf` already refuses to
       MATCH on one; this refuses to create on one too, and the second half
       matters as much as the first.

       Without it, somebody signing up as an address they do not own gets a
       new account under it. That is a landmine rather than a breach: the
       real owner arrives later, finds the address taken, and there is no
       merge flow in this product to untangle them.

       And the wording is the same sentence whichever it was. Saying "an
       account with that email already exists" would be true, helpful, and an
       oracle — anybody could learn which addresses are registered here by
       pointing an unconfirmed Supabase sign-up at them one at a time. What
       an unconfirmed address gets told is what it needs to do, and nothing
       about who else is on this platform. */
    if (!who.email && !who.phone) {
      return json(res, 403, {
        error: 'confirm your email or phone number first',
        detail: 'Supabase has not confirmed that contact yet. Open the link or the code it sent you, then sign in again.',
      });
    }

    /* ── find the account, in the order that cannot be spoofed ──────────
       1. the Supabase id, for anybody who has signed in this way before
       2. a CONFIRMED email
       3. a CONFIRMED phone number
       Anything unconfirmed matches nothing — see identityOf(). */
    let found = credBySupabase(role, who.supabaseId)
      || (who.email ? credByEmail(role, who.email) : null)
      || (who.phone ? credByPhone(role, who.phone) : null);

    /* An existing local account that this identity is allowed to claim but
       has not been attached to yet. Attaching happens here, once. */
    if (found && !found.cred.supabaseId) {
      const link = linkSupabase(role, found.cred[role === 'mentor' ? 'mentorId'
        : role === 'founder' ? 'founderId' : 'investorId'],
      { supabaseId: who.supabaseId, phone: who.phone });
      if (!link.ok) return json(res, 409, { error: link.error });
    }

    /* ── or make one ───────────────────────────────────────────────────
       A founder becomes a working account immediately; a mentor or an
       investor becomes a pending application, because signing in with Google
       proves an email address and proves nothing whatsoever about being an
       operator or running a fund. The verification queue is untouched by
       this route, which is the point. */
    let subject = null;
    let created = false;

    if (found) {
      subject = found.cred[role === 'mentor' ? 'mentorId'
        : role === 'founder' ? 'founderId' : 'investorId'];
    } else {
      created = true;
      const displayName = who.name
        || (who.unverifiedEmail ? who.unverifiedEmail.split('@')[0] : '')
        || 'New user';

      if (role === 'founder') {
        subject = mkid('f');
      } else if (role === 'mentor') {
        if (mentors.length >= MAX_MENTORS) return json(res, 507, { error: 'registry is full' });
        const mentor = shapeMentor({
          onboarding: 'required',
          name: displayName,
          email: who.unverifiedEmail,
          phone: who.unverifiedPhone,
          photo: who.avatar,
          status: 'pending',
          idVerified: false, linkedinVerified: false, companyVerified: false, revenueVerified: false,
        });
        mentors.push(mentor);
        saveMentors();
        subject = mentor.id;
      } else {
        const made = await investors.create({
          name: displayName,
          email: who.unverifiedEmail,
          phone: who.unverifiedPhone,
        });
        if (made?.error) return json(res, 507, { error: made.error });
        subject = made.investor.id;
      }

      const cred = await createSupabaseCred(role, subject, {
        supabaseId: who.supabaseId,
        email: who.unverifiedEmail,
        phone: who.unverifiedPhone,
        name: displayName,
      });
      if (!cred.ok) return json(res, 409, { error: cred.error });
    }

    /* Locked is checked here for the same reason it is checked after a
       password: an administrator switching somebody off must not be
       walked around by signing in through a different door. */
    const locked = lockedAnswer(role, subject);
    if (locked) return json(res, 423, locked);

    const s = await createSession(role, subject, who.name);
    setSessionCookie(res, s, secureFor(req));
    console.log(`[SUPABASE] ${created ? 'created' : 'signed in'} ${role} ${subject}`
      + ` via ${who.provider}${who.email ? ` <${who.email}>` : ''}`);

    /* The same body each password route answers with, so the pages that read
       it do not need a second shape. */
    if (role === 'founder') {
      return json(res, created ? 201 : 200, {
        role: 'founder', created, provider: who.provider, founder: founderById(subject),
      });
    }
    if (role === 'mentor') {
      return json(res, created ? 201 : 200, {
        role: 'mentor', created, provider: who.provider,
        mentor: mentors.find((m) => m.id === subject) ?? null,
      });
    }
    return json(res, created ? 201 : 200, {
      role: 'investor', created, provider: who.provider,
      investor: investors.selfInvestor(await investors.byId(subject)),
    });
  }

  if (path === '/api/auth/investor/register' && req.method === 'POST') {
    const ip = clientIp(req);
    if (throttled(ip)) return json(res, 429, { error: 'too many attempts — wait a minute and try again' });
    let raw;
    try { raw = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }
    if (!raw || typeof raw !== 'object') return json(res, 400, { error: 'expected an object' });
    const email = String(raw.email ?? '').trim().toLowerCase();
    const pw = String(raw.password ?? raw.pw ?? '');
    if (!/^\S+@\S+\.\S+$/.test(email)) return json(res, 400, { error: 'a valid email is required' });
    if (pw.length < 8) return json(res, 400, { error: 'password must be at least 8 characters' });
    if (getInvestorCred(email)) {
      return json(res, 409, { error: 'an account with that email already exists — sign in instead' });
    }
    if (investorCount() >= 2000) return json(res, 507, { error: 'registration is closed' });

    const made = await investors.create({ ...raw, email });
    if (made?.error) return json(res, 507, { error: made.error });
    const iv = made.investor;
    await putInvestorCred(email, iv.id, pw);
    const s = await createSession('investor', iv.id, iv.name);
    setSessionCookie(res, s, secureFor(req));
    return json(res, 201, { role: 'investor', investor: investors.selfInvestor(iv) });
  }

  if (path === '/api/auth/investor/login' && req.method === 'POST') {
    const ip = clientIp(req);
    if (throttled(ip)) return json(res, 429, { error: 'too many attempts — wait a minute and try again' });
    let raw;
    try { raw = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }
    const email = String(raw?.email ?? '').trim().toLowerCase();
    const pw = String(raw?.password ?? raw?.pw ?? '');
    const keys = attemptKeys(req, 'investor', email);
    if (throttled(keys)) return json(res, 429, { error: 'too many attempts — wait a minute and try again' });
    const cred = getInvestorCred(email);
    /* Hash either way — a wrong email and a wrong password cost the same, so
       this route is not a "which addresses are registered" oracle. */
    const good = cred ? await verifyPassword(pw, cred.pass) : await burnTime(pw);
    if (!cred || !good) { noteFail(keys); return json(res, 401, { error: 'wrong email or password' }); }
    clearFail(keys);
    const iv = await investors.byId(cred.investorId);
    if (!iv) return json(res, 410, { error: 'your application is no longer on file' });
    const locked = lockedAnswer('investor', iv.id);
    if (locked) return json(res, 423, locked);
    const s = await createSession('investor', iv.id, iv.name);
    setSessionCookie(res, s, secureFor(req));
    return json(res, 200, { role: 'investor', investor: investors.selfInvestor(iv) });
  }

  /* Who am I, and where does my application stand. The investor console polls
     this — a decision made in the admin queue shows up without a reload. */
  if (path === '/api/investors/me' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (s?.role !== 'investor') return json(res, s ? 403 : 401, { error: 'investors only' });
    const iv = await investors.byId(s.sub);
    if (!iv) return json(res, 410, { error: 'your application is no longer on file' });
    return json(res, 200, {
      investor: investors.selfInvestor(iv),
      waiting: await investors.pendingFor('investor', s.sub),
    });
  }

  if (path === '/api/investors/me' && req.method === 'PATCH') {
    const s = sessionFromReq(req);
    if (s?.role !== 'investor') return json(res, s ? 403 : 401, { error: 'investors only' });
    let raw;
    try { raw = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }
    /* `by: 'self'` is what strips status, the verification flags and the
        administrator's note — inside the module, so no future route has to
        remember to do it here. */
    const next = await investors.update(s.sub, raw, 'self');
    if (!next) return json(res, 404, { error: 'unknown investor' });
    return json(res, 200, { investor: investors.selfInvestor(next) });
  }

  /* The registry. An administrator sees everyone; a founder sees the verified
     ones, because an investor who has not been checked is not somebody this
     product is willing to introduce. Nobody else gets a list at all. */
  if (path === '/api/investors' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (s?.role === 'admin') {
      return json(res, 200, { investors: await investors.all(), counts: await investors.count() });
    }
    if (s?.role === 'founder' || s?.role === 'investor') {
      return json(res, 200, { investors: (await investors.verified()).map(investors.publicInvestor) });
    }
    return json(res, 401, { error: 'sign in' });
  }

  if (/^\/api\/investors\/[^/]+$/.test(path) && (req.method === 'PATCH' || req.method === 'DELETE')) {
    const s = sessionFromReq(req);
    if (s?.role !== 'admin') return json(res, s ? 403 : 401, { error: 'administrator sign-in required' });
    const id = decodeURIComponent(path.split('/')[3]);

    if (req.method === 'DELETE') {
      const gone = await investors.remove(id);
      if (!gone) return json(res, 404, { error: 'unknown investor' });
      removeInvestorCred(id);
      return json(res, 200, { removed: true });
    }

    let raw;
    try { raw = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }
    const before = await investors.byId(id);
    if (!before) return json(res, 404, { error: 'unknown investor' });
    const next = await investors.update(id, raw, 'admin');

    /* A decision is news. Told through the bell rather than only appearing in
       the console on the next poll, because an investor who applied on Monday
       is not sitting on the page waiting for Thursday. */
    if (next && next.status !== before.status && next.status !== 'pending') {
      await notify({
        role: 'investor',
        sub: id,
        kind: next.status === 'active' ? 'account-unlocked' : 'account-locked',
        title: next.status === 'active' ? 'Your investor account is verified' : 'Your application was not accepted',
        body: next.status === 'active'
          ? 'You can now browse founders and request introductions.'
          : 'An administrator reviewed your application. Contact support if you think this is wrong.',
        href: '/investor',
        dedupeKey: `investor-status:${id}`,
      });
    }
    return json(res, 200, { investor: next });
  }

  /* ── introductions ──────────────────────────────────────────────────── */

  /* Who an investor may ask. Founders with a profile worth reading — a card
     with nothing on it is not a founder anybody can decide about, and showing
     it wastes both people's time. Verified investors only: this list is the
     thing an unverified account is being kept away from. */
  if (path === '/api/investors/founders' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (s?.role !== 'investor') return json(res, s ? 403 : 401, { error: 'investors only' });
    const me = await investors.byId(s.sub);
    if (me?.status !== 'active') {
      return json(res, 403, {
        error: 'not verified yet',
        detail: 'An administrator has to verify your account before you can see founders.',
      });
    }
    const accounts = listFounders();
    const profiles = await founders.all();
    const mine = await investors.introsFor('investor', s.sub);
    const askedAbout = new Map(mine.map((x) => [x.founderId, x]));

    const rows = [];
    for (const acct of accounts) {
      const profile = profiles[acct.founderId];
      /* No profile, nothing to show. Not an error and not a placeholder card:
         a founder who has not filled anything in has not opted into being
         looked at by investors. */
      if (!profile) continue;
      const { pct } = founders.completeness(profile);
      if (pct < 40) continue;
      const intro = askedAbout.get(acct.founderId);
      rows.push({
        founderId: acct.founderId,
        name: acct.name,
        profile: founders.publicProfile(profile, { name: acct.name }),
        completeness: pct,
        intro: intro ? { id: intro.id, status: intro.status, at: intro.at } : null,
      });
    }
    rows.sort((a, b) => (b.profile?.updatedAt ?? 0) - (a.profile?.updatedAt ?? 0));
    return json(res, 200, { founders: rows });
  }

  if (path === '/api/intros' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (s?.role === 'admin') return json(res, 200, { intros: await investors.allIntros() });
    if (s?.role !== 'investor' && s?.role !== 'founder') return json(res, 401, { error: 'sign in' });
    return json(res, 200, {
      intros: await investors.introsFor(s.role, s.sub),
      waiting: await investors.pendingFor(s.role, s.sub),
    });
  }

  if (path === '/api/intros' && req.method === 'POST') {
    const s = sessionFromReq(req);
    if (s?.role !== 'investor') return json(res, s ? 403 : 401, { error: 'investors only' });
    const me = await investors.byId(s.sub);
    if (me?.status !== 'active') {
      return json(res, 403, { error: 'an administrator has to verify your account first' });
    }
    let raw;
    try { raw = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }
    const founderId = str(raw?.founderId, 60);
    const pitch = str(raw?.pitch, 1200);
    if (!founderId) return json(res, 400, { error: 'which founder?' });
    /* Required. An introduction request with no reason is a cold email with
       extra steps, and the founder deciding deserves something to decide on. */
    if (pitch.length < 20) {
      return json(res, 400, { error: 'say why you want the introduction — at least a sentence' });
    }
    const target = listFounders().find((f) => f.founderId === founderId);
    if (!target) return json(res, 404, { error: 'unknown founder' });

    const may = await investors.mayRequest(s.sub, founderId);
    if (!may.ok) return json(res, 409, { error: may.reason });

    const profile = await founders.get(founderId);
    const made = await investors.requestIntro({
      investorId: s.sub,
      founderId,
      investorName: me.name,
      investorFirm: me.firm,
      founderName: target.name,
      founderCompany: profile?.company ?? '',
      pitch,
    });
    if (made?.error) return json(res, 400, { error: made.error });
    await investors.update(s.sub, { introsSent: (me.introsSent ?? 0) + 1 }, 'admin');

    await notify({
      role: 'founder',
      sub: founderId,
      kind: 'investor-intro',
      title: `${me.firm ? `${me.name} · ${me.firm}` : me.name} wants an introduction`,
      body: pitch.slice(0, 180),
      href: '/app/intros',
      meta: { introId: made.intro.id, investorId: s.sub },
      dedupeKey: `intro:${made.intro.id}`,
    });
    publish('intro-request', { intro: made.intro },
      (c) => c.role === 'founder' && c.sub === founderId);

    return json(res, 201, { intro: made.intro });
  }

  if (/^\/api\/intros\/[^/]+\/(accept|decline|withdraw|read|messages)$/.test(path)
      && req.method === 'POST') {
    const s = sessionFromReq(req);
    if (s?.role !== 'investor' && s?.role !== 'founder') return json(res, 401, { error: 'sign in' });
    const parts = path.split('/');
    const id = decodeURIComponent(parts[3]);
    const verb = parts[4];

    if (verb === 'read') {
      await investors.markIntroRead(id, s.role, s.sub);
      return json(res, 200, { ok: true });
    }

    if (verb === 'withdraw') {
      if (s.role !== 'investor') return json(res, 403, { error: 'only the investor can withdraw' });
      const out = await investors.withdrawIntro(id, s.sub);
      if (out?.error) return json(res, 409, { error: out.error });
      return json(res, 200, { intro: out.intro });
    }

    if (verb === 'accept' || verb === 'decline') {
      if (s.role !== 'founder') return json(res, 403, { error: 'only the founder can answer' });
      const out = await investors.answerIntro(id, s.sub, verb === 'accept');
      if (out?.error) return json(res, out.error === 'unknown introduction' ? 404 : 409, { error: out.error });
      const intro = out.intro;
      await notify({
        role: 'investor',
        sub: intro.investorId,
        kind: 'investor-intro',
        title: verb === 'accept'
          ? `${intro.founderName || 'The founder'} accepted your introduction`
          : `${intro.founderName || 'The founder'} declined for now`,
        body: verb === 'accept'
          ? 'You can message them directly from your investor console.'
          : 'You can ask again in thirty days.',
        href: '/investor',
        meta: { introId: intro.id },
        dedupeKey: `intro:${intro.id}`,
      });
      publish('intro-answer', { intro },
        (c) => c.role === 'investor' && c.sub === intro.investorId);
      return json(res, 200, { intro });
    }

    /* messages */
    let raw;
    try { raw = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }
    const out = await investors.postIntroMessage(id, s.role, s.sub, raw?.text);
    if (out?.error) return json(res, out.error === 'unknown introduction' ? 404 : 409, { error: out.error });
    const other = s.role === 'investor'
      ? { role: 'founder', sub: out.intro.founderId }
      : { role: 'investor', sub: out.intro.investorId };
    await notify({
      ...other,
      kind: 'message',
      title: s.role === 'investor'
        ? `${out.intro.investorName || 'An investor'} replied`
        : `${out.intro.founderName || 'The founder'} replied`,
      body: out.message.text.slice(0, 180),
      href: s.role === 'investor' ? '/app/intros' : '/investor',
      meta: { introId: out.intro.id },
      dedupeKey: `intro-msg:${out.intro.id}`,
    });
    publish('intro-message', { introId: out.intro.id, message: out.message },
      (c) => (c.role === other.role && c.sub === other.sub));
    return json(res, 201, { message: out.message, intro: out.intro });
  }

  /* ═══════════════════════════════════════════ admin: registered ideas ══
     GET /api/admin/pitches — every idea founders registered through
     Investor Pitch (2 Oct 2026), newest first, with the founder who
     registered it and the mobile number they gave on the form. Read-only.
     The engine keeps pitches in one shared list; the owner comes from the
     claim the gateway records on the way in (security.claimPitch). */
  if (path === '/api/admin/pitches' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (s?.role !== 'admin') return json(res, s ? 403 : 401, { error: 'administrators only' });
    const port = PROXY.find((p) => p.prefix === '/f/experts')?.port;
    let rows = [];
    try {
      const r = await fetch(`http://127.0.0.1:${port}/api/pitches`, { signal: AbortSignal.timeout(5000) });
      if (!r.ok) return json(res, 502, { error: 'the Experts engine answered ' + r.status });
      rows = await r.json();
    } catch (err) {
      return json(res, 502, { error: 'the Experts engine is not reachable' });
    }
    const owners = await security.pitchOwners().catch(() => ({}));
    const pitches = (Array.isArray(rows) ? rows : []).map((p) => {
      const fid = owners[p.id] ?? null;
      const f = fid ? founderById(fid) : null;
      return {
        id: p.id, createdAt: p.createdAt ?? null, status: p.status ?? 'In review',
        name: p.name ?? '', line1: p.line1 ?? '', line2: p.line2 ?? '',
        stage: p.stage ?? '', sector: p.sector ?? '', ask: p.ask ?? '', equity: p.equity ?? '',
        customers: p.customers ?? '', mrr: p.mrr ?? '', geo: p.geo ?? '',
        phone: p.phone ?? '', file: p.file?.name ? { name: p.file.name, size: p.file.size ?? '' } : null,
        founderId: fid, founderName: f?.name ?? null, founderEmail: f?.email ?? null,
      };
    }).sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')));
    res.setHeader('cache-control', 'no-store');
    return json(res, 200, { pitches });
  }

  /* ═════════════════════════════════════════════════════ admin: accounts ══
     Lock, unlock, and add a profile — for all three kinds of account, through
     one set of routes rather than three.

     `/api/admin/accounts/...` sits ABOVE the money dispatcher below, which
     also owns `/api/admin/`. Order matters here and nowhere else in this
     file: the money module answers `false` for a path it does not recognise,
     so putting these first costs nothing and putting them second would work
     by accident rather than by design. */

  /* ── trust & safety ─────────────────────────────────────────────────────
     Above the accounts routes and the money dispatcher, both of which also
     answer under /api/admin/. See gateway/security.js. */
  if (path.startsWith('/api/security/') || path === '/api/admin/security'
      || path.startsWith('/api/admin/security/')) {
    if (await security.handleSecurity(req, res, url, path, securityCtx(req))) return;
  }

  if (path.startsWith('/api/admin/accounts')) {
    const s = sessionFromReq(req);
    if (s?.role !== 'admin') return json(res, s ? 403 : 401, { error: 'administrator sign-in required' });
    const rest = path.slice('/api/admin/accounts'.length).replace(/^\//, '');
    const parts = rest ? rest.split('/') : [];

    /* Everybody, with their lock state folded in.

       Three lists in one answer rather than three routes, because the console
       that reads this shows a single "accounts" view and a UI that has to
       fire three requests to paint one screen paints it in three stages. */
    if (parts.length === 0 && req.method === 'GET') {
      const withLock = (kind) => (row, sub) => ({ ...row, ...lockStateOf(kind, sub) });

      const founderRows = listFounders().map((f) => withLock('founder')(f, f.founderId));
      const mentorRows = mentors.map((m) => withLock('mentor')({
        id: m.id, name: m.name, email: m.email, status: m.status,
        company: m.company, appliedAt: m.appliedAt, decidedAt: m.decidedAt,
        priceMode: m.priceMode, sessionPriceInr: m.sessionPriceInr,
        sessions: m.sessions, meetLink: Boolean(m.meetLink),
        /* Whether they have a credential at all. A mentor row seeded before
           accounts existed cannot be locked, and a lock button that silently
           does nothing is worse than one that is not offered. */
        hasAccount: Boolean(credBySub('mentor', m.id)),
      }, m.id));
      const investorRows = (await investors.all()).map((i) => withLock('investor')({
        id: i.id, name: i.name, email: i.email, status: i.status,
        firm: i.firm, type: i.type, appliedAt: i.appliedAt, decidedAt: i.decidedAt,
        introsSent: i.introsSent,
        hasAccount: Boolean(credBySub('investor', i.id)),
      }, i.id));

      return json(res, 200, {
        founders: founderRows,
        mentors: mentorRows,
        investors: investorRows,
        counts: {
          founders: founderRows.length,
          foundersLocked: founderRows.filter((f) => f.locked).length,
          mentors: mentorRows.length,
          mentorsPending: mentorRows.filter((m) => m.status === 'pending').length,
          mentorsLocked: mentorRows.filter((m) => m.locked).length,
          investors: investorRows.length,
          investorsPending: investorRows.filter((i) => i.status === 'pending').length,
          investorsLocked: investorRows.filter((i) => i.locked).length,
        },
      });
    }

    /* POST /api/admin/accounts/:kind/:id/lock   { reason }
       POST /api/admin/accounts/:kind/:id/unlock                        */
    if (parts.length === 3 && req.method === 'POST'
        && (parts[2] === 'lock' || parts[2] === 'unlock')) {
      const [kind, rawId, verb] = parts;
      if (!ACCOUNT_KINDS.includes(kind)) {
        return json(res, 400, { error: `kind must be one of ${ACCOUNT_KINDS.join(', ')}` });
      }
      const id = decodeURIComponent(rawId);
      let body = {};
      try { body = (await readBody(req)) ?? {}; } catch { /* a lock needs no body */ }

      const out = setLock(kind, id, {
        locked: verb === 'lock',
        by: s.sub,
        reason: str(body.reason, 240),
      });
      if (!out) {
        return json(res, 404, {
          error: 'no account to lock',
          detail: `There is no ${kind} credential for ${id}. A profile with no sign-in cannot be locked out of one.`,
        });
      }

      console.log(`[ADMIN] ${verb} ${kind} ${id} by ${s.sub}`
        + `${out.sessionsDropped ? ` — ${out.sessionsDropped} session(s) ended` : ''}`
        + `${body.reason ? ` — ${str(body.reason, 120)}` : ''}`);

      /* Told, both ways. A person who was locked out finds this waiting when
         they are let back in, which is the moment it is worth reading. */
      await notify({
        role: kind,
        sub: id,
        kind: verb === 'lock' ? 'account-locked' : 'account-unlocked',
        title: verb === 'lock' ? 'Your account was locked' : 'Your account was restored',
        body: verb === 'lock'
          ? (str(body.reason, 180) || 'An administrator locked this account. Contact support to have it reviewed.')
          : 'An administrator has restored your access. You can sign in again.',
        href: kind === 'mentor' ? '/mentor' : kind === 'investor' ? '/investor' : '/app',
        dedupeKey: `account-lock:${kind}:${id}`,
      });

      return json(res, 200, { kind, id, ...out, ...lockStateOf(kind, id) });
    }

    /* POST /api/admin/accounts/:kind   — add a profile.

       What this creates differs by kind, and the difference is the product's
       own rule rather than a limitation:

         founder   a full account. Nothing about a founder needs approval, so
                   an administrator adding one is adding a working sign-in,
                   and the generated password is returned ONCE to be handed
                   over. It is never stored in plaintext and cannot be read
                   back — an administrator who loses it sends a reset.
         mentor    an application, pending. An administrator entering somebody
                   they know still does not get to skip verification: the
                   whole promise a founder is relying on is that a verified
                   badge means somebody checked, and an admin-created mentor
                   who arrives pre-verified makes that badge mean "somebody
                   typed this in".
         investor  the same, for the same reason. */
    if (parts.length === 1 && req.method === 'POST') {
      const kind = parts[0];
      if (!ACCOUNT_KINDS.includes(kind)) {
        return json(res, 400, { error: `kind must be one of ${ACCOUNT_KINDS.join(', ')}` });
      }
      let raw;
      try { raw = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }
      if (!raw || typeof raw !== 'object') return json(res, 400, { error: 'expected an object' });
      const email = String(raw.email ?? '').trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(email)) return json(res, 400, { error: 'a valid email is required' });

      if (kind === 'founder') {
        const made = await createFounderAccount({ email, name: str(raw.name, 80) });
        if (!made.ok) return json(res, 409, { error: made.error });
        if (raw.profile && typeof raw.profile === 'object') {
          await founders.save(made.founderId, raw.profile);
        }
        console.log(`[ADMIN] created founder ${made.founderId} <${email}> by ${s.sub}`);
        return json(res, 201, {
          kind, id: made.founderId, email,
          /* Once. See createFounderAccount. */
          password: made.password,
          note: 'Give this password to the founder — it is not stored and cannot be shown again.',
        });
      }

      if (kind === 'mentor') {
        if (getMentorCred(email)) return json(res, 409, { error: 'an account with that email already exists' });
        if (mentors.length >= MAX_MENTORS) return json(res, 507, { error: 'registry is full' });
        const mentor = shapeMentor({
          ...raw, id: undefined, status: 'pending',
          idVerified: false, linkedinVerified: false, companyVerified: false, revenueVerified: false,
          onboarding: 'required',
        });
        mentors.push(mentor);
        saveMentors();
        let password = '';
        /* An administrator may add a mentor as a record only — somebody they
           are chasing, who has not agreed to anything yet. `withAccount`
           makes it a sign-in as well. Two different acts, one form. */
        if (raw.withAccount) {
          password = randomHandoverPassword();
          await putMentorCred(email, mentor.id, password);
        }
        console.log(`[ADMIN] created mentor ${mentor.id} <${email}> by ${s.sub}`
          + `${password ? ' with a sign-in' : ' (record only)'}`);
        return json(res, 201, {
          kind, id: mentor.id, mentor, ...(password ? { password } : {}),
          note: password
            ? 'Give this password to the mentor — it is not stored and cannot be shown again. They still land pending until you verify them.'
            : 'Added as a pending application with no sign-in. They can register with this email themselves.',
        });
      }

      /* investor */
      if (getInvestorCred(email)) return json(res, 409, { error: 'an account with that email already exists' });
      const made = await investors.create({ ...raw, email });
      if (made?.error) return json(res, 507, { error: made.error });
      let password = '';
      if (raw.withAccount) {
        password = randomHandoverPassword();
        await putInvestorCred(email, made.investor.id, password);
      }
      console.log(`[ADMIN] created investor ${made.investor.id} <${email}> by ${s.sub}`
        + `${password ? ' with a sign-in' : ' (record only)'}`);
      return json(res, 201, {
        kind, id: made.investor.id, investor: made.investor, ...(password ? { password } : {}),
        note: password
          ? 'Give this password to the investor — it is not stored and cannot be shown again. They still land pending until you verify them.'
          : 'Added as a pending application with no sign-in.',
      });
    }

    return json(res, 404, { error: 'no such admin accounts route' });
  }

  /* ───────────────────────────────────────────────────────────── money ──
     Expert bookings, payments and the admin price list. One dispatcher
     rather than forty more branches in this file; it answers with `true`
     when the path was its own and `false` when it was not, so everything
     below still gets its turn. */
  /* ── the terms ─────────────────────────────────────────────────────────
     Mounted before the money routes, because the founder half of it gates a
     payment and the mentor half gates a console — and both of those live
     downstream of here. Same dispatcher shape as the money module: it
     answers `true` when the path was its own. */
  if (path.startsWith('/api/terms')) {
    const handled = await handleTerms(req, res, url, path, {
      json, readBody, session: sessionFromReq(req), clientIp,
    });
    if (handled) return;
  }

  if (path.startsWith('/api/expert/')
      || path.startsWith('/api/payments/') || path.startsWith('/api/payout/')
      /* The plural is the admin's payout queue, and it is deliberately not
         under /api/payout/ — that prefix is the MENTOR's own setup, and a
         route whose answer is every mentor's money should not sit one
         character away from the routes a mentor may call. */
      || path.startsWith('/api/payouts/')
      || path.startsWith('/api/admin/')) {
    /* The administrator's read-only console routes go first: they claim
       exact paths, and the money layer claims the whole `/api/admin/` prefix
       after them. Read-only on purpose — everything that CHANGES something
       has a route of its own, written next to the rule it enforces. */
    const seen = await handleAdminConsole(req, res, url, path, {
      json,
      session: sessionFromReq(req),
      mentors,
      meetings,
      founderAccounts: listFounders(),
      profileFor: async (fid) => founders.publicProfile(await founders.get(fid)),
      /* Trimmed here rather than in admin.js: what a thread or a ticket is
         belongs to the module that owns it, and the console needs the shape
         of the conversation rather than its contents. A message a founder
         sent a mentor is not an operator's to read off a list. */
      threadsFor: (fid) => chat.mine({ role: 'founder', sub: fid }).map((t) => ({
        id: t.id, mentorId: t.mentorId, updatedAt: t.updatedAt,
        messages: Array.isArray(t.messages) ? t.messages.length : 0,
      })),
      supportFor: (sub) => support.mine({ role: 'founder', sub }).map((t) => ({
        id: t.id, ref: t.ref, subject: t.subject, topic: t.topic,
        status: t.status, createdAt: t.createdAt, updatedAt: t.updatedAt,
      })),
      supportCounts: () => support.queueCounts(),
      investorsPending: async () => (await investors.count()).pending,
      stateSync: stateSyncEnabled(),
      publicUrl: PUBLIC_URL,
      dataDir: DATA_DIR,
    });
    if (seen) return;

    const handled = await handleMoney(req, res, url, path, {
      json,
      readBody,
      session: sessionFromReq(req),
      /* Whether this founder has agreed to the current terms, and what to
         stamp onto the booking when they pay. Handed in as functions rather
         than imported inside the money module, for the same reason
         `founders` is: the money layer knows about bookings and orders, and
         nothing about what a document says. */
      hasAcceptedTerms,
      termsStamp: () => termsStampFor('founder'),
      mentorById: (mid) => mentors.find((m) => m.id === mid) ?? null,
      mentors,
      /* The founder half of the marketplace, handed in rather than imported
         there: accounts live in auth.js and profiles in founders.js, and the
         money module has no business reaching into either. It joins them to
         the bookings it already holds. */
      founders: {
        accounts: listFounders(),
        profileFor: async (fid) => founders.publicProfile(await founders.get(fid)),
        threadsFor: (fid) => chat.mine({ role: 'founder', sub: fid }).length,
      },
    });
    if (handled) return;
  }

  /* ══════════════════════════════════════════════════════════════════════
     THE RECEIPT.

     One booking, stated as a document: what was booked, when, with whom, and
     what it cost. It is assembled here rather than in the browser because
     none of it is the browser's to decide — the slot comes off the Experts
     engine, the money comes off the payment record's own snapshot, and the
     names come off the two accounts. A receipt a client can compute is a
     receipt a client can be wrong about.

     The id is derived, not stored: the day the booking was made and the tail
     of its id. Same booking, same number, every time it is opened, with
     nothing new to keep in step.

     Scoped to the founder who owns the booking. A mentor and an administrator
     may read it too — the mentor was the other party and the administrator
     answers the support ticket about it — and nobody else gets a 403 that
     confirms the booking exists.
     ══════════════════════════════════════════════════════════════════════ */
  if (path === '/api/expert/receipt' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (!s) return json(res, 401, { error: 'sign in' });
    const bookingId = url.searchParams.get('bookingId') ?? '';
    if (!bookingId) return json(res, 400, { error: 'bookingId is required' });

    const rows = await allExpertBookings();
    const b = rows.find((row) => row?.id === bookingId);
    const ownerId = b ? await bookingOwner(bookingId).catch(() => null) : null;
    const mentor = b ? mentors.find((m) => m.id === b.mentorId) ?? null : null;

    const mayRead = Boolean(b) && (
      s.role === 'admin'
      || (s.role === 'founder' && ownerId === s.sub)
      || (s.role === 'mentor' && b.mentorId === s.sub));
    /* 404 for somebody else's booking: a 403 would confirm it exists. */
    if (!mayRead) return json(res, 404, { error: 'no such booking' });

    const founder = ownerId ? founderById(ownerId) : null;
    const moneyId = await bookingPayment(bookingId).catch(() => null);
    const money = moneyId ? await getMoneyBooking(moneyId).catch(() => null) : null;

    /* The price sheet, read off the snapshot the booking was SOLD under —
       never recomputed from today's price list. The two fee models word
       these rows differently and one of the two wordings is a lie under the
       other, which is why the shape is chosen by the stamp. */
    const lines = money
      ? (money.feeModel === 'inclusive'
        ? [
          { label: 'Session price', value: formatInr(money.founderTotalPaise) },
          { label: `Includes the platform fee (${money.platformFeePct}%)`,
            value: formatInr(money.platformFeePaise), muted: true },
        ]
        : [
          { label: 'Expert fee', value: formatInr(money.expertBasePaise) },
          { label: `Platform service fee (${money.platformFeePct}%)`, value: formatInr(money.platformFeePaise) },
        ])
      : [{ label: 'Meeting fee', value: formatInr(0) }];

    if (money && Number(money.refundedPaise) > 0) {
      lines.push({ label: 'Refunded', value: `− ${formatInr(money.refundedPaise)}` });
    }
    lines.push({
      label: 'Total paid',
      value: formatInr(Math.max(0, (money?.founderTotalPaise ?? 0) - (money?.refundedPaise ?? 0))),
      total: true,
    });

    const PAYMENT_WORDS = {
      paid: 'PAID',
      draft: 'AWAITING PAYMENT',
      payment_pending: 'AWAITING PAYMENT',
      payment_failed: 'PAYMENT FAILED',
      payment_cancelled: 'PAYMENT CANCELLED',
      refunded: 'REFUNDED',
      partially_refunded: 'PARTIALLY REFUNDED',
    };
    const BOOKING_WORDS = {
      confirmed: 'CONFIRMED',
      pending: 'AWAITING THE MENTOR',
      rescheduled: 'ALTERNATIVE TIME OFFERED',
      declined: 'DECLINED',
      cancelled: 'CANCELLED',
      done: 'COMPLETED',
    };

    const free = !money || Number(money.founderTotalPaise) === 0;
    /* The Experts engine stamps createdAt as an ISO string; the money record
       stamps milliseconds. Parsed in that order so the number on this
       document matches the one the founder's card derives the same way — see
       receiptNo() in features/experts/public/js/views/meetings.js. */
    const madeAt = Date.parse(b.createdAt) || Number(money?.createdAt) || Date.now();
    const stamp = new Date(madeAt).toISOString().slice(0, 10).replace(/-/g, '');

    return json(res, 200, {
      receipt: {
        id: `VWP-${stamp}-${String(bookingId).slice(-4).toUpperCase()}`,
        issuedAt: madeAt,
        bookingStatus: BOOKING_WORDS[b.status] ?? String(b.status ?? '').toUpperCase(),
        paymentStatus: free ? 'FREE' : (PAYMENT_WORDS[money.paymentStatus] ?? 'PAID'),
        free,
        founderName: founder?.name || money?.founderName || 'Founder',
        mentorName: mentor?.name || money?.mentorName || 'Mentor',
        /* The slot as the Experts engine holds it — UTC date and UTC hour.
           Never a formatted time: the two people reading this are on two
           clocks and the browser owns that conversion. */
        date: b.date ?? null,
        utcHour: Number.isFinite(Number(b.utcHour)) ? Number(b.utcHour) : null,
        sessionMins: Number(mentor?.sessionMins) || money?.sessionMins || 45,
        topic: b.topic || money?.topic || 'Advisory',
        type: 'Online · video meeting',
        currency: money?.currency ?? 'INR',
        lines,
        method: free ? '—' : (money.paymentMethod ? String(money.paymentMethod).toUpperCase() : 'Razorpay'),
        paidAt: money?.paidAt ?? null,
        reference: money?.providerPaymentId ?? null,
      },
    });
  }


  /* ══════════════════════════════════════════════════════════════════════
     The administrator's view of everything that is happening.

     Not a new store — the meetings are the same rows every other route
     reads. What this adds is the one perspective nobody had: all of them at
     once, with the two people on each named, so whoever has to answer "is
     anything broken right now" can see it without joining three consoles by
     hand.

     Read-only on purpose. An administrator can already cancel and refund a
     booking through the money routes, which keep the audit trail; nothing
     here duplicates that with a second, quieter way to change the same rows.
     ══════════════════════════════════════════════════════════════════════ */
  /* ══════════════════════════════════════════════════════════════════════
     Team ID cards (Sept 2026) — see gateway/team.js.

       GET   /api/team/verify/:id     PUBLIC. What the QR on a card opens.
       GET   /api/admin/team          every member, active or not
       POST  /api/admin/team          { name, role, team?, location?, since?, photo? }
       PATCH /api/admin/team/:id      any of those, plus { active }

     No DELETE, on purpose: a card for someone who has left must go on
     answering "no longer active", not "not found".
     ══════════════════════════════════════════════════════════════════════ */
  if (path.startsWith('/api/team/verify/') && req.method === 'GET') {
    const id = team.normaliseId(decodeURIComponent(path.slice('/api/team/verify/'.length)));
    const m = team.ID_RE.test(id) ? team.get(id) : null;
    res.setHeader('cache-control', 'no-store');
    res.setHeader('x-robots-tag', 'noindex');
    if (!m) return json(res, 404, { error: 'not_found', id });
    return json(res, 200, { member: team.publicView(m), checkedAt: Date.now() });
  }

  if (path === '/api/admin/team' || path.startsWith('/api/admin/team/')) {
    const s = sessionFromReq(req);
    if (s?.role !== 'admin') return json(res, s ? 403 : 401, { error: 'administrators only' });
    const by = String(s.label || s.sub || 'Administrator');
    const actor = { role: 'admin', sub: s.sub, name: by };

    if (path === '/api/admin/team' && req.method === 'GET') {
      return json(res, 200, { members: team.list() });
    }

    const write = req.method === 'POST' || req.method === 'PATCH';
    if (!write) return json(res, 405, { error: 'method not allowed' });
    let body;
    try { body = await readBody(req, 450000); } catch (err) { return json(res, 400, { error: err.message }); }
    try {
      if (req.method === 'POST' && path === '/api/admin/team') {
        const m = team.add(body, by);
        await security.record({ actor, action: 'team.added', target: { kind: 'team', id: m.id, label: m.name }, meta: { role: m.role }, ip: clientIp(req) });
        return json(res, 201, { member: m });
      }
      if (req.method === 'PATCH' && path.startsWith('/api/admin/team/')) {
        const id = decodeURIComponent(path.slice('/api/admin/team/'.length));
        const { member: m, statusChanged } = team.update(id, body, by);
        const action = statusChanged ? (m.active ? 'team.reactivated' : 'team.deactivated') : 'team.updated';
        await security.record({ actor, action, target: { kind: 'team', id: m.id, label: m.name }, ip: clientIp(req) });
        return json(res, 200, { member: m });
      }
    } catch (err) {
      if (err.status) return json(res, err.status, { error: err.code, detail: err.message });
      throw err;
    }
    return json(res, 404, { error: 'not found' });
  }

  /* ══════════════════════════════════════════════════════════════════════
     WhatsApp desk (Sept 2026) — the admin messages founders and mentors who
     have booked a meeting slot, BY HAND. See gateway/whatsapp.js: nothing
     here sends anything; it lists the bookings with a number for each side,
     keeps the numbers the team confirms, and logs what was sent by whom.

       GET  /api/admin/whatsapp            booked slots + numbers + recent log
       POST /api/admin/whatsapp/contact    { role, personId, phone }  save a number
       POST /api/admin/whatsapp/log        { bookingId, role, personId, name, phone, message }
     ══════════════════════════════════════════════════════════════════════ */
  if (path.startsWith('/api/admin/whatsapp')) {
    const s = sessionFromReq(req);
    if (s?.role !== 'admin') return json(res, s ? 403 : 401, { error: 'administrators only' });
    const by = String(s.label || s.sub || 'Administrator');

    if (path === '/api/admin/whatsapp' && req.method === 'GET') {
      /* Scheduled meetings only (Oct 2026): a confirmed booking with an
         agreed slot that has not finished yet. A request the mentor has not
         accepted, a proposed new time, a finished session and an instant
         meeting are not meetings anybody can be reminded about — and the
         desk used to list all of them. */
      const nowMs = Date.now();
      const rows = await expertsBookingsWhere((b) => {
        if (b.status !== 'confirmed') return false;
        const start = slotStartMs(b);
        if (start === null) return false;
        const mins = Number(mentors.find((m) => m.id === b.mentorId)?.sessionMins) || 45;
        return nowMs < start + mins * 60_000 + SLOT_GRACE_MS;
      });
      const saved = await whatsapp.contacts();
      const profiles = new Map();
      const out = [];
      for (const b of rows) {
        const mentor = mentors.find((m) => m.id === b.mentorId);
        const founder = b.founderId ? founderById(b.founderId) : null;
        if (b.founderId && !profiles.has(b.founderId)) {
          profiles.set(b.founderId, await founders.get(b.founderId).catch(() => null));
        }
        const fprof = b.founderId ? profiles.get(b.founderId) : null;
        const start = slotStartMs(b);
        out.push({
          bookingId: b.id,
          status: b.status,
          topic: b.topic ?? '',
          date: b.date ?? null,
          utcHour: b.utcHour ?? null,
          startsAt: start,
          sessionMins: Number(mentor?.sessionMins) || 45,
          founder: {
            id: b.founderId || '',
            name: founder?.name || b.founderName || 'Founder',
            email: founder?.email || '',
            ...whatsapp.pick(saved[`founder:${b.founderId}`], fprof?.whatsapp, founder?.phone),
          },
          mentor: {
            id: b.mentorId,
            name: mentor?.name || b.mentorName || 'Mentor',
            email: mentor?.email || '',
            ...whatsapp.pick(saved[`mentor:${b.mentorId}`], mentor?.phone, null),
          },
        });
      }
      out.sort((a, b) => (a.startsAt ?? Infinity) - (b.startsAt ?? Infinity));
      return json(res, 200, { bookings: out, log: await whatsapp.log({ limit: 300 }) });
    }

    if (req.method === 'POST' && (path === '/api/admin/whatsapp/contact' || path === '/api/admin/whatsapp/log')) {
      let body;
      try { body = await readBody(req, 20000); } catch (err) { return json(res, 400, { error: err.message }); }
      const role = body?.role === 'mentor' ? 'mentor' : 'founder';
      const personId = String(body?.personId ?? '').slice(0, 80);
      if (!personId) return json(res, 400, { error: 'personId is required' });
      try {
        if (path.endsWith('/contact')) {
          const saved = await whatsapp.saveContact(role, personId, body?.phone ?? '', by);
          return json(res, 200, { ok: true, contact: saved });
        }
        if (!whatsapp.normalise(body?.phone)) return json(res, 400, { error: 'bad_phone', detail: 'Add a WhatsApp number first.' });
        const entry = await whatsapp.record({ ...body, role, personId, by });
        return json(res, 200, { ok: true, entry, link: whatsapp.waLink(entry.phone, entry.message) });
      } catch (err) {
        if (err.status) return json(res, err.status, { error: err.code, detail: err.message });
        throw err;
      }
    }
    return json(res, 404, { error: 'not found' });
  }

  if (path === '/api/admin/meetings' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (s?.role !== 'admin') return json(res, s ? 403 : 401, { error: 'administrators only' });
    await expireInstant();

    const nameOfMentor = (mid) => mentors.find((m) => m.id === mid)?.name ?? null;
    const nameOfFounder = (fid) => founderById(fid)?.name ?? null;

    const rows = meetings.map((m) => ({
      id: m.id,
      status: m.status,
      mentorId: m.mentorId,
      mentorName: m.mentorName || nameOfMentor(m.mentorId) || 'Mentor',
      founderId: m.founderId ?? null,
      founderName: m.founderName || nameOfFounder(m.founderId) || 'Founder',
      founderCompany: m.founderCompany ?? '',
      topic: m.topic ?? '',
      durationMin: m.durationMin ?? null,
      priceInr: m.priceInr ?? 0,
      startedAt: m.startedAt ?? null,
      endedAt: m.endedAt ?? null,
      createdAt: m.createdAt ?? null,
      /* The room link is withheld. An administrator supervising a
         marketplace does not need a door into a private conversation, and a
         list that hands one out is a list that becomes an incident. */
      hasRoom: Boolean(m.googleMeetUrl),
    }));

    /* Scheduled sessions. A booked slot has no room until somebody opens it
       at the agreed hour, so a list built from rooms alone showed
       "0 Scheduled" while mentors had confirmed bookings on their calendars.
       Every confirmed booking whose slot has not finished yet (the same rule
       as the WhatsApp desk) is listed here, unless its room already is. */
    const nowMs = Date.now();
    const roomIds = new Set(rows.map((r) => r.id));
    const booked = await expertsBookingsWhere((b) => {
      if (b.status !== 'confirmed') return false;
      const start = slotStartMs(b);
      if (start === null) return false;
      const mins = Number(mentors.find((m) => m.id === b.mentorId)?.sessionMins) || 45;
      return nowMs < start + mins * 60_000 + SLOT_GRACE_MS;
    });
    for (const b of booked) {
      if (b.roomId && roomIds.has(b.roomId)) {
        /* The room exists already; give its row the agreed time. */
        const r = rows.find((x) => x.id === b.roomId);
        if (r && !r.startsAt) r.startsAt = slotStartMs(b);
        continue;
      }
      const mentor = mentors.find((m) => m.id === b.mentorId);
      const paid = await getMoneyBooking(b.id).catch(() => null);
      rows.push({
        id: `booking:${b.id}`,
        bookingId: b.id,
        status: 'scheduled',
        mentorId: b.mentorId,
        mentorName: mentor?.name || b.mentorName || 'Mentor',
        founderId: b.founderId || null,
        founderName: b.founderName || nameOfFounder(b.founderId) || 'Founder',
        founderCompany: '',
        topic: b.topic ?? '',
        durationMin: Number(mentor?.sessionMins) || null,
        priceInr: paid?.founderTotalPaise != null
          ? Math.round(paid.founderTotalPaise / 100)
          : Number(mentor?.sessionPriceInr) || 0,
        startsAt: slotStartMs(b),
        startedAt: null,
        endedAt: null,
        createdAt: b.createdAt ?? null,
        hasRoom: false,
      });
    }

    rows.sort((a, b) => (b.startedAt ?? b.createdAt ?? 0) - (a.startedAt ?? a.createdAt ?? 0));

    return json(res, 200, {
      meetings: rows,
      totals: {
        all: rows.length,
        live: rows.filter((r) => r.status === 'live').length,
        scheduled: rows.filter((r) => r.status === 'scheduled').length,
        done: rows.filter((r) => r.status === 'done' || r.endedAt).length,
      },
    });
  }

  /* An account an administrator has decided should not be able to sign in.
     Their bookings and payments stay — money that moved is a fact, and the
     mentors they paid stay paid. What goes is the door. */
  if (path.startsWith('/api/admin/founders/') && req.method === 'DELETE') {
    const s = sessionFromReq(req);
    if (s?.role !== 'admin') return json(res, s ? 403 : 401, { error: 'administrators only' });
    const founderId = decodeURIComponent(path.slice('/api/admin/founders/'.length));
    const who = founderById(founderId);
    if (!who) return json(res, 404, { error: 'unknown founder' });
    removeFounderCred(founderId);
    await founders.remove(founderId);
    console.log(`  admin ${s.sub} removed founder ${founderId} (${who.email})`);
    return json(res, 200, { removed: founderId });
  }

  /* ══════════════════════════════════════════════════════════════════════
     A mentor's real bookings.

     The mentor console has never seen one. It seeds a single synthetic
     booking into React state on load and reads nothing — so a founder could
     book a mentor through the Experts app and that mentor's console would
     show a made-up request instead, forever.

     That is why two browsers could not meet. The founder's link came from the
     Experts booking (`mt-x-<meetCode>`); the mentor's came from the demo row
     (`mt-<mentorId>-b0`); two ids, two Jitsi rooms, two people alone in them.

     The Experts feature holds the real bookings and does not know mentors have
     a console. The console does not know the feature exists. The gateway is
     the only thing that talks to both, so the join happens here.
     ══════════════════════════════════════════════════════════════════════ */
  /* ── scheduled session ring (see sessionRings) ─────────────────────── */
  if (path === '/api/session-ring/mine' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (s?.role !== 'founder' && s?.role !== 'mentor') return json(res, s ? 403 : 401, { error: 'sign in' });
    /* The ring THIS person is being called by, if any. */
    const ring = [...sessionRings.values()].map(liveRing).find((r) => r.status === 'ringing'
      && (s.role === 'founder' ? r.from !== 'founder' && r.founderId === s.sub
                               : r.from === 'founder' && r.mentorId === s.sub)) ?? null;
    return json(res, 200, { ring });
  }
  if (/^\/api\/session-ring\/[^/]+(\/answer)?$/.test(path)) {
    const s = sessionFromReq(req);
    if (!s) return json(res, 401, { error: 'sign in' });
    const parts = path.split('/');
    const bookingId = decodeURIComponent(parts[3]);
    const answering = parts[4] === 'answer';

    if (req.method === 'GET' && !answering) {
      const ring = liveRing(sessionRings.get(bookingId));
      if (ring && ring.mentorId !== s.sub && ring.founderId !== s.sub) return json(res, 403, { error: 'not yours' });
      return json(res, 200, { ring });
    }

    if (req.method === 'POST' && !answering) {
      /* Either side can ring the other into a confirmed session: the mentor
         from "Join Google Meet", the founder from Join meeting → "Join now". */
      if (s.role !== 'mentor' && s.role !== 'founder') return json(res, 403, { error: 'sign in' });
      let mentorId = s.role === 'mentor' ? s.sub : '';
      if (s.role === 'founder') {
        const port = PROXY.find((p) => p.prefix === '/f/experts')?.port;
        try {
          const all = port ? await (await fetch(`http://127.0.0.1:${port}/api/bookings`, { signal: AbortSignal.timeout(5000) })).json() : [];
          mentorId = (Array.isArray(all) ? all : []).find((x) => x.id === bookingId)?.mentorId || '';
        } catch { mentorId = ''; }
      }
      const rows = mentorId ? await expertsBookingsFor(mentorId) : [];
      const b = rows.find((x) => x.id === bookingId);
      if (!b || (s.role === 'founder' && b.founderId !== s.sub)) return json(res, 404, { error: 'unknown booking' });
      if (b.status !== 'confirmed') return json(res, 409, { error: 'not_confirmed', detail: 'Only a confirmed session can be started.' });
      const mentor = mentors.find((m) => m.id === mentorId);
      const meetUrl = mentor?.meetLink || '';
      if (!meetUrl) {
        return json(res, 409, { error: 'no_meet_link', detail: s.role === 'mentor'
          ? 'Add your Google Meet link in Session setup first.'
          : 'Your mentor has not added a Google Meet link yet.' });
      }
      const now = Date.now();
      const ring = {
        id: `sr_${bookingId}_${now.toString(36)}`, bookingId, from: s.role,
        founderId: b.founderId, founderName: b.founderName || '',
        mentorId, mentorName: mentor.name || '',
        topic: b.topic || '', sessionMins: Number(mentor.sessionMins) || 45,
        meetUrl, startedAt: now, ringUntil: now + SESSION_RING_MS, status: 'ringing', answeredAt: 0,
      };
      sessionRings.set(bookingId, ring);
      publish('session-ring', ring, (c) => (s.role === 'mentor'
        ? c.role === 'founder' && c.sub === ring.founderId
        : c.role === 'mentor' && c.sub === ring.mentorId));
      return json(res, 200, { ring });
    }

    if (req.method === 'POST' && answering) {
      const ring = liveRing(sessionRings.get(bookingId));
      if (!ring) return json(res, 404, { error: 'no ring' });
      /* Only the person being called answers. */
      const callee = ring.from === 'founder'
        ? s.role === 'mentor' && ring.mentorId === s.sub
        : s.role === 'founder' && ring.founderId === s.sub;
      if (!callee) return json(res, 403, { error: 'not yours' });
      let body = {};
      try { body = await readBody(req); } catch { body = {}; }
      const answer = body?.answer === 'later' ? 'later' : 'joined';
      ring.status = answer;
      ring.answeredAt = Date.now();
      publish('session-ring', ring, (c) => (ring.from === 'founder'
        ? c.role === 'founder' && c.sub === ring.founderId
        : c.role === 'mentor' && c.sub === ring.mentorId));
      return json(res, 200, { ring });
    }
    return json(res, 405, { error: 'method not allowed' });
  }

  if (path === '/api/mentor/bookings' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (s?.role !== 'mentor') return json(res, s ? 403 : 401, { error: 'mentors only' });
    /* Every request is listed — who, when, what topic — so a mentor knows
       what is waiting. What the founder wrote waits for the NDA; see
       bookingForMentor(). */
    const scopes = await security.signedScopes(s.sub);
    const rows = await expertsBookingsFor(s.sub);
    return json(res, 200, {
      bookings: rows.map((b) => bookingForMentor(b, scopes)),
      nda: { version: security.NDA_VERSION, platformSigned: await security.hasPlatformNda(s.sub) },
    });
  }

  /* ── the founder accepts a time the MENTOR proposed ─────────────────────
     The one booking decision that is genuinely the founder's, and therefore
     the one that needs a door of its own now that the direct route through
     the proxy is closed.

     Narrow on purpose, and every part of the narrowness is load-bearing:

       • founder session only, and it must be THEIR booking;
       • the booking must be in `rescheduled` — the only state where a time
         exists that the mentor has offered and the founder has not agreed
         to. A `pending` booking has no proposal to accept, and letting this
         route confirm one would re-open exactly the hole it was written to
         replace;
       • the slot is read from the BOOKING, never from the request body. A
         founder cannot accept a time nobody offered.

     No money moves. They have already paid for a session; which hour it
     lands in is not a second transaction. */
  if (path.startsWith('/api/founder/bookings/') && path.endsWith('/accept-proposal') && req.method === 'POST') {
    const s = sessionFromReq(req);
    if (s?.role !== 'founder') return json(res, s ? 403 : 401, { error: 'founders only' });
    const bookingId = path.slice('/api/founder/bookings/'.length, -'/accept-proposal'.length);

    const ownerId = await bookingOwner(bookingId);
    if (!ownerId || ownerId !== s.sub) return json(res, 404, { error: 'unknown booking' });

    const port = PROXY.find((p) => p.prefix === '/f/experts')?.port;
    if (!port) return json(res, 502, { error: 'the Experts service is not configured' });

    try {
      const all = await fetch(`http://127.0.0.1:${port}/api/bookings`, { signal: AbortSignal.timeout(5000) })
        .then((r) => (r.ok ? r.json() : []));
      const b = Array.isArray(all) ? all.find((x) => x.id === bookingId) : null;
      if (!b) return json(res, 404, { error: 'unknown booking' });
      if (b.status !== 'rescheduled') {
        return json(res, 409, {
          error: 'nothing_proposed',
          detail: b.status === 'confirmed'
            ? 'This session is already confirmed.'
            : 'Your mentor has not proposed a time for this booking yet.',
        });
      }

      /* The slot the MENTOR named, off the booking. Not off the request. */
      const slot = b.proposed ?? { date: b.date, utcHour: b.utcHour };
      const r = await fetch(`http://127.0.0.1:${port}/api/bookings/${encodeURIComponent(bookingId)}/confirm`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ slot }),
        signal: AbortSignal.timeout(6000),
      });
      const out = await r.json().catch(() => ({}));

      if (r.ok) {
        /* The founder taking the mentor's time is the agreement, arriving
           from the other side of the table. Same money transition as the
           mentor's own Accept, for the same reason: this is the moment two
           people agreed, and until it is recorded the paid booking is not
           completable and the mentor will never be paid for it. */
        const paidWith = await bookingPayment(bookingId).catch(() => null);
        if (paidWith) {
          try {
            const startsAt = slotStartMs({ date: slot.date, utcHour: slot.utcHour });
            await markScheduled(paidWith, startsAt ? { slot: { startsAt } } : {});
          } catch (err) {
            log.warn(`  [BOOKING] could not mark ${paidWith} scheduled after proposal accept on ${bookingId} — ${err.message}`);
          }
        }

        /* Tell the mentor, in both directions — the live stream for a console
           that is open, the bell for one that is not. The mentor made an
           offer and is owed the answer to it. */
        publish('booking-update', {
          booking: out, bookingId, action: 'accepted-proposal',
          status: 'confirmed', founderId: s.sub, at: Date.now(),
        }, (c) => c.role === 'mentor' && c.sub === b.mentorId);
        try {
          const row = await notifications.push({
            role: 'mentor', sub: b.mentorId, kind: 'booking-confirmed',
            title: 'Your proposed time was accepted',
            body: `${founderById(s.sub)?.name ?? 'The founder'} took ${slot.date}. The session is booked.`,
            href: '/mentor', dedupeKey: `booking:${bookingId}:accepted`,
          });
          if (row) publish('notification', row, (c) => c.role === 'mentor' && c.sub === b.mentorId);
        } catch (err) {
          log.warn(`  [BOOKING] could not notify mentor of accepted proposal on ${bookingId} — ${err.message}`);
        }
        log.info(`  [BOOKING] proposal accepted · ${bookingId} · founder ${s.sub}`);
      }
      return json(res, r.status, out);
    } catch (err) {
      return json(res, 502, { error: 'the Experts service is not answering', detail: err.message });
    }
  }

  /* ── the founder cannot make the time the mentor proposed ───────────────
     The other half of `accept-proposal`, and the half that has money in it.

     A founder who paid, was offered a different hour, and cannot make it is
     holding a session they will never get. Until this route existed there was
     nothing they could press: the booking sat in `rescheduled` forever, the
     slot stayed reserved against the mentor's calendar, and getting the money
     back meant an email to somebody.

     Refunded in full, and `fullRefund` rather than the timing policy is the
     whole point — this founder is not cancelling a meeting late, they are
     declining an offer they never accepted. Applying the 50% late fee to
     somebody for failing to accept a time they never asked for would be the
     platform charging them for the mentor's unavailability. */
  /* ── and the founder taking their own request back ───────────────────
     Same door, because it is the same event with a different sentence on it:
     a founder who paid is ending a request that never became a meeting, and
     the money comes back in full either way.

     `withdraw` is reachable from `pending` too, which is the case
     `reject-proposal` cannot cover and which had no route at all. The
     founder UI has had a "Withdraw request" button since it was written and
     it posted to the Experts feature directly — where the gateway refuses
     any founder-made booking decision, so it answered 403 and the founder
     sat on a paid request they could not take back. */
  if (path.startsWith('/api/founder/bookings/')
      && (path.endsWith('/reject-proposal') || path.endsWith('/withdraw'))
      && req.method === 'POST') {
    const s = sessionFromReq(req);
    if (s?.role !== 'founder') return json(res, s ? 403 : 401, { error: 'founders only' });
    const withdrawing = path.endsWith('/withdraw');
    const bookingId = path.slice('/api/founder/bookings/'.length,
      withdrawing ? -'/withdraw'.length : -'/reject-proposal'.length);

    const ownerId = await bookingOwner(bookingId);
    if (!ownerId || ownerId !== s.sub) return json(res, 404, { error: 'unknown booking' });

    const port = PROXY.find((p) => p.prefix === '/f/experts')?.port;
    if (!port) return json(res, 502, { error: 'the Experts service is not configured' });

    let body = {};
    try { body = await readBody(req); } catch { /* a reason is optional */ }

    try {
      const all = await fetch(`http://127.0.0.1:${port}/api/bookings`, { signal: AbortSignal.timeout(5000) })
        .then((r) => (r.ok ? r.json() : []));
      const b = Array.isArray(all) ? all.find((x) => x.id === bookingId) : null;
      if (!b) return json(res, 404, { error: 'unknown booking' });
      /* Withdrawing works on anything nobody has confirmed. Rejecting needs
         a live proposal to reject — a `pending` booking has nothing to turn
         down, and offering to would be the founder answering a question
         their mentor has not asked yet. A confirmed session is cancelled
         rather than either, through a different door with the timing policy
         behind it: that one IS a meeting somebody put in their calendar. */
      const allowed = withdrawing ? ['pending', 'rescheduled'] : ['rescheduled'];
      if (!allowed.includes(b.status)) {
        return json(res, 409, {
          error: withdrawing ? 'not_withdrawable' : 'nothing_proposed',
          detail: b.status === 'confirmed'
            ? 'This session is confirmed. Cancel it instead if you cannot make it.'
            : withdrawing
              ? `This request is ${b.status} — there is nothing left to withdraw.`
              : 'There is no proposed time on this booking to turn down.',
        });
      }

      const r = await fetch(`http://127.0.0.1:${port}/api/bookings/${encodeURIComponent(bookingId)}/decline`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ by: 'founder', reason: String(body?.reason ?? '').slice(0, 240) }),
        signal: AbortSignal.timeout(6000),
      });
      const out = await r.json().catch(() => ({}));
      if (!r.ok) return json(res, r.status, out);
      /* Whatever hours this founder was holding with this mentor go back on
         the market now. The booking itself stops reserving them the moment it
         is `declined`; this catches a checkout hold from a second attempt
         that never became a booking. */
      await slotHolds.release({ mentorId: b.mentorId, founderId: s.sub })
        .catch(() => { /* it expires on its own */ });

      /* The money, in full. A failure here does not unwind the rejection —
         the founder has said no and that stands — but it is reported, so
         nobody is told they have been refunded when they have not. */
      let refundError = null;
      const paidWith = await bookingPayment(bookingId).catch(() => null);
      if (paidWith) {
        try {
          ({ refundError } = await cancelAndRefund(paidWith, {
            by: 'founder',
            reason: withdrawing
            ? 'the founder withdrew the request before it was accepted'
            : 'the founder could not make the time the mentor proposed',
            fullRefund: true,
          }));
        } catch (err) {
          log.warn(`  [BOOKING] could not refund ${paidWith} after proposal reject on ${bookingId} — ${err.message}`);
          refundError = 'The refund could not be sent — an administrator has to release it.';
        }
      }

      /* The mentor made an offer and is owed the answer, the same way they
         are owed a yes. Their hour goes back on the market either way — the
         Experts feature stops counting a `declined` booking as taken. */
      publish('booking-update', {
        booking: out, bookingId, action: withdrawing ? 'withdrawn' : 'rejected-proposal',
        status: 'declined', founderId: s.sub, at: Date.now(),
      }, (c) => c.role === 'mentor' && c.sub === b.mentorId);
      try {
        const whoElse = founderById(s.sub)?.name ?? 'The founder';
        const row = await notifications.push({
          role: 'mentor', sub: b.mentorId, kind: 'booking-cancelled',
          title: withdrawing ? 'A request was withdrawn' : 'Your proposed time was turned down',
          body: withdrawing
            ? `${whoElse} took their request back before you answered. `
              + 'The hours they offered are free again.'
            : `${whoElse} could not make it. The hour is free again and they have been refunded.`,
          href: '/mentor', dedupeKey: `booking:${bookingId}:${withdrawing ? 'withdrawn' : 'rejected'}`,
        });
        if (row) publish('notification', row, (c) => c.role === 'mentor' && c.sub === b.mentorId);
      } catch (err) {
        log.warn(`  [BOOKING] could not notify mentor of rejected proposal on ${bookingId} — ${err.message}`);
      }
      log.info(`  [BOOKING] ${withdrawing ? 'withdrawn' : 'proposal rejected'} · ${bookingId} · founder ${s.sub}`);

      return json(res, 200, { ...out, refunded: !refundError && Boolean(paidWith), ...(refundError ? { refundError } : {}) });
    } catch (err) {
      return json(res, 502, { error: 'the Experts service is not answering', detail: err.message });
    }
  }

  /* ── the mentor's decision ──────────────────────────────────────────────
     Accept, reschedule, decline or complete — written through to the store
     the founder is reading, and then PUSHED to the founder's open tab.

     The write-through has been here since the console's Accept button was
     wired up. What was missing is the second half, and it is the half a
     founder actually experiences: the founder's screen learned about the
     decision on a sixty-second poll. A founder who has just paid and is
     sitting on "Waiting on mentor" watching nothing happen has no way to
     tell a confirmed booking from a broken product, and a minute of that is
     a long time.

     So every decision that changes what the founder sees publishes a
     `booking-update` on the SSE stream they are already connected to for
     messages and notifications. The founder's card repaints in the same
     second the mentor clicks.

     `reschedule` is new here. The console had a "Propose another time"
     button that only ever changed local React state — the founder was never
     told, and the mentor believed they had answered. It goes through the
     same door as the rest now. */
  if (path.startsWith('/api/mentor/bookings/') && req.method === 'POST') {
    const s = sessionFromReq(req);
    if (s?.role !== 'mentor') return json(res, s ? 403 : 401, { error: 'mentors only' });
    const [bookingId, action] = path.slice('/api/mentor/bookings/'.length).split('/');
    if (!['confirm', 'complete', 'cancel', 'reschedule', 'decline'].includes(action)) {
      return json(res, 404, { error: 'unknown action' });
    }
    /* Only this mentor's own bookings — the id alone is not authority. */
    const mine = await expertsBookingsFor(s.sub);
    const before = mine.find((b) => b.id === bookingId);
    if (!before) return json(res, 404, { error: 'not one of your bookings' });

    /* Saying yes to a founder — accepting a time or offering another — is
       taking their brief on, so it happens under the NDA for that booking.
       Saying no needs nothing: declining is how a mentor who will not sign
       gets the founder their money back. */
    if (action === 'confirm' || action === 'reschedule') {
      const blocked = mentorBlocked(s.sub);
      if (blocked) return json(res, blocked.status, blocked.body);
      if (await ndaGate(res, s.sub, security.roomScope(before.roomId))) return;
    }

    let body = {};
    try { body = await readBody(req); } catch { /* confirm takes an optional slot */ }

    /* ── the console's Decline button has always posted `cancel` ──────────
       On a booking nobody ever confirmed, cancel IS decline: there is no
       meeting to call off, only a request to refuse. The two were the same
       route until now, which is how the console came to promise "your
       payment is refunded in full" over a route that refunded nothing and
       priced the refusal as a late cancellation if it ever had.

       Mapped here rather than only fixed in the console, because an old tab
       left open on a mentor's second screen will keep posting `cancel` for
       weeks and that founder should still get their money back. */
    const effective = (action === 'cancel' && ['pending', 'rescheduled'].includes(before.status))
      ? 'decline'
      : action;

    const port = PROXY.find((p) => p.prefix === '/f/experts')?.port;
    try {
      const r = await fetch(`http://127.0.0.1:${port}/api/bookings/${encodeURIComponent(bookingId)}/${effective}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body ?? {}),
        signal: AbortSignal.timeout(6000),
      });
      const out = await r.json().catch(() => ({}));

      if (r.ok) {
        /* Re-read rather than trusting the feature's reply shape, so the
           founder is pushed exactly the row they would have got from a poll
           — same fields, same joins, no second idea of what a booking is. */
        const after = (await expertsBookingsFor(s.sub)).find((b) => b.id === bookingId) ?? before;
        const founderId = after.founderId || before.founderId;

        /* ── and now the money ────────────────────────────────────────────
           The two decisions that move it, in the one place that knows both
           halves of the booking. Everything above this line changed a status
           the founder can read; without what is below, that status and the
           founder's bank would disagree.

           `paymentOf` is null for a free mentor's booking and for anything
           booked before the link was recorded, and both mean the same thing
           here: there is nothing to send back. */
        const paidWith = await bookingPayment(bookingId).catch(() => null);
        let refundNote = null;
        if (paidWith && effective === 'decline') {
          try {
            const { refundError } = await cancelAndRefund(paidWith, {
              by: 'mentor',
              reason: 'the mentor declined the request',
              /* Never the timing policy. Nobody agreed to a meeting, so
                 nobody is cancelling one late. */
              fullRefund: true,
            });
            refundNote = refundError;
          } catch (err) {
            /* Already cancelled, or already completed. Worth a line, not
               worth failing a decline the mentor has already made. */
            log.warn(`  [BOOKING] could not refund ${paidWith} after decline of ${bookingId} — ${err.message}`);
          }
        }
        if (paidWith && effective === 'confirm') {
          /* The session is agreed. This is the only thing that moves a paid
             booking to `scheduled`, and therefore the only thing that makes
             it completable and eventually payable to the mentor. Paying did
             not do it, deliberately. */
          try {
            const startsAt = slotStartMs(after);
            await markScheduled(paidWith, startsAt ? { slot: { startsAt } } : {});
          } catch (err) {
            log.warn(`  [BOOKING] could not mark ${paidWith} scheduled after ${bookingId} — ${err.message}`);
          }
        }

        if (founderId) {
          publish('booking-update', {
            booking: after,
            bookingId,
            action: effective,
            status: after.status,
            mentorId: s.sub,
            mentorName: mentors.find((m) => m.id === s.sub)?.name ?? '',
            refundError: refundNote ?? undefined,
            at: Date.now(),
          }, (c) => c.role === 'founder' && c.sub === founderId);

          /* And a durable notification, because the push only reaches a tab
             that is open. A founder who closed the laptop after paying finds
             out from the bell when they come back. */
          const who = mentors.find((m) => m.id === s.sub)?.name || 'Your mentor';
          /* What the founder is actually told. The decline line used to
             promise a refund unconditionally; it now says what happened,
             which is different when there was nothing to refund (a free
             mentor) or when the provider refused it. Saying "refunded in
             full" to somebody who was not is worse than saying nothing. */
          const declineBody = !paidWith
            ? `${who} could not take this session. Nothing was charged.`
            : refundNote
              ? `${who} could not take this session. Your refund is being released — we will confirm it shortly.`
              : `${who} could not take this session. Your payment has been refunded in full.`;
          const said = {
            confirm: { kind: 'booking-confirmed', title: 'Your session is confirmed', body: `${who} accepted your slot. The Google Meet room is live.` },
            reschedule: { kind: 'booking-rescheduled', title: 'A different time was proposed', body: `${who} is not free at the times you offered and has suggested another.` },
            decline: { kind: 'booking-cancelled', title: 'Your request was declined', body: declineBody },
            cancel: { kind: 'booking-cancelled', title: 'Your session was cancelled', body: `${who} cancelled this session.` },
            complete: { kind: 'booking-confirmed', title: 'Session marked complete', body: `${who} marked your session complete.` },
          }[effective];
          try {
            const row = await notifications.push({
              role: 'founder',
              sub: founderId,
              kind: said.kind,
              title: said.title,
              body: said.body,
              href: '/f/experts/#/meetings',
              /* One row per booking per decision, so a mentor who fumbles
                 Accept twice does not leave two identical lines in the
                 founder's bell. */
              dedupeKey: `booking:${bookingId}:${effective}`,
            });
            if (row) publish('notification', row, (c) => c.role === 'founder' && c.sub === founderId);
          } catch (err) {
            /* A notification that could not be stored must not turn a
               successful confirmation into an error the mentor sees. */
            log.warn(`  [BOOKING] could not notify founder of ${effective} on ${bookingId} — ${err.message}`);
          }
        }

        await security.record({
          actor: { role: 'mentor', sub: s.sub, name: whoIs(s).name },
          action: `booking.${effective}`,
          target: { kind: 'booking', id: bookingId, label: after.topic || before.topic },
          founderId, mentorId: s.sub, ip: clientIp(req),
        });
        log.info(`  [BOOKING] ${effective} · ${bookingId} · mentor ${s.sub} → founder ${founderId || '(unknown)'}`);
      }

      return json(res, r.status, out);
    } catch (err) {
      return json(res, 502, { error: 'the Experts service is not answering', detail: err.message });
    }
  }

  /* ══════════════════════════════════════════════════════════════════════
     Live events.

     An instant meeting is the one flow in this product where the other person
     is a stranger to your state. A founder walks into a mentor's room and,
     until now, the mentor found out on a ten-second poll — if they happened
     to be looking at the tab. "Available now" was a promise the product could
     not keep, because nothing told the mentor the moment it was taken up.

     Server-sent events rather than a socket: this is one-way, the browser
     reconnects on its own, and it is a text stream over the HTTP server that
     already exists. A WebSocket library would be the largest dependency in a
     gateway that has none, to carry strictly less.
     ══════════════════════════════════════════════════════════════════════ */
  /* ══════════════════════════════════════════════════════════════════════
     The inbox.

     Founders and mentors talking to each other, one thread per pair. The
     store and the reasoning are in threads.js; what lives here is the
     authorisation, and it is the same shape on every route: resolve the
     session, resolve the thread, ask threads.js which SIDE this session is
     on, and refuse if the answer is neither.

     Nothing in this block reads an identity out of a request body. A founder
     posts as 'founder' because their session says so, and a thread id is
     never a way into a conversation you are not part of.
     ══════════════════════════════════════════════════════════════════════ */
  if (path === '/api/threads' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (!s) return json(res, 401, { error: 'sign in' });
    const list = chat.mine(s);
    const closed = await closuresFor(list);
    return json(res, 200, {
      threads: list.map((t) => withClosure(chat.publicThread(t, s), closed.get(t.id))),
      unread: chat.unreadTotal(s),
    });
  }

  /* Open (or find) the conversation with somebody. A founder names a mentor;
     a mentor names a founder. Idempotent on the pair, so pressing Message
     twice does not produce two inboxes. */
  if (path === '/api/threads' && req.method === 'POST') {
    const s = sessionFromReq(req);
    if (!s || (s.role !== 'founder' && s.role !== 'mentor')) {
      return json(res, s ? 403 : 401, { error: 'sign in as a founder or a mentor' });
    }
    let raw = {};
    try { raw = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }

    let founderId; let mentorId;
    if (s.role === 'founder') {
      founderId = s.sub;
      mentorId = String(raw?.mentorId ?? '');
    } else {
      mentorId = s.sub;
      founderId = String(raw?.founderId ?? '');
    }

    /* Both people have to exist. A thread with a mentor who was never
       verified — or a founder id somebody typed — is a conversation with
       nobody, and it would sit in an inbox forever looking like a bug. */
    const mentor = mentors.find((m) => m.id === mentorId);
    if (!mentor) return json(res, 404, { error: 'unknown mentor' });
    const founder = founderById(founderId);
    if (!founder) return json(res, 404, { error: 'unknown founder' });

    /* ── the conversation is part of the session ──────────────────────────
       A mentor who charges is charging for their attention, and a founder's
       question in an inbox is the same attention as a founder's question on
       a call. So a paid mentor's thread opens once there is a paid session
       with them, and never before.

       It is checked on the OPEN rather than on every message on purpose: one
       payment buys the relationship, not one reply. Ask a follow-up a month
       later and nothing is charged again.

       Only the founder's side is gated. A mentor may always start a
       conversation with a founder — they are the one being paid, and reaching
       out is theirs to do for free. Free mentors are not gated at all.

       Threads that already exist are untouched: this is the create path, and
       `chat.open` is idempotent on the pair, so a conversation opened before
       the mentor started charging keeps working. Charging retroactively for
       a thread somebody is already in would be the wrong kind of surprise. */
    if (s.role === 'founder' && !chat.between(founderId, mentorId)) {
      const q = await quoteFor(mentor);
      if (q.isPaid && !(await hasPaidSessionWith(founderId, mentorId))) {
        return json(res, 402, paymentRequired(q, mentorId, { chat: true }));
      }
    }

    const t = chat.open({
      founderId, mentorId,
      founderName: founder.name || 'Founder',
      mentorName: mentor.name || 'Mentor',
      greeting: s.role === 'founder'
        ? `${founder.name || 'A founder'} started a conversation.`
        : `${mentor.name || 'A mentor'} started a conversation.`,
    });
    if (!t) return json(res, 507, { error: 'too many conversations on file' });

    /* Tell the other side now rather than on their next poll. */
    publish('thread-open', { threadId: t.id },
      (c) => c.sub === t.founderId || c.sub === t.mentorId);
    return json(res, 200, { thread: withClosure(chat.publicThread(t, s), await closureFor(t)) });
  }

  if (path.startsWith('/api/threads/')) {
    const rest = path.slice('/api/threads/'.length).split('/');
    const threadId = decodeURIComponent(rest[0] ?? '');
    const action = rest[1] ?? '';

    const s = sessionFromReq(req);
    if (!s) return json(res, 401, { error: 'sign in' });
    const t = chat.byId(threadId);
    /* 404 rather than 403 for a thread that exists but is not yours. Telling
       a stranger that a conversation exists is already telling them
       something. */
    const side = t ? chat.sideOf(t, s) : null;
    if (!t || !side) return json(res, 404, { error: 'no such conversation' });

    if (!action && req.method === 'GET') {
      return json(res, 200, { thread: withClosure(chat.publicThread(t, s), await closureFor(t)) });
    }

    if (action === 'messages' && req.method === 'POST') {
      if (side === 'admin') return json(res, 403, { error: 'administrators can read a conversation, not write in one' });

      /* The session these two arranged is over — see the block at
         pairClosure. Refused here rather than hidden in the browser, because
         a closed conversation that a crafted POST can still write to is not
         closed. 423 rather than 403: the thread is theirs, it is locked. */
      const closure = await closureFor(t);
      if (closure.closed) {
        return json(res, 423, {
          error: 'this conversation has closed',
          detail: 'Your session with them is over, so this conversation is read-only. '
            + 'Booking another meeting opens it again.',
          closedAt: closure.closedAt,
        });
      }

      let raw = {};
      try { raw = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }
      const msg = chat.post(t, side, raw?.text, raw?.files);
      if (!msg) return json(res, 400, { error: 'a message needs some text or an attachment' });

      /* The other side, live. Only the two of them — a thread is not
         broadcast, and `matches` is the whole of that. */
      publish('thread-message', { threadId: t.id, message: msg },
        (c) => c.sub === t.founderId || c.sub === t.mentorId);

      /* And in the bell, for whoever was not looking. Deduped on the THREAD,
         not the message: three replies to a conversation nobody has opened is
         one unread conversation. Without that key the panel fills with the
         same person's name while the meeting request underneath it scrolls
         out of sight.

         Quiet — no tone. See KINDS in notifications.js: a product that makes
         a noise for every message teaches people to mute it, and then the one
         thing that genuinely needed a sound is silent too. */
      const toFounder = side === 'mentor';
      await notify({
        role: toFounder ? 'founder' : 'mentor',
        sub: toFounder ? t.founderId : t.mentorId,
        kind: 'message',
        title: `${(toFounder ? t.mentorName : t.founderName) || 'Somebody'} sent a message`,
        body: (msg.text || '').slice(0, 160)
          || (msg.files?.length ? `${msg.files.length} attachment${msg.files.length > 1 ? 's' : ''}` : ''),
        href: toFounder ? `/app/messages/${t.mentorId}` : '/mentor',
        meta: { threadId: t.id },
        dedupeKey: `thread:${t.id}`,
      });
      return json(res, 201, { message: msg, thread: withClosure(chat.publicThread(t, s)) });
    }

    if (action === 'read' && req.method === 'POST') {
      if (side === 'admin') return json(res, 200, { ok: true, thread: withClosure(chat.publicThread(t, s), await closureFor(t)) });
      chat.markRead(t, side);
      return json(res, 200, { ok: true, thread: withClosure(chat.publicThread(t, s), await closureFor(t)) });
    }

    return json(res, 405, { error: 'method not allowed' });
  }

  /* ══════════════════════════════════════════════════════════════════════
     Support.

     (whoIs is defined below, next to the other session helpers.)

     The founder's Support widget and the mentor's both used to escalate into
     nothing: an id minted in the browser, a transcript dropped on the floor,
     and a promise that "a person will pick it up" made to no one. These are
     the routes that make that promise true — one store, and one console an
     administrator actually reads.

       GET   /api/support            my tickets  (admin: everybody's)
       POST  /api/support            open one, with the bot transcript attached
       GET   /api/support/:id        one ticket
       POST  /api/support/:id/reply  say something  (either side)
       POST  /api/support/:id/status administrator only
       POST  /api/support/:id/read   mark it seen
     ══════════════════════════════════════════════════════════════════════ */
  if (path === '/api/support' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (!s) return json(res, 401, { error: 'sign in' });
    return json(res, 200, {
      tickets: support.mine(s).map((t) => support.publicTicket(t, s)),
      topics: support.TOPICS,
      counts: s.role === 'admin' ? support.queueCounts() : undefined,
    });
  }

  if (path === '/api/support' && req.method === 'POST') {
    const s = sessionFromReq(req);
    if (!s) return json(res, 401, { error: 'sign in to contact support' });
    if (s.role === 'admin') {
      return json(res, 403, { error: 'administrators answer tickets rather than opening them' });
    }
    let raw = {};
    try { raw = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }

    /* The name and address on the ticket come from the account, not the body.
       A support queue where the sender is self-declared is a support queue
       that can be used to impersonate somebody. */
    const t = support.open({
      session: s,
      subject: raw?.subject,
      topic: raw?.topic,
      text: raw?.text,
      files: raw?.files,
      transcript: raw?.transcript,
      name: s.name || whoIs(s).name,
      email: whoIs(s).email,
    });
    if (!t) return json(res, 400, { error: 'a ticket needs a question in it' });

    console.log(`[SUPPORT] opened ${t.ref}  ${t.from.role}=${t.from.sub}  "${t.subject}"`);
    /* Every administrator who has the console open, immediately. A support
       queue that has to be refreshed to be noticed is a support queue that is
       noticed late. */
    publish('support-ticket', { ticket: support.publicTicket(t, { role: 'admin' }) },
      (c) => c.role === 'admin');
    return json(res, 201, { ticket: support.publicTicket(t, s) });
  }

  if (path.startsWith('/api/support/')) {
    const rest = path.slice('/api/support/'.length).split('/');
    const ticketId = decodeURIComponent(rest[0] ?? '');
    const action = rest[1] ?? '';

    const s = sessionFromReq(req);
    if (!s) return json(res, 401, { error: 'sign in' });
    const t = support.byId(ticketId);
    const side = t ? support.sideOf(t, s) : null;
    /* 404 rather than 403, for the same reason threads do it. */
    if (!t || !side) return json(res, 404, { error: 'no such ticket' });

    if (!action && req.method === 'GET') {
      return json(res, 200, { ticket: support.publicTicket(t, s) });
    }

    if (action === 'reply' && req.method === 'POST') {
      let raw = {};
      try { raw = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }
      const msg = support.reply(t, side, raw?.text, raw?.files, s.name || s.sub);
      if (!msg) return json(res, 400, { error: 'a reply needs some text or an attachment' });

      /* The other side, live: the person who asked, and every administrator. */
      publish('support-message', { ticketId: t.id, message: msg, status: t.status },
        (c) => c.role === 'admin' || (c.sub === t.from.sub && c.role === t.from.role));
      return json(res, 201, { message: msg, ticket: support.publicTicket(t, s) });
    }

    if (action === 'status' && req.method === 'POST') {
      if (side !== 'admin') return json(res, 403, { error: 'only an administrator can change a ticket status' });
      let raw = {};
      try { raw = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }
      if (!support.setStatus(t, raw?.status)) {
        return json(res, 400, { error: `status must be one of ${support.STATUSES.join(', ')}` });
      }
      publish('support-status', { ticketId: t.id, status: t.status },
        (c) => c.role === 'admin' || (c.sub === t.from.sub && c.role === t.from.role));
      return json(res, 200, { ticket: support.publicTicket(t, s) });
    }

    if (action === 'read' && req.method === 'POST') {
      support.markRead(t, side);
      return json(res, 200, { ok: true, ticket: support.publicTicket(t, s) });
    }

    return json(res, 405, { error: 'method not allowed' });
  }

  /* ══════════════════════════════════════════════════════════════════════
     Attachments.

     Two routes and one rule. Upload stores bytes and hands back a reference;
     the reference is then posted onto a message, into a meeting, or onto a
     support ticket. Download asks whether THIS session is a party to a
     conversation that references the file — not whether the id is valid.

     The upload route deliberately does not ask which conversation the file is
     for. It cannot: a founder attaches a deck before deciding to send it, and
     an upload that must name its destination up front is an upload that fails
     when they change their mind. A stored file nobody has referenced is
     unreachable by everyone, including whoever uploaded it, which is a safe
     place for it to sit.
     ══════════════════════════════════════════════════════════════════════ */
  if (path === '/api/files' && req.method === 'POST') {
    const s = sessionFromReq(req);
    if (!s) return json(res, 401, { error: 'sign in to attach a file' });

    let raw;
    try {
      /* base64 inflates by a third, and the JSON wrapper costs a little more.
         38 MB of body for a 25 MB document, and the store refuses anything
         past its own cap after decoding — this limit only stops the socket
         from reading forever. */
      raw = await readBody(req, 38 * 1024 * 1024);
    } catch (err) {
      return json(res, 413, {
        error: err.message === 'body too large'
          ? 'that file is too large to upload'
          : err.message,
      });
    }

    const list = Array.isArray(raw?.files) ? raw.files : [raw];
    if (!list.length) return json(res, 400, { error: 'no file in that request' });
    if (list.length > files.MAX_PER_MESSAGE) {
      return json(res, 400, { error: `up to ${files.MAX_PER_MESSAGE} files at a time` });
    }

    const stored = [];
    const failed = [];
    for (const item of list) {
      const out = files.put({ dataUrl: item?.dataUrl ?? item?.data, name: item?.name, by: s.sub });
      if (out.ok) stored.push(out.file);
      else failed.push({ name: String(item?.name ?? 'file').slice(0, 120), error: out.error });
    }
    /* Partial success is reported as such rather than collapsed into one
       verdict: four files attached and one refused for being a renamed .exe is
       a different message from "upload failed". */
    if (!stored.length) return json(res, 400, { error: failed[0]?.error ?? 'nothing could be stored', failed });
    return json(res, 201, { files: stored, failed });
  }

  if (path.startsWith('/api/files/') && req.method === 'GET') {
    const s = sessionFromReq(req);
    const fileId = decodeURIComponent(path.slice('/api/files/'.length).split('/')[0] ?? '');
    const q = new URL(req.url, 'http://x').searchParams;
    /* Three ways to be entitled to a file, and a caller only needs one:
       the conversation it was sent in, the meeting room it was dropped in, or
       the support ticket it was attached to. */
    const allowed = Boolean(fileId) && (
      /* Whoever uploaded it, always — otherwise the preview in the composer's
         own staging tray is a 404 for the person who just chose the image. */
      files.uploadedBy(s, fileId)
      || (s && chat.mayReadFile(s, fileId))
      || (meetingFileAllowed(s, fileId, q.get('meeting') ?? '')
        && await meetingFileUnderNda(s, q.get('meeting') ?? ''))
      || (s && support.mayReadFile(s, fileId))
      || idDocumentAllowed(s, fileId)
    );
    /* One answer for "not signed in", "no such file" and "not yours". Telling
       those apart is how a stranger finds out what other people have sent. */
    if (!allowed) return json(res, 404, { error: 'no such file' });

    const wantsInline = q.get('inline') === '1';
    if (!files.send(res, fileId, { download: !wantsInline })) {
      return json(res, 404, { error: 'no such file' });
    }
    return;
  }

  if (path === '/api/live') {
    const s = sessionFromReq(req);
    if (!s) return json(res, 401, { error: 'sign in for live updates' });
    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      /* Nginx and friends buffer by default, which turns a live stream into a
         batch delivered whenever the buffer happens to flush. */
      'x-accel-buffering': 'no',
    });
    const client = { res, role: s.role, sub: s.sub, at: Date.now() };
    liveClients.add(client);
    res.write(`retry: 3000\nevent: ready\ndata: ${JSON.stringify({ role: s.role })}\n\n`);
    req.on('close', () => liveClients.delete(client));
    return;
  }

  /* ══════════════════════════════════════════════════════════════════════
     Instant meeting requests — the handshake.

     A founder asks, the mentor answers, and on yes both are in the room
     immediately. Payment happens here, at request time, so that "accept" has
     nothing to wait for; a decline or an unanswered request refunds itself.
     ══════════════════════════════════════════════════════════════════════ */
  if (path === '/api/instant/request' && req.method === 'POST') {
    return startInstantMeeting(req, res);
  }

  /* ── may I ring this mentor right now, and why ──────────────────────────
     The founder's mentor page used to answer this on its own, out of the one
     field it had: `availableUntil` off the directory record. That field knows
     about presence and nothing else, so during a session these two had booked
     and paid for, the Instant option sat greyed out with "they are not at
     their desk" written under it.

     Asked of the server instead, because the second half of the answer — a
     confirmed booking whose hour has arrived — lives in a store the browser
     has no business reading. One round trip, the same answer the POST would
     give, so the button and the route cannot disagree. */
  if (path === '/api/instant/ready' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (s?.role !== 'founder') return json(res, s ? 403 : 401, { error: 'sign in as a founder' });
    const mentor = mentors.find((m) => m.id === String(url.searchParams.get('mentorId') ?? ''));
    if (!mentor) return json(res, 404, { error: 'unknown mentor' });
    if (sameHuman(mentor.id, s.sub)) {
      return json(res, 200, { ready: false, reason: 'self', present: false, booked: null });
    }
    const present = (mentor.availableUntil ?? 0) > Date.now();
    const slot = present ? null : await bookedSlotNow(s.sub, mentor.id);
    const blocker0 = instantBlocker(mentor);
    const paidOk = Boolean((await quoteFor(mentor).catch(() => null))?.isPaid);
    const blocker = blocker0 || (paidOk ? null : 'unpaid');
    return json(res, 200, {
      ready: !blocker && (present || Boolean(slot)),
      paidOnly: true,
      /* Which of the two reasons it is open, so the page can say the right
         sentence. A booked slot is a different fact from a mentor being at
         their desk and reads differently to the person looking at it. */
      reason: blocker ? blocker : present ? 'present' : slot ? 'booked_slot' : 'away',
      present,
      booked: slot ? { bookingId: slot.id, date: slot.date, utcHour: slot.utcHour } : null,
    });
  }

  /* Both of these are asked by both roles now, and the role is taken from the
     session rather than from which URL was called. `inbox` is what you must
     answer; `mine` is what you asked for and are waiting on. A mentor has both
     — invitations they sent, and requests they were sent — and before this a
     mentor calling /mine got "founders only" for their own outgoing invites. */
  if (path === '/api/instant/inbox' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (!s) return json(res, 401, { error: 'sign in first' });
    await expireInstant();
    return json(res, 200, { requests: await instant.incomingFor(s.role, s.sub) });
  }

  if (path === '/api/instant/mine' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (!s) return json(res, 401, { error: 'sign in first' });
    await expireInstant();
    const rows = await instant.outgoingFor(s.role, s.sub);
    return json(res, 200, { requests: s.role === 'founder' ? rows.map(hideRoomUntilStarted) : rows });
  }

  /* Both halves in one round trip, which is what a console opening actually
     wants: what is ringing, and what it is still waiting on. */
  if (path === '/api/instant/state' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (!s) return json(res, 401, { error: 'sign in first' });
    await expireInstant();
    const [incoming, outgoing] = await Promise.all([
      instant.incomingFor(s.role, s.sub),
      instant.outgoingFor(s.role, s.sub),
    ]);
    /* The guards above stop a self-ring being created. This drops one that
       already exists — a row written before they were added, or by a path
       that has not learnt about them yet. Without it, a founder who rang
       themselves before this fix keeps being rung by their own reload for the
       three minutes the request has left to live, which is the bug still
       happening as far as they are concerned. */
    const mine = (r) => !sameHuman(r.mentorId, r.founderId);
    const view = s.role === 'founder' ? hideRoomUntilStarted : (r) => r;
    return json(res, 200, {
      incoming: incoming.filter(mine).map(view),
      outgoing: outgoing.filter(mine).map(view),
    });
  }

  if (path.startsWith('/api/instant/') && req.method === 'POST') {
    const [requestId, rawAction] = path.slice('/api/instant/'.length).split('/');
    /* "confirm" is the word the console uses now; "accept" is the word every
       older client and test used. One action. */
    const action = rawAction === 'confirm' ? 'accept' : rawAction;
    const s = sessionFromReq(req);
    if (!s) return json(res, 401, { error: 'sign in first' });

    if (action === 'cancel') {
      /* Either role, because either role can be the one who asked. The guard
         that matters is inside instant.cancel(), which matches on the ASKER's
         id — so a mentor cannot withdraw a founder's request by knowing its
         id, and neither of them can withdraw one addressed to them. Checking
         the role here as well would only be a second, weaker copy of that.

         A founder may cancel while waiting for the confirm AND while waiting
         for a confirmed meeting to start. */
      const before = await instant.get(requestId);
      const cancelled = await instant.cancel(requestId, s.sub);
      if (cancelled && before && instant.open(before) && cancelled.status === 'cancelled') {
        await refundInstant(cancelled, 'the request was withdrawn');
        const { recipientId, recipientRole } = instant.parties(cancelled);
        publish('instant-cancelled', cancelled,
          (c) => c.role === recipientRole && c.sub === recipientId);
      }
      return json(res, 200, { request: s.role === 'founder' ? hideRoomUntilStarted(cancelled) : cancelled });
    }

    /* ── the mentor backs out after confirming ───────────────────────────
       Confirmed, then something came up. Better said now than left for the
       start window to run out with the founder watching it. */
    if (action === 'withdraw') {
      if (s.role !== 'mentor') return json(res, 403, { error: 'mentors only' });
      const gone = await instant.withdraw(requestId, s.sub);
      if (!gone) return json(res, 409, { error: 'not_open', detail: 'There is no confirmed meeting to cancel.' });
      await refundInstant(gone, 'the mentor could not start the meeting');
      publish('instant-update', hideRoomUntilStarted(gone),
        (c) => c.role === 'founder' && c.sub === gone.founderId);
      await notify({
        role: 'founder', sub: gone.founderId, kind: 'instant-answer',
        title: `${otherSideName(gone, 'founder')} can't start the meeting after all`,
        body: gone.priceInr > 0 ? 'You have been refunded in full.' : 'Nothing was charged. Book a time instead.',
        href: '',
        meta: { requestId: gone.id, status: gone.status, phase: 'cancelled' },
        dedupeKey: `instant:${gone.id}`,
      });
      return json(res, 200, { request: gone });
    }

    /* ── the mentor starts the meeting they confirmed ────────────────────
       The third step. The room is built here — not on confirm — so the
       founder's way in exists only once the mentor has opened it. */
    if (action === 'start') {
      if (s.role !== 'mentor') return json(res, 403, { error: 'only the mentor starts the meeting' });
      const blocked = mentorBlocked(s.sub);
      if (blocked) return json(res, blocked.status, blocked.body);
      const row = await instant.get(requestId);
      if (!row) return json(res, 404, { error: 'unknown request' });
      if (row.mentorId !== s.sub) return json(res, 403, { error: 'not your request' });
      if (row.status !== 'accepted') {
        return json(res, 409, {
          error: 'not_confirmed',
          status: row.status,
          detail: row.status === 'pending'
            ? 'Confirm the request before starting the meeting.'
            : `This request was ${row.status}.`,
        });
      }
      /* The confirm signed the agreement for this room; a start without one
         (a confirm that failed to record it) signs nothing and asks. */
      if (await ndaGate(res, s.sub, security.roomScope(row.meetingId))) return;

      let out;
      try {
        out = await instant.start(requestId, s.sub);
      } catch (err) {
        if (err.code === 'NOT_CONFIRMED') {
          return json(res, 409, { error: 'not_confirmed', status: err.status, detail: err.message });
        }
        return json(res, err.code === 'FORBIDDEN' ? 403 : 404, { error: err.message });
      }
      const r = out.request;
      if (out.tooLate) {
        await refundInstant(r, 'the mentor did not start the meeting in time');
        publish('instant-update', hideRoomUntilStarted(r), (c) => c.role === 'founder' && c.sub === r.founderId);
        await notify({
          role: 'founder', sub: r.founderId, kind: 'instant-answer',
          title: `${otherSideName(r, 'founder')} did not start the meeting`,
          body: r.priceInr > 0 ? 'You have been refunded in full.' : 'Nothing was charged. Book a time instead.',
          href: '',
          meta: { requestId: r.id, status: r.status, phase: 'expired' },
          dedupeKey: `instant:${r.id}`,
        });
        return json(res, 409, {
          error: 'too_late',
          request: r,
          detail: `The start window closed, so ${otherSideName(r, 'mentor').split(' ')[0]} has been released`
            + `${r.priceInr > 0 ? ' and refunded' : ''}.`,
        });
      }

      await openInstantRoom(r);
      if (!out.replayed) {
        await security.record({
          actor: { role: 'mentor', sub: r.mentorId, name: r.mentorName },
          action: 'meeting.started',
          target: { kind: 'room', id: r.meetingId, label: 'Instant meeting' },
          founderId: r.founderId, mentorId: r.mentorId, ip: clientIp(req),
          meta: { via: 'instant-start', requestId: r.id },
        }).catch(() => {});
        publish('instant-update', r, (c) => c.role === 'founder' && c.sub === r.founderId);
        await notify({
          role: 'founder', sub: r.founderId, kind: 'instant-started',
          title: `${otherSideName(r, 'founder')} started the meeting`,
          body: 'Join now — they are in the room.',
          href: joinPathFor(r, 'founder'),
          meta: { requestId: r.id, status: r.status, phase: 'started' },
          dedupeKey: `instant:${r.id}`,
        });
      }
      return json(res, 200, { request: r, meetingId: r.meetingId, replayed: Boolean(out.replayed) });
    }

    if (action === 'accept' || action === 'decline') {
      /* ── "when can you start?" ─────────────────────────────────────────
         A mentor confirming a founder's request answers two questions in one
         press: yes, and when. The second is the number that then counts down
         on the founder's screen, so it is checked here — before anything is
         written and before the NDA gate — rather than quietly rounded to a
         window nobody chose.

         Absent is allowed and means the middle one: a decline carries no time
         at all, and a console written before this existed is an open tab, not
         a bad request. */
      let startMins = null;
      if (action === 'accept') {
        let answerBody = {};
        try { answerBody = await readBody(req); } catch { /* the time is optional */ }
        const asked = answerBody?.startMins;
        if (asked !== undefined && asked !== null && asked !== '') {
          startMins = instant.startWindow(asked);
          if (!startMins) {
            return json(res, 400, {
              error: 'bad_start_window',
              detail: `Say when you can start: ${instant.START_WINDOWS.join(', ')} minutes.`,
              allowed: instant.START_WINDOWS,
            });
          }
        }
      }

      /* A mentor confirming is about to walk into the founder's room, so the
         platform agreement has to be in place first. The ring stays pending
         on a 428; the console shows the agreement and answers again. */
      if (action === 'accept' && s.role === 'mentor') {
        const blocked = mentorBlocked(s.sub);
        if (blocked) return json(res, blocked.status, blocked.body);
        if (await ndaGate(res, s.sub)) return;
      }
      let out;
      try {
        /* Also either role. instant.respond() matches on the RECIPIENT's id
           and throws FORBIDDEN otherwise, which is the same check done once
           in the place that has the row rather than twice in two places that
           have to agree about who is who. */
        out = await instant.respond(requestId, s.sub,
          action === 'accept' ? 'accepted' : 'declined', { startMins });
      } catch (err) {
        return json(res, err.code === 'FORBIDDEN' ? 403 : 404, { error: err.message });
      }
      const r = out.request;
      const { askerId, initiator } = instant.parties(r);
      const askerRole = initiator;

      if (out.replayed) {
        /* Answered already — a double-click, or a second tab. Say what it is. */
        return json(res, 200, {
          request: r,
          phase: instant.phaseOf(r),
          meetingId: r.status === 'accepted' && r.startedAt ? r.meetingId : null,
          replayed: true,
        });
      }

      if (r.status === 'accepted') {
        /* Confirming says it signs the NDA for this founder; this is where
           that becomes a record. For a ring the mentor sent, it was recorded
           when they sent it. */
        if (s.role === 'mentor') {
          const sig = await security.signNda(r.mentorId, {
            scope: security.roomScope(r.meetingId), method: 'instant-accept',
            ip: clientIp(req), userAgent: req.headers['user-agent'] ?? '',
            mentorName: r.mentorName, founderId: r.founderId,
          }).catch((err) => { log.warn(`  [SECURITY] NDA for ${r.meetingId} not recorded — ${err.message}`); return null; });
          if (sig && !sig.replayed) {
            await security.record({
              actor: { role: 'mentor', sub: r.mentorId, name: r.mentorName },
              action: 'nda.confirmed',
              target: { kind: 'room', id: r.meetingId, label: 'Instant meeting' },
              founderId: r.founderId, mentorId: r.mentorId, ip: clientIp(req),
              meta: { version: security.NDA_VERSION, via: 'instant-accept' },
            });
          }
        }

        /* A mentor's own (older) invitation: the founder's yes IS the start,
           so the room opens now, exactly as it always did. */
        if (r.startedAt) await openInstantRoom(r);
      } else {
        /* No is free. Too late is free too. */
        await refundInstant(r, out.tooLate ? 'nobody answered the request in time' : 'the request was declined');
      }

      /* The answer goes back to whoever asked. */
      const confirmedOnly = r.status === 'accepted' && !r.startedAt;
      publish('instant-update', askerRole === 'founder' ? hideRoomUntilStarted(r) : r,
        (c) => c.role === askerRole && c.sub === askerId);
      await notify({
        role: askerRole, sub: askerId, kind: 'instant-answer',
        title: confirmedOnly
          ? `${otherSideName(r, askerRole)} confirmed — starting in ${instant.startMinsOf(r)} min`
          : r.status === 'accepted'
            ? `${otherSideName(r, askerRole)} is joining now`
            : `${otherSideName(r, askerRole)} can't make it`,
        body: confirmedOnly
          ? `They said they can start in about ${instant.startMinsOf(r)} minutes. `
            + 'You can join the moment they do.'
          : r.status === 'accepted'
            ? 'The room is open — join when you are ready.'
            : 'Nothing was charged. Book a time instead.',
        href: r.status === 'accepted' && r.startedAt ? joinPathFor(r, askerRole) : '',
        meta: { requestId: r.id, status: r.status, phase: instant.phaseOf(r) },
        dedupeKey: `instant:${r.id}`,
      });
      return json(res, 200, {
        request: r,
        phase: instant.phaseOf(r),
        /* Only a started meeting has a room to go to. A confirm answers with
           null here, and the console shows Start. */
        meetingId: r.status === 'accepted' && r.startedAt ? r.meetingId : null,
        startBy: r.startBy ?? null,
      });
    }
  }

  /* ── the bell ────────────────────────────────────────────────────────────
     One feed per person, both roles, read and marked read through the same
     two routes. The session says who is asking; nothing is addressable by id
     from outside, so there is no feed anybody can request but their own. */

  if (path === '/api/notifications' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (!s) return json(res, 401, { error: 'sign in first' });
    const since = Number(url.searchParams.get('since') || 0) || 0;
    const limit = Number(url.searchParams.get('limit') || 40) || 40;
    return json(res, 200, await notifications.feedFor(s.role, s.sub, { since, limit }));
  }

  if (path === '/api/notifications/read' && req.method === 'POST') {
    const s = sessionFromReq(req);
    if (!s) return json(res, 401, { error: 'sign in first' });
    let body = {};
    try { body = await readBody(req); } catch { /* an empty body means all */ }
    const target = body?.all || !body?.ids ? 'all' : body.ids;
    return json(res, 200, await notifications.markRead(s.role, s.sub, target));
  }

  /* ── the people a mentor already knows ───────────────────────────────────
     Who an instant invitation may be addressed to, and the answer is never
     "anybody". A mentor cold-calling a stranger's screen is a notification
     nobody consented to; a mentor calling somebody they have a booking or an
     open conversation with is following up.

     Assembled from the two records of a real relationship — the bookings the
     Experts service holds and the message threads this gateway holds — so
     there is no separate contact list to keep in step with either. */
  if (path === '/api/mentor/contacts' && req.method === 'GET') {
    const s = sessionFromReq(req);
    if (s?.role !== 'mentor') return json(res, s ? 403 : 401, { error: 'mentors only' });
    return json(res, 200, { contacts: await contactsForMentor(s.sub) });
  }

  /* ── "I am here" ─────────────────────────────────────────────────────────
     The mentor console beats on this while it is open, and sends one last
     beat with `leaving` on the way out. That is what puts the mentor on the
     founder's instant board and takes them off it — see markMentorPresence().

     A POST rather than a GET because it changes something, and it answers
     with the console's whole status (live or not, why not, and how often to
     beat) so the switch, the banner and the timer all read from one place
     rather than three that can disagree. */
  if (path === '/api/mentor/presence' && req.method === 'POST') {
    const s = sessionFromReq(req);
    if (s?.role !== 'mentor') return json(res, s ? 403 : 401, { error: 'mentors only' });
    let body = {};
    try { body = await readBody(req); } catch { /* a bare beat is the common case */ }
    const state = markMentorPresence(s.sub, { leaving: Boolean(body?.leaving) });
    if (!state) return json(res, 404, { error: 'unknown mentor' });
    return json(res, 200, state);
  }

  /* ══════════════════════════════════════════ the mentor's government ID ══

     Every mentor profile in this product carries "Government ID ✓" and until
     now there was nothing behind it: an administrator ticked a box, and the
     document they had supposedly looked at existed in an email, a WhatsApp
     thread, or nowhere. The tick was the whole of the evidence.

     So: the mentor uploads the document through the ordinary attachment
     store — same allowlist, same magic-byte check, same 25 MB ceiling — and
     the record keeps a REFERENCE to it. Two rules make that safe:

       the file must already exist, and this session must be the one that
       uploaded it. `files.uploadedBy` is what proves the second, and it is
       why the reference cannot be forged by posting somebody else's file id.

       uploading a NEW document revokes the old tick. An administrator
       verified a document; replacing it replaces the thing they verified,
       and a tick that survives the evidence it was based on is worse than no
       tick at all. Same rule the profile PATCH already applies to a verified
       employment claim.

     Who may READ it is the other half, and it is narrow on purpose: the
     mentor who uploaded it, and an administrator. Not founders, not other
     mentors, and not anybody holding the id — see `idDocumentAllowed`. */
  if (path === '/api/mentor/id-document' && req.method === 'POST') {
    const s = sessionFromReq(req);
    if (s?.role !== 'mentor') return json(res, s ? 403 : 401, { error: 'mentors only' });
    const i = mentors.findIndex((m) => m.id === s.sub);
    if (i < 0) return json(res, 404, { error: 'unknown mentor' });

    let body;
    try { body = await readBody(req); } catch (err) { return json(res, 400, { error: err.message }); }

    const fileId = String(body?.fileId ?? '').trim();
    const rec = fileId ? files.meta(fileId) : null;
    if (!rec) return json(res, 400, { error: 'upload the document first' });
    if (!files.uploadedBy(s, fileId)) {
      /* The same answer as "no such file". Telling somebody their id names a
         real file belonging to somebody else is the difference between a
         refusal and an oracle. */
      return json(res, 400, { error: 'upload the document first' });
    }
    /* An identity document is a photograph or a PDF of one. A spreadsheet is
       not a refusal of the format, it is a sign the wrong file was picked. */
    if (rec.kind !== 'image' && rec.type !== 'application/pdf') {
      return json(res, 400, { error: 'a photo or a PDF of the document, please' });
    }

    const previous = mentors[i].idDoc;
    const next = shapeMentor({
      idDoc: {
        fileId, name: rec.name, type: rec.type, size: rec.size,
        docType: body?.docType, uploadedAt: Date.now(),
      },
      /* Replacing the document un-ticks the check it was the evidence for. */
      ...(mentors[i].idVerified ? { idVerified: false } : {}),
    }, mentors[i]);
    mentors[i] = next;
    saveMentors();

    /* The old file is left in the store rather than deleted. An administrator
       may be mid-review of it, and an audit trail that can be shortened by
       uploading a blank page is not one. */
    console.log(`  [ID] ${next.name} (${next.id}) uploaded a ${next.idDoc.docType} document`
      + `${previous ? ' (replacing an earlier one)' : ''}`);

    return json(res, 200, { idDoc: next.idDoc, idVerified: next.idVerified });
  }

  if (path === '/api/mentor/id-document' && req.method === 'DELETE') {
    const s = sessionFromReq(req);
    if (s?.role !== 'mentor') return json(res, s ? 403 : 401, { error: 'mentors only' });
    const i = mentors.findIndex((m) => m.id === s.sub);
    if (i < 0) return json(res, 404, { error: 'unknown mentor' });
    mentors[i] = shapeMentor({ idDoc: null, ...(mentors[i].idVerified ? { idVerified: false } : {}) }, mentors[i]);
    /* shapeMentor merges over the previous record, so a null has to be said
       twice — once in the patch and once here, past the merge. */
    mentors[i].idDoc = null;
    saveMentors();
    return json(res, 200, { idDoc: null, idVerified: mentors[i].idVerified });
  }

  /* Mentors used to ring founders from the console. That control is gone:
     a founder asks, the mentor confirms and starts. Said plainly rather than
     left as a 404 an old console would read as a network fault. */
  if (path === '/api/instant/invite' && req.method === 'POST') {
    return json(res, 410, {
      error: 'gone',
      detail: 'Mentors no longer start instant meetings. Founders request them; '
        + 'you confirm and start them from your console.',
    });
  }

  /* Process status and the feature processes' own output. Both were open to
     anybody: the second is every line a feature printed — request paths with
     booking and mentor ids, stack traces, file paths — and the first carries
     the last lines of a failing one. Nothing in the product's pages reads
     either; they are an operator's tools, so they answer an administrator,
     or the person at the machine on a loopback request. */
  if (path === '/api/status' || path.startsWith('/api/logs/')) {
    if (!isLoopback(req) && sessionFromReq(req)?.role !== 'admin') {
      return json(res, 403, { error: 'admin only' });
    }
    if (path === '/api/status') return json(res, 200, { services: snapshot() });
    return json(res, 200, { id: path.slice(10), lines: logs(path.slice(10)) });
  }
  /* The module URLs in this answer carry an idea, and it is the caller's own:
     a founder's current idea, an administrator's scratch text, or nothing for
     a health probe. It used to be one process-wide string — the last thing
     ANY founder saved — which put one founder's idea into another founder's
     framed feature, and into the answer of an unauthenticated health check. */
  if (path === '/api/health') return json(res, 200, await aggregateHealth(await ideaOf(sessionFromReq(req))));

  /* ------------------------------------------- open a feature on its own */
  if (path.startsWith('/go/')) {
    const target = MODULES.find((m) => m.id === path.slice(4));
    if (!target) return json(res, 404, { error: 'unknown module' });
    /* Carries the idea, so a feature opened in its own tab behaves the same
       as one opened in the shell. A path on this origin, not a loopback port —
       the whole point of the proxy. */
    res.writeHead(302, { location: moduleUrl(target, undefined, { idea: await ideaOf(sessionFromReq(req)) }) });
    return res.end();
  }

  /* ------------------------------------------------------------- portals */
  /* The product opens on the landing page, and the role picker is one click
     behind it.

     It was the other way round: / was the picker, so the first thing a
     stranger met was a card asking whether they were a Founder or a Mentor —
     a question about a product nothing had yet described, because everything
     that described it lived at /app behind a sign-in. The argument for signing
     up was only readable once you had.

     So / is the case, /sign-in is the choice, and the two are not the same
     page any more. Founder, Mentor and Administrator are still three
     applications behind one door; the door is just no longer the doorstep.

     Each portal is a standalone document with its own React off a CDN, so
     they are served at clean paths rather than framed. Only the admin portal
     asks for a password; the other two are role choices, not credentials. */
  /* ══════════════════════════════════════════════════ the published policy ══
     The terms and the privacy policy, as pages rather than as an API.

     Both were already readable inside the product — /api/terms, painted by
     React in the payment sheet and the mentor console. That serves somebody
     who already has an account and nobody else: a founder deciding whether to
     hand over a card, and a payment provider verifying the site, both arrive
     signed out, and a crawler does not run JavaScript.

     Rendered here from the same objects the in-product sheets use, so there
     is no second copy of a clause to fall out of date. Cached for an hour:
     the text changes when somebody edits a source file and deploys, which is
     not something a browser needs to re-check every minute.

     The static build writes these two files into dist/ as well. That is not
     redundancy for its own sake — the marketing domain is served by the
     static host, and a compliance crawler hitting a sleeping free-tier
     gateway gets a timeout it reports as "page not reachable". */
  /* The page a team member's ID-card QR opens: valwithproof.com/proof/VWP001.
     One static document; it asks /api/team/verify/:id who that is. */
  if (/^\/proof\/[A-Za-z0-9]{1,12}\/?$/.test(path)) {
    if (await sendFile(res, join(SHELL, 'portals', 'team-proof.html'))) return;
  }

  if (path === '/terms' || path === '/privacy') {
    res.writeHead(200, {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=3600',
      'x-content-type-options': 'nosniff',
    });
    return res.end(path === '/terms' ? termsPage() : privacyPage());
  }

  const portal = {
    /* What the product is, for somebody who has not signed in to anything. */
    '/': 'home.html',
    '/sign-in': 'sign-in.html',
    /* The founder door. Bookings, meetings and message threads all need an
       owner — see the founder routes above. Clicking "Founder" on the role
       picker lands here rather than straight in the app. */
    '/founder': 'founder-auth.html',
    '/mentor': 'mentor-portal.html',
    /* The third door. An investor is an account on the mentor's terms — they
       apply, they wait, an administrator decides — so their portal is the
       mentor console's twin rather than a section of the founder app. */
    '/investor': 'investor-portal.html',
    /* The same document, entered from the founder's side. Two roles look at
       one set of introduction records — the meeting room's rule, for the
       meeting room's reason: give them two codebases and the two views drift
       apart. Which half paints is decided by the session, not by the path. */
    '/intros': 'investor-portal.html',
    '/admin': 'admin-portal.html',
    /* The meeting room is one document with two roles rather than one per
       side. Both people are in the same meeting; giving them two codebases
       to disagree in is how the two views drift apart. */
    '/meeting': 'meeting-room.html',
  }[path];
  if (portal) {
    if (await sendFile(res, join(SHELL, 'portals', portal))) return;
    /* Say so rather than quietly falling through to the landing page — a
       missing sign-in file must not read as "no gate today". */
    res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    return res.end(`Missing portal document: shell/portals/${portal}`);
  }

  /* -------------------------------------------------------------- the app */
  /* The shell is one document. /app is the landing page; /app/:module swaps
     the main pane for a framed feature. Same chrome either way — which is why
     the sidebar is visible on the marketing page too. The shell checks for a
     role of its own before it paints; this route does not gate, because the
     check that matters is the one in the document. */
  if (path === '/app' || path.startsWith('/app/')) {
    /* This route used not to gate, because the check that mattered was the
       one in the document: a founder was a role, and a role marker in
       sessionStorage was the whole of it.

       That stopped being enough once a founder owned things: paid bookings,
       meeting rooms, private message threads with mentors. A marker in
       storage is something the browser owns, and none of those may be
       reachable by editing it. So the gate is here now, on the server, where
       the session actually lives.

       Mentors and administrators keep their own sessions and are let through
       — there is no reason to bounce them out of the product they are part
       of. */
    const s = sessionFromReq(req);
    if (!s) {
      res.writeHead(302, { location: '/founder', 'cache-control': 'no-store' });
      return res.end();
    }
    if (await sendFile(res, join(SHELL, 'index.html'))) return;
  }

  /* Browsers ask for /favicon.ico whether or not a page declares an icon, and
     Google's crawler asks for it whether or not a browser did. Without this the
     request 404s on every single page load and puts a red line in the console
     of a product that otherwise has none — which is worse than it sounds,
     because "there is always an error in the console" is how a real error stops
     being noticed.

     Both root paths are handled here rather than left to the static branch
     below, because they must answer with the RIGHT BYTES rather than whatever
     file happens to share the name. This route used to serve favicon.svg under
     the .ico URL: browsers cope, since they sniff the content, but a crawler
     that asked for an icon and was handed an SVG labelled image/x-icon is
     entitled to discard it — and a discarded icon is a blank square next to
     your result in Google.

     So: a real multi-resolution .ico for /favicon.ico, a real 48×48 PNG for
     /favicon.png, and the SVG only as the last resort for a deploy where the
     rasters were not generated. `wanted` is checked first every time, which is
     what makes this correct rather than lucky. */
  if (path === '/favicon.ico' || path === '/favicon.png') {
    const wanted = join(SHELL, path.slice(1));
    for (const icon of [wanted, join(SHELL, 'assets', 'favicon.svg')]) {
      if (existsSync(icon) && await sendFile(res, icon, { store: 'public, max-age=86400' })) return;
    }
    /* No icon file at all: 204 rather than 404. There is nothing here, that is
       fine, and it is not a thing to log an error about. */
    res.writeHead(204);
    return res.end();
  }

  /* ------------------------------------------------------------- static */
  const rel = normalize(path).replace(/^(\.\.[/\\])+/, '').replace(/^[/\\]+/, '');
  const file = join(SHELL, rel);
  if (file.startsWith(SHELL) && existsSync(file)) {
    /* `vendor/` is React, ReactDOM and the JSX compiler, pinned by version and
       byte-identical forever. A year, and immutable, because a change to any
       of them is a new filename rather than new bytes at the old one.
       `assets/` is this product's own CSS and JS, which changes with a deploy
       and gets a short cache instead — unless the URL carries the content
       hash the build stamps on it (`?v=`, scripts/build.js), in which case a
       new version is a new URL and a year is safe. Unversioned assets are
       served from cache while they revalidate, so a revisit never waits. */
    const store = rel.startsWith('vendor/') || (rel.startsWith('assets/') && url.searchParams.has('v'))
      ? 'public, max-age=31536000, immutable'
      : rel.startsWith('assets/') ? 'public, max-age=60, stale-while-revalidate=86400' : 'no-cache';
    if (await sendFile(res, file, { store })) return;
  }

  res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
  res.end(`Not found: ${path}`);
}

/* Every request goes through one guard. A route that throws used to become an
   unhandled rejection: the [CRASH] line in the log, and — worse — a response
   that was never written, so the socket hung until the server's request
   timeout. The commonest trigger was a malformed escape in a path id
   (`/api/files/%E0`), which makes decodeURIComponent throw. Now the client
   gets an answer: 400 for a URL that cannot be decoded, 500 for anything else,
   logged once. */
const server = createServer(async (req, res) => {
  try {
    await handleRequest(req, res);
  } catch (err) {
    const malformed = err instanceof URIError;
    if (!malformed) log.error(`  [HTTP] ${req.method} ${String(req.url || '').split('?')[0].slice(0, 120)} failed — ${err?.message ?? err}`);
    if (!malformed) sentry.captureException(err, { request: { method: req.method, url: req.url } });
    if (res.headersSent || res.writableEnded) { if (!res.writableEnded) res.end(); return; }
    try {
      json(res, malformed ? 400 : 500, malformed
        ? { error: 'bad_request', detail: 'The address contains an invalid escape sequence.' }
        : { error: 'internal_error', detail: 'Something went wrong on our side. Try again in a moment.' });
    } catch { /* the socket is already gone */ }
  }
});

/* ------------------------------------------------------------------ boot -- */

/* ── surviving the things that are not bugs ──────────────────────────────
   Installed before the listener, so a failure during startup is reported
   rather than printed as a bare stack by Node's default handler.

   The three this catches, in the order they actually happen on a hosted
   deploy: a rejected promise from an upstream (Supabase, Razorpay, SMTP,
   Google) taking down every other in-flight connection; an EPIPE from writing
   to a log stream the platform detached during a rolling deploy; and a
   client that hung up mid-response. None of those is a reason for the
   gateway to stop serving, and until now all three were.

   `onFatal` runs only for the case that IS fatal — an uncaught exception
   that is not a stream error — and its one job is to take the three child
   processes down with us rather than leave them orphaned on their ports for
   the next boot to collide with. */
installCrashHandlers({ onFatal: () => { try { stopAll(); } catch { /* nothing left to stop */ } } });

log.banner('\n  ValWithProof\n  ─────────────────────────────────────────────');
/* Make sure an administrator exists before anything can be dialed. No password
   is ever compiled into the product; it comes from the environment, or is
   generated once and printed just below. */
const admin = await ensureAdminSeed();
startAll();
watch();
/* The Experts engine writes its own store in its own process; this is what
   carries those files to Supabase on a host with no disk. A no-op unless
   VWP_STATE_SYNC is on. */
mirrorState();
/* The 15-minute meeting reminder. A no-op unless SMTP_HOST is configured, and
   it says which it is in the banner below rather than failing silently — the
   mentor portal has been promising these emails since it was written, and a
   promise nobody can verify from the outside is how it went unkept.

   `mentorById` is handed in because the verified-mentor registry lives in this
   file; passing it keeps reminders.js from importing this module and this
   module from importing it back. */
/* ── the settlement layer needs to see meetings ──────────────────────────
   It decides whether a mentor is owed anything, and the only honest evidence
   of that is the attendance log on the meeting record. That record lives in
   this file, in memory; the money layer lives under money/ and must not
   import this one — so the lookup is handed in rather than imported out.

   One function, one direction, no cycle: settlement.js can ask about a
   meeting and can do nothing else to it. */
settlement.useMeetingSource((expertBookingId) =>
  meetings.find((m) => m.expertBookingId === expertBookingId) ?? null);

/* Every minute: judge the meetings whose hour has finished, release the
   payouts whose hold has elapsed, and chase anything the provider has gone
   quiet about. A mentor who did not turn up produces a founder's refund here
   without anybody having to complain first. */
settlement.startSettlement();

/* Who has signed the current Mentor Confidentiality Agreement, read once so
   the instant-meeting blocker can answer without a round trip. A store that
   cannot be read leaves the set empty, which fails closed: nobody is ringable
   until they sign again, rather than everybody being ringable unsigned. */
try {
  const n = await security.primeNdaCache();
  log.info(`  [SECURITY] ${n} mentor(s) on the current NDA (${security.NDA_VERSION})`);
} catch (err) {
  log.warn(`  [SECURITY] could not read NDA signatures — ${err.message}`);
}

/* ── "you have no availability" ─────────────────────────────────────────
   Once a day, every verified mentor who has no bookable hour ahead of them is
   told so in the bell — founders can only book hours a mentor has opened, so
   an empty calendar is a mentor nobody can schedule. The dedupe key carries
   the date, so it is one reminder a day, not one per sweep, and it stops the
   day they open hours. Mentors still finishing first sign-in are skipped:
   they have not reached the console yet. */
function hasFutureHours(m, now = Date.now()) {
  return Object.entries(m?.avail ?? {}).some(([d, hs]) => Array.isArray(hs)
    && hs.some((h) => Date.parse(`${d}T00:00:00Z`) + Number(h) * 3600_000 > now));
}
const availNotified = new Set();      // `${mentorId}:${day}` already told this process
const payoutNotified = new Set();
async function sweepAvailability(now = Date.now()) {
  const day = new Date(now).toISOString().slice(0, 10);
  /* Payment setup: once a day, a verified mentor with nowhere to send their
     share (no UPI id under manual payouts) is reminded. Under Razorpay Route
     the account lives elsewhere, and `legacy` says so — skipped then. */
  for (const m of mentors) {
    if (m.status !== 'active' || m.onboarding === 'required') continue;
    const key = `${m.id}:${day}`;
    if (payoutNotified.has(key)) continue;
    const d = await payoutDetails(m.id).catch(() => null);
    if (!d || d.legacy || d.configured) continue;
    payoutNotified.add(key);
    await notify({
      role: 'mentor', sub: m.id, kind: 'payout-missing',
      title: 'Finish your payment setup',
      body: 'Add the UPI ID your share of paid sessions is sent to — until then there is nowhere to pay you.',
      href: '/mentor', meta: { reason: 'no-payout-details' },
      dedupeKey: `payout-missing:${m.id}:${day}`,
    });
  }
  for (const m of mentors) {
    if (m.status !== 'active' || m.onboarding === 'required' || hasFutureHours(m, now)) continue;
    const key = `${m.id}:${day}`;
    if (availNotified.has(key)) continue;
    availNotified.add(key);
    await notify({
      role: 'mentor', sub: m.id, kind: 'availability-missing',
      title: 'Set your availability',
      body: 'You have no open hours coming up, so founders cannot book a session with you. '
        + 'Open a few hours under Availability.',
      href: '/mentor', meta: { reason: 'no-future-hours' },
      dedupeKey: `avail-missing:${m.id}:${day}`,
    });
  }
}
{
  const runAvail = () => sweepAvailability().catch((err) =>
    console.log(`  !! availability reminder sweep failed: ${err.message}`));
  setTimeout(runAvail, 30_000).unref();
  setInterval(runAvail, 60 * 60_000).unref();
}

startReminders({
  mentorById: (id) => mentors.find((m) => m.id === id) ?? null,
  /* The sweep stores its own notifications — it has to, so a console that was
     closed still finds them — and hands each one back here to go out live.
     `publish` lives in this file and the sweep is not going to import it: the
     callback is what keeps reminders.js unaware that there is a socket. */
  onNotify: (row) => {
    if (row) publish('notification', row, (c) => c.role === row.role && c.sub === row.sub);
  },
});

/* ── socket-level noise, and the one socket error that is not noise ──────
   A malformed request line, a TLS handshake sent to a plaintext port, a
   scanner probing the container: node emits `clientError` for all of them and
   prints a stack if nobody is listening. They are not this product's problem
   and they should not look like one in the log. Answer 400 and move on. */
server.on('clientError', (err, socket) => {
  log.debug(`  [HTTP] client error ${err?.code ?? err?.message ?? 'unknown'}`);
  if (socket.writable && !socket.destroyed) {
    try { socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n'); }
    catch { socket.destroy(); }
  } else socket.destroy();
});

/* The listener itself failing is the one that has to be readable. EADDRINUSE
   in a container almost always means the previous instance has not finished
   shutting down, and the default message ("listen EADDRINUSE") sends people
   looking for a bug in their own code. */
server.on('error', (err) => {
  if (err?.code === 'EADDRINUSE') {
    log.error(`\n  Port ${GATEWAY_PORT} is already in use.`);
    log.error('  Another copy of the gateway is probably still shutting down.');
    log.error('  Set GATEWAY_PORT (or PORT) to a free port, or stop the other one.\n');
    process.exit(1);
  }
  if (err?.code === 'EACCES') {
    log.error(`\n  Not allowed to bind ${HOST}:${GATEWAY_PORT}. Ports below 1024 need privileges.\n`);
    process.exit(1);
  }
  log.error(`  [HTTP] server error — ${err?.message ?? err}`);
});

server.listen(GATEWAY_PORT, HOST, () => {
  const shown = PUBLIC_URL || `http://localhost:${GATEWAY_PORT}`;
  /* What it actually bound, not what it hoped to. Deployed, this is the line
     that tells you whether the container is reachable at all: 0.0.0.0 accepts
     from outside itself and 127.0.0.1 does not, and that difference is
     otherwise invisible until the platform's health check fails. */
  log.banner(`  Listening    ${HOST}:${GATEWAY_PORT}${HOST === '127.0.0.1' ? '   (loopback — local only)' : ''}`);
  log.banner(`  Sign in      ${shown}`);
  log.banner(`  App shell    ${shown}/app       (founder)`);
  log.banner(`  Mentor       ${shown}/mentor`);
  log.banner(`  Admin        ${shown}/admin     (username + password)`);
  /* Two lines that answer the two questions a deploy log is actually asked.

     "Why can I not see the line I am looking for" — the level. Printed
     unconditionally, because a log that has been turned down without saying
     so is indistinguishable from a process that has stopped working.

     "Is this taking real money" — the provider. A simulated payment and a
     live one look identical in every other line of output, and finding out
     which one a deployment is on by making a booking is not a test anybody
     should have to run. */
  log.banner(`  Logging      ${log.levelName()}${log.levelName() === 'info' ? '   (VWP_LOG_LEVEL=debug for per-request tracing)' : ''}`);
  log.banner(`  Errors       ${sentry.enabled() ? "reported to Sentry" : "not reported (set SENTRY_DSN)"}`);
  log.banner(`  Payments     razorpay · ${paymentsMode()}`);
  /* Said next to it, because the two are separately configurable and the
     dangerous state is the one where money comes IN and cannot go OUT. */
  log.banner(`  Payouts      ${payoutsMode()}`);
  log.banner('  ─────────────────────────────────────────────');
  if (admin.kind === 'generated') {
    log.banner('  ADMINISTRATOR — no VWP_ADMIN_PASSWORD was set, so one account');
    log.banner('  was created. This is shown ONCE. Save it now:');
    log.banner(`\n      username   ${admin.user}`);
    log.banner(`      password   ${admin.password}\n`);
    log.banner('  Set VWP_ADMIN_PASSWORD in .env to choose your own instead.');
    log.banner('  ─────────────────────────────────────────────');
  } else if (admin.kind === 'env-list') {
    log.banner(`  Admin        ${admin.users.map((u) => `'${u}'`).join(', ')} — from VWP_ADMIN_ACCOUNTS`);
  } else if (admin.kind === 'builtin') {
    /* The one line in this banner that is not information. These accounts are
       known to anyone who has read the source, and an administrator can verify
       any mentor, change the platform fee and release any payout — so a deploy
       that reaches a public address on the shipped default has an open door on
       it.

       On a laptop that is a convenience worth having: `npm start` on a fresh
       clone opens the admin console with no setup step. The warning below is
       enough there, because the only person who can reach it is the person who
       started it.

       Anywhere that is not a laptop, a warning is not enough. A warning is a
       thing that scrolls past in a deploy log. See the refusal below. */
    log.banner(`  Admin        ${admin.users.map((u) => `'${u}'`).join(', ')} — BUILT-IN DEFAULT PASSWORDS`);
    log.banner('  ─────────────────────────────────────────────');
    log.banner('   These administrator passwords ship with the product and');
    log.banner('     are therefore public. An administrator can verify any');
    log.banner('     mentor, change the platform fee and release any payout.');
    log.banner('     Before this is reachable by anyone you have not met, set');
    log.banner('     VWP_ADMIN_ACCOUNTS in .env to your own credentials:');
    log.banner('');
    log.banner('         VWP_ADMIN_ACCOUNTS=000001:<a long random password>');
    log.banner('');

    /* ── the refusal ────────────────────────────────────────────────────
       Three independent signals that this process is not somebody's laptop.
       Any one of them plus the shipped passwords is a public admin console,
       and the right behaviour is to not come up at all.

       Refusing rather than warning, because the failure this prevents is
       silent: a deploy with a warning in the log looks exactly like a deploy
       without one, right up until somebody else verifies themselves as a
       mentor. A server that will not start is a five-minute problem. A server
       that started with a public admin password is not.

       VWP_ALLOW_DEFAULT_ADMIN=yes overrides it, deliberately spelled out and
       deliberately ugly, for the case where somebody is demoing on a LAN and
       means it. */
    const bound = String(HOST) === '0.0.0.0' || String(HOST) === '::';
    const isProd = String(process.env.NODE_ENV || '').toLowerCase() === 'production';
    const isPublic = /^https:\/\//i.test(PUBLIC_URL);
    const override = String(process.env.VWP_ALLOW_DEFAULT_ADMIN || '').toLowerCase() === 'yes';

    if ((bound || isProd || isPublic) && !override) {
      const why = [
        bound && `it is bound to ${HOST}, which accepts connections from other machines`,
        isProd && 'NODE_ENV=production',
        isPublic && `PUBLIC_URL is ${PUBLIC_URL}`,
      ].filter(Boolean);
      log.banner('  ─────────────────────────────────────────────');
      log.banner('  REFUSING TO START.');
      log.banner('');
      log.banner('  This process is not a laptop:');
      for (const line of why) log.banner(`      · ${line}`);
      log.banner('');
      log.banner('  and it is using the administrator passwords that ship in the');
      log.banner('  source. Those two facts together are a public admin console.');
      log.banner('');
      log.banner('  Set your own before starting again:');
      log.banner('');
      log.banner('      VWP_ADMIN_ACCOUNTS=000001:<a long random password>');
      log.banner('');
      log.banner('  Or, to have one generated and printed once instead:');
      log.banner('');
      log.banner('      VWP_ADMIN_BUILTIN=off');
      log.banner('');
      log.banner('  If you really mean it — a demo on a trusted network, say —');
      log.banner('  VWP_ALLOW_DEFAULT_ADMIN=yes will let this through.');
      log.banner('  ─────────────────────────────────────────────\n');
      process.exit(1);
    }
  } else if (admin.kind === 'env') {
    log.banner(`  Admin        '${admin.user}' — password from VWP_ADMIN_PASSWORD`);
  } else {
    log.banner(`  Admin        '${admin.user}' — using the stored credential`);
  }
  const waiting = mentors.filter((m) => m.status === 'pending').length;
  log.banner(`  Mentors      ${mentors.length} application${mentors.length === 1 ? '' : 's'} on file`
    + `, ${waiting} awaiting verification`);
  /* SERVICE_IDS is null when nothing was switched off, which is the laptop
     case and the sentence that was always printed. A deploy that ships only
     the meeting system should not claim three features are on their way. */
  if (SERVICE_IDS === null) {
    log.banner('  Three features are booting. The shell shows each one as it');
    log.banner('  comes up; Reports takes longest because of its index.\n');
  } else if (SERVICE_IDS.length === 0) {
    log.banner('  Features     none — VWP_SERVICES is set. The meeting system,');
    log.banner('  the mentor portal and the admin console are all served from');
    log.banner('  this process and do not need them.\n');
  } else {
    log.banner(`  Features     ${SERVICE_IDS.join(', ')} — the rest are off (VWP_SERVICES).\n`);
  }
});

/* Vite talks to its dev client over a WebSocket. Without this the page still
   works and the console fills with reconnect failures, which is the kind of
   noise that sends people looking for a bug that is not there. */
server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url, `http://${req.headers.host ?? 'localhost'}`);
  const rule = proxyFor(url.pathname.replace(/\/{2,}/g, '/'));
  /* A compiled feature has no dev-client socket to upgrade to, and a remote
     one is a REST API with no socket either. This handler exists for Vite's
     dev client and nothing else. */
  if (!rule || rule.dir || rule.remote) { socket.destroy(); return; }

  const upstream = httpRequest({
    host: '127.0.0.1',
    port: rule.port,
    method: req.method,
    path: upstreamPath(rule, url),
    headers: { ...req.headers, host: `127.0.0.1:${rule.port}` },
  });

  upstream.on('upgrade', (upRes, upSocket, upHead) => {
    socket.write(
      `HTTP/1.1 101 Switching Protocols\r\n`
      + Object.entries(upRes.headers).map(([k, v]) => `${k}: ${v}`).join('\r\n')
      + '\r\n\r\n',
    );
    if (upHead?.length) socket.unshift(upHead);
    upSocket.pipe(socket);
    socket.pipe(upSocket);
    upSocket.on('error', () => socket.destroy());
    socket.on('error', () => upSocket.destroy());
  });
  upstream.on('error', () => socket.destroy());
  if (head?.length) upstream.write(head);
  upstream.end();
});

let closing = false;
function shutdown(signal) {
  if (closing) return;
  closing = true;
  console.log(`\n  ${signal} — stopping three features and the gateway.`);
  stopAll();
  /* The debounced state push, forced and waited on. Anything still sitting
     in that timer leaves with the container, and on a deploy with no disk
     that is somebody's account. Bounded by the sync's own 8s request
     timeout, which is well inside any platform's grace period. */
  const saved = flushState().catch(() => {});
  saved.finally(() => server.close(() => process.exit(0)));
  setTimeout(() => saved.finally(() => process.exit(0)), 4000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('exit', () => stopAll());

/* ─────────────────────────────────────────────────────────────
   Bridge to the Python intelligence pipeline.

   One short-lived process per call, JSON in on stdin, JSON out on stdout.
   No long-running Python service to supervise, and a crash in the pipeline
   can never take the web server down with it.
   ───────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { PYTHON, PIPELINE } from './config.js';

const TIMEOUT_MS = 10_000;

export class PipelineError extends Error {
  constructor(message, detail) {
    super(message);
    this.name = 'PipelineError';
    this.detail = detail;
  }
}

export function call(payload) {
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawn(PYTHON, [PIPELINE], {
        stdio: ['pipe', 'pipe', 'pipe'],
        /* Both ends of this pipe have to agree on UTF-8, and only one of them
           did. Python encodes a piped stdout with the LOCALE encoding — cp1252
           on a Windows machine — while the code below has always decoded these
           buffers as UTF-8. run.py now forces its own streams, and these two
           variables force them again from the outside, so an interpreter
           launched some other way (an older copy on PATH, a wrapper script)
           lands in the same place. PYTHONUTF8=1 is the interpreter-wide switch;
           PYTHONIOENCODING is the older one that works on 3.6 too. Belt and
           braces on purpose: the failure they prevent is silent until a founder
           types a rupee sign. */
        env: { ...process.env, PYTHONUTF8: '1', PYTHONIOENCODING: 'utf-8' },
      });
    } catch (err) {
      return reject(new PipelineError(`cannot start ${PYTHON}`, err.message));
    }

    /* Decode on the stream rather than in `out += d`. Implicit Buffer→string
       coercion splits multi-byte characters across chunk boundaries and leaves
       a replacement character in the middle of a word; setEncoding keeps a
       decoder that holds the partial sequence until the rest of it arrives. */
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');

    let out = '', err = '', settled = false;
    const finish = fn => (...a) => { if (!settled) { settled = true; clearTimeout(timer); fn(...a); } };
    const ok = finish(resolve), fail = finish(reject);

    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      fail(new PipelineError('pipeline timed out', `${TIMEOUT_MS}ms`));
    }, TIMEOUT_MS);

    child.stdout.on('data', d => { out += d; });
    child.stderr.on('data', d => { err += d; });

    child.on('error', e => fail(new PipelineError(
      e.code === 'ENOENT'
        ? `python not found — set PYTHON=<path> (tried "${PYTHON}")`
        : 'pipeline failed to start', e.message)));

    child.on('close', code => {
      if (code !== 0) return fail(new PipelineError(`pipeline exited ${code}`, pythonFault(err)));
      try {
        const parsed = JSON.parse(out);
        if (parsed.ok === false) return fail(new PipelineError(parsed.error || 'pipeline error', err.trim()));
        ok(parsed);
      } catch {
        fail(new PipelineError('pipeline returned invalid JSON', out.slice(0, 500)));
      }
    });

    child.stdin.on('error', () => {});   // ignore EPIPE if the child died early
    child.stdin.end(JSON.stringify(payload));
  });
}

/**
 * The one line of a Python traceback that says what went wrong.
 *
 * The old code sent the first 500 characters of stderr, which for a traceback
 * is 500 characters of File/line/File/line — every frame except the last, and
 * the last is the only one carrying the exception. A founder saw four absolute
 * paths through their own Python installation and no error message, because the
 * message had been cut off past the character limit.
 *
 * Tracebacks end with the exception; anything else is passed through as-is.
 */
function pythonFault(stderr) {
  const text = String(stderr ?? '').trim();
  if (!text) return '';
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (!/^Traceback \(most recent call last\)/.test(lines[0] ?? '')) return text.slice(0, 500);

  /* Walk back to the first line that is not part of the frame listing. A frame
     is `  File "…", line N, in name` followed by the indented source line. */
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i].trim();
    if (!line || /^File ".*", line \d+/.test(line)) continue;
    if (/^[A-Za-z_][\w.]*(Error|Exception|Exit|Interrupt|Warning)\b/.test(line)) {
      return line.slice(0, 500);
    }
    /* Not an exception name — the deepest source line. Keep looking up. */
  }
  return lines[lines.length - 1].trim().slice(0, 500);
}

/* ── memo ──────────────────────────────────────────────────────────────────
   The pipeline is a pure function of its input — json, os, re and sys, no
   clock, no randomness — so the same payload always gives the same answer.
   Starting a Python interpreter is the slowest thing this server does, and
   on a small hosted instance it is most of a second; asking the same question
   twice (a re-render, a back button, two tabs) should not pay for it twice.
   Concurrent identical calls share one process, too. Failures are not kept. */
const MEMO_MAX = 200;
const MEMO_TTL_MS = 10 * 60_000;
const memo = new Map();   // payload JSON → { at, promise }

function cached(payload, ttl = MEMO_TTL_MS) {
  const key = JSON.stringify(payload);
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < ttl) {
    memo.delete(key); memo.set(key, hit);          // LRU: refresh position
    return hit.promise.then(fresh);
  }
  const promise = call(payload);
  memo.set(key, { at: Date.now(), promise });
  if (memo.size > MEMO_MAX) memo.delete(memo.keys().next().value);
  promise.catch(() => { if (memo.get(key)?.promise === promise) memo.delete(key); });
  return promise.then(fresh);
}
/* Callers decorate what they get back (routes.js folds mentor records into
   `ranked`), so each one receives its own copy, never the memo's. */
const fresh = r => structuredClone(r);

export const analyze = brief => cached({ op: 'analyze', brief });
export const rankMentors = (brief, mentors, window, limit) =>
  cached({ op: 'rank', brief, mentors, window, limit });
export const match = (brief, mentors, window, limit) =>
  cached({ op: 'match', brief, mentors, window, limit });
/* /api/health is what the gateway's supervisor polls. The interpreter's
   version does not change while the process lives, so one real check every
   five minutes is plenty — it used to spawn Python on every probe. */
export const health = () => cached({ op: 'health' }, 5 * 60_000);

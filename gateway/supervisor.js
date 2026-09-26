/* ─────────────────────────────────────────────────────────────────────────
   Process supervisor.

   Starts each vendored feature in its own process, watches it, and keeps a
   short ring buffer of its output so a failure can be read in the browser
   instead of hunted for in a terminal.

   Deliberately not a restart-forever loop: if Reports cannot find its index,
   restarting it 200 times only makes the real message harder to find. A dead
   service is reported as dead, with its last lines attached.
   ───────────────────────────────────────────────────────────────────────── */

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { SERVICES, serviceEnabled } from './config.js';
import log from './log.js';

const LOG_LINES = 60;

/** id -> { spec, child, status, since, log[], exit } */
const table = new Map();

function record(spec) {
  let entry = table.get(spec.id);
  if (!entry) {
    entry = { spec, child: null, status: 'stopped', since: Date.now(), log: [], exit: null, ready: false };
    table.set(spec.id, entry);
  }
  return entry;
}

/**
 * Take a chunk of a child's output into the ring buffer, and mirror it.
 *
 * Two things changed here and both are about deployment rather than about
 * supervision:
 *
 *   • The mirror went through a bare `process.stdout.write`, which throws
 *     EPIPE when the platform detaches the log stream during a rolling
 *     deploy — from inside a stream 'data' handler, where there is nothing to
 *     catch it, so it became an uncaught exception and took the gateway with
 *     it. `log` swallows a dead stream; the ring buffer is unaffected either
 *     way, so /api/health can still show a failing service's last lines.
 *
 *   • Child output is a child narrating itself — four Vite servers and a
 *     FastAPI reloader, all chatty, none of it this product's own log. It
 *     goes to `debug`, except stderr, which stays visible because a feature
 *     that is failing to start should not need a log level raised to say so.
 *
 * The ring buffer is written at every level regardless. What it holds is
 * diagnostics for a UI, not output, and dropping lines out of it because a
 * level was turned down would make the failure page lie.
 */
function push(entry, stream, chunk) {
  for (const line of String(chunk).split(/\r?\n/)) {
    if (!line.trim()) continue;
    entry.log.push({ t: Date.now(), stream, line: line.slice(0, 500) });
    if (entry.log.length > LOG_LINES) entry.log.shift();
    const rendered = `  ${entry.spec.id.padEnd(12)} │ ${line}`;
    if (stream === 'err' || stream === 'gateway') log.warn(rendered);
    else log.debug(rendered);
  }
}

/** Preconditions a human can act on, checked before spawning. */
function missingPrerequisite(spec) {
  /* A remote service has no working directory here and nothing to install.
     Whether it is up is a question for the probe, not for the filesystem. */
  if (spec.remote) return null;
  if (!existsSync(spec.cwd)) return `${spec.cwd} does not exist`;
  if (!spec.needs) return null;
  const { dir, file, hint } = spec.needs;
  const target = join(spec.cwd, dir || file);
  if (existsSync(target)) return null;
  return `${dir || file} is missing — run: ${hint}`;
}

export function start(id) {
  const spec = SERVICES.find((s) => s.id === id);
  if (!spec) throw new Error(`unknown service ${id}`);
  const entry = record(spec);
  if (entry.child) return entry;

  /* Nothing to start. Somebody else is running this one; all this process
     does is ask, on the same interval as everything else, and report what it
     hears. `starting` rather than `running` until it actually answers — a URL
     in a variable is not evidence that anything is behind it. */
  if (spec.remote) {
    entry.status = 'starting';
    entry.since = Date.now();
    entry.exit = null;
    return entry;
  }

  const blocker = missingPrerequisite(spec);
  if (blocker) {
    entry.status = 'blocked';
    entry.exit = blocker;
    entry.since = Date.now();
    push(entry, 'gateway', blocker);
    return entry;
  }

  const child = spawn(spec.cmd, spec.args, {
    cwd: spec.cwd,
    /* Loopback, deliberately, and not inherited.

       A feature is only ever reached through this process: the proxy dials
       127.0.0.1 and the readiness probe tries 127.0.0.1, localhost and
       [::1]. Nothing needs a feature on a public interface — and a platform
       that picks a service's public port by scanning for open ones will
       cheerfully promote a feature's port over the gateway's and route every
       request into the wrong process. Render did exactly that the first time
       a second engine shipped in the image.

       The container sets HOST=0.0.0.0 for the gateway, which is right for the
       gateway and wrong for everything it starts, so it is overridden here
       rather than inherited. A spec that means it can still override back. */
    env: { ...process.env, HOST: '127.0.0.1', ...(spec.env || {}) },
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: process.platform === 'win32',
  });

  entry.child = child;
  entry.status = 'starting';
  entry.ready = false;
  entry.exit = null;
  entry.since = Date.now();
  entry.log.length = 0;

  child.stdout.on('data', (c) => push(entry, 'out', c));
  child.stderr.on('data', (c) => push(entry, 'err', c));

  child.on('error', (err) => {
    entry.status = 'failed';
    entry.exit = err.code === 'ENOENT' ? `${spec.cmd} is not on PATH` : err.message;
    entry.child = null;
  });

  child.on('exit', (code, signal) => {
    entry.child = null;
    entry.ready = false;
    if (entry.status === 'stopping') { entry.status = 'stopped'; entry.exit = null; return; }
    entry.status = 'failed';
    entry.exit = signal ? `killed by ${signal}` : `exited with code ${code}`;
  });

  return entry;
}

export function startAll() {
  for (const spec of SERVICES) {
    /* Switched off by VWP_SERVICES. Recorded rather than skipped silently, so
       the shell can show "off" instead of leaving a feature on "starting"
       forever. `ready` stays false, which is what keeps /api/health honest
       about the module being down rather than claiming it is up. */
    if (!serviceEnabled(spec.id)) {
      const entry = record(spec);
      entry.status = 'off';
      entry.exit = 'not started — VWP_SERVICES';
      entry.since = Date.now();
      continue;
    }
    start(spec.id);
  }
}

export function stopAll() {
  for (const entry of table.values()) {
    if (!entry.child) continue;
    entry.status = 'stopping';
    try {
      if (process.platform === 'win32') spawn('taskkill', ['/pid', String(entry.child.pid), '/f', '/t']);
      else process.kill(-entry.child.pid, 'SIGTERM');
    } catch {
      try { entry.child.kill('SIGTERM'); } catch { /* already gone */ }
    }
  }
}

/* ------------------------------------------------------------- probing ---- */

/**
 * Which spelling of "this machine" actually reaches the process.
 *
 * `localhost` is not one address. On Windows it usually resolves to ::1 before
 * 127.0.0.1, and a server that bound to only one of the two is invisible at the
 * other. Rather than assume, ask — and remember the answer, so the shell frames
 * the address that is known to work instead of the one that ought to.
 */
const HOSTS = ['127.0.0.1', 'localhost', '[::1]'];

async function reachable(host, port, path) {
  try {
    const res = await fetch(`http://${host}:${port}${path}`, {
      signal: AbortSignal.timeout(2500),
      redirect: 'manual',
    });
    return res.status < 500;
  } catch {
    return false;
  }
}

/**
 * "Running" means it answered, not that a PID exists. A Vite server that is
 * still bundling and a FastAPI process still loading a 500 MB index are both
 * alive and both unable to serve — the shell needs to tell them apart.
 */
async function probe(entry) {
  const { spec } = entry;

  /* A remote service is one URL, not three spellings of loopback. A free-tier
     host can take the better part of a minute to wake, so a failed probe
     leaves it `starting` rather than calling it dead. */
  if (spec.remote) {
    if (entry.status === 'off') return;
    let ok = false;
    try {
      const res = await fetch(`${spec.remote}${spec.health}`, {
        signal: AbortSignal.timeout(8000),
        redirect: 'manual',
      });
      ok = res.status < 500;
    } catch { ok = false; }
    entry.ready = ok;
    if (ok) {
      if (entry.status !== 'running') { entry.status = 'running'; entry.since = Date.now(); }
      entry.exit = null;
    } else {
      entry.status = 'starting';
      entry.exit = `no answer from ${spec.remote}`;
    }
    return;
  }

  if (!entry.child) return;

  /* Once a host is known good, keep using it; only re-scan if it stops answering. */
  const order = entry.host ? [entry.host, ...HOSTS.filter((h) => h !== entry.host)] : HOSTS;

  for (const host of order) {
    if (await reachable(host, spec.port, spec.health)) {
      entry.host = host;
      entry.ready = true;
      if (entry.status !== 'running') { entry.status = 'running'; entry.since = Date.now(); }
      return;
    }
  }

  entry.ready = false;
  if (entry.status === 'running') entry.status = 'starting';
}

/* Probe fast while anything is still coming up, slowly once everything is.
   Every probe is real work on the other end — the Experts health check
   used to spawn a Python process, the APIs server logs each one — and on a
   0.15-CPU instance a 3-second heartbeat was a steady tax on every founder's
   request. A service that stops answering is still noticed within
   `settledMs`, and a request that fails through the proxy is noticed at once. */
export function watch(intervalMs = 3000, settledMs = 30_000) {
  let timer = null;
  let stopped = false;
  const allSettled = () => [...table.values()].every((e) => e.ready || e.status === 'off' || e.spec.remote || !e.child);
  const tick = async () => {
    await Promise.allSettled([...table.values()].map(probe));
    if (stopped) return;
    timer = setTimeout(tick, allSettled() ? settledMs : intervalMs);
    timer.unref?.();
  };
  tick();
  return () => { stopped = true; clearTimeout(timer); };
}

/* -------------------------------------------------------------- reading --- */

export function snapshot() {
  return SERVICES.map((spec) => {
    const entry = record(spec);
    return {
      id: spec.id,
      feature: spec.feature,
      label: spec.label,
      kind: spec.kind,
      port: spec.port,
      status: entry.status,
      ready: entry.ready,
      host: spec.remote ?? entry.host ?? null,
      origin: spec.remote ?? (entry.host ? `http://${entry.host}:${spec.port}` : null),
      pid: entry.child?.pid ?? null,
      uptimeMs: entry.child ? Date.now() - entry.since : 0,
      startingMs: entry.child && !entry.ready ? Date.now() - entry.since : 0,
      detail: entry.exit,
      note: spec.note ?? null,
      hint: spec.needs?.hint ?? null,
      tail: entry.ready ? [] : entry.log.slice(-8).map((l) => l.line),
    };
  });
}

export function logs(id) {
  return table.get(id)?.log ?? [];
}

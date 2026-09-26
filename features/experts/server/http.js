/* ─────────────────────────────────────────────────────────────
   Minimal HTTP plumbing on top of node:http — router, body parsing,
   static files. This is the whole "framework"; there is no Express.
   ───────────────────────────────────────────────────────────── */

import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { join, normalize, extname } from 'node:path';
import { PUBLIC_DIR } from './config.js';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8', '.map': 'application/json'
};

const MAX_BODY = 2 * 1024 * 1024;   // 2 MB

export class HttpError extends Error {
  constructor(status, message, detail) {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}
export const badRequest = (m, d) => new HttpError(400, m, d);
export const notFound = (m = 'Not found') => new HttpError(404, m);
export const conflict = (m, d) => new HttpError(409, m, d);

/* ── router ───────────────────────────────────────────────── */

export function createRouter() {
  const routes = [];

  const add = (method, pattern, handler) => {
    const keys = [];
    const rx = new RegExp('^' + pattern
      .replace(/\/+$/, '')
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
    routes.push({ method, rx, keys, handler });
  };

  return {
    get: (p, h) => add('GET', p, h),
    post: (p, h) => add('POST', p, h),
    patch: (p, h) => add('PATCH', p, h),
    put: (p, h) => add('PUT', p, h),
    delete: (p, h) => add('DELETE', p, h),
    match(method, pathname) {
      for (const r of routes) {
        if (r.method !== method) continue;
        const m = pathname.match(r.rx);
        if (!m) continue;
        const params = {};
        r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });
        return { handler: r.handler, params };
      }
      return null;
    },
    get size() { return routes.length; }
  };
}

/* ── request / response helpers ───────────────────────────── */

export function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new HttpError(413, 'Request body too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(badRequest('Body is not valid JSON', e.message));
      }
    });
    req.on('error', reject);
  });
}

export function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store'
  });
  res.end(body);
}

export function sendText(res, status, text) {
  res.writeHead(status, {
    'content-type': 'text/plain; charset=utf-8',
    'content-length': Buffer.byteLength(text)
  });
  res.end(text);
}

/* ── static files ─────────────────────────────────────────── */

export async function serveStatic(req, res, pathname) {
  // Resolve inside PUBLIC_DIR and refuse anything that escapes it.
  const rel = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, '');
  let file = join(PUBLIC_DIR, rel);
  if (!file.startsWith(PUBLIC_DIR)) throw notFound();

  let info;
  try {
    info = await stat(file);
    if (info.isDirectory()) {
      file = join(file, 'index.html');
      info = await stat(file);
    }
  } catch {
    return false;
  }

  const type = MIME[extname(file).toLowerCase()] || 'application/octet-stream';
  const etag = `W/"${info.size}-${Number(info.mtimeMs).toString(36)}"`;

  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304, { etag });
    return res.end(), true;
  }

  const immutable = /\.(css|js|woff2?|png|jpe?g|svg|webp)$/i.test(file);
  res.writeHead(200, {
    'content-type': type,
    'content-length': info.size,
    etag,
    /* The founder UI is ~25 unbundled ES modules, discovered one import at
       a time. With max-age=0 every one of them was a round trip to the
       gateway on every visit — India to Oregon and back, in a waterfall —
       before Experts could paint. Five minutes fresh, then served from cache
       while it revalidates in the background; index.html stays no-cache, so
       a deploy is picked up on the next visit after that window. */
    'cache-control': immutable ? 'public, max-age=300, stale-while-revalidate=86400' : 'no-cache'
  });

  if (req.method === 'HEAD') return res.end(), true;
  await new Promise((resolve, reject) => {
    const stream = createReadStream(file);
    stream.on('error', reject);
    stream.on('end', resolve);
    stream.pipe(res);
  });
  return true;
}

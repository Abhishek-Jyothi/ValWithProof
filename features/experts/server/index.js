/* ─────────────────────────────────────────────────────────────
   ValwithProof server — native node:http, no framework.

     node server/index.js          # or: npm start
     PORT=8080 npm start
   ───────────────────────────────────────────────────────────── */

import { createServer } from 'node:http';
import { HttpError, readBody, sendJson, sendText, serveStatic } from './http.js';
import { buildRouter } from './routes.js';
import { PipelineError } from './pipeline.js';
import * as store from './store.js';
import { PORT, HOST, PUBLIC_DIR, DATA_DIR } from './config.js';

const router = buildRouter();

const server = createServer(async (req, res) => {
  const started = process.hrtime.bigint();
  const url = new URL(req.url, `http://${req.headers.host ?? 'localhost'}`);
  const pathname = url.pathname.replace(/\/{2,}/g, '/');

  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('referrer-policy', 'same-origin');

  try {
    /* API */
    if (pathname.startsWith('/api/')) {
      const route = router.match(req.method, pathname);
      if (!route) throw new HttpError(404, `No route for ${req.method} ${pathname}`);

      const body = ['POST', 'PATCH', 'PUT'].includes(req.method) ? await readBody(req) : {};
      const query = Object.fromEntries(url.searchParams);
      const result = await route.handler({ params: route.params, body, query, req, res });

      if (!res.writableEnded) sendJson(res, req.method === 'POST' ? 201 : 200, result ?? { ok: true });
      return;
    }

    /* Static assets */
    if (req.method === 'GET' || req.method === 'HEAD') {
      if (await serveStatic(req, res, pathname)) return;
      /* Unknown non-file path → hand it to the SPA shell so client routing works. */
      if (!pathname.includes('.')) {
        if (await serveStatic(req, res, '/index.html')) return;
      }
      throw new HttpError(404, 'Not found');
    }

    throw new HttpError(405, `${req.method} not allowed`);
  } catch (err) {
    respondWithError(req, res, err);
  } finally {
    if (process.env.LOG !== 'off') {
      const ms = Number(process.hrtime.bigint() - started) / 1e6;
      const code = res.statusCode;
      const mark = code >= 500 ? '✗' : code >= 400 ? '!' : '·';
      console.log(`${mark} ${String(code)} ${req.method.padEnd(6)} ${pathname} ${ms.toFixed(1)}ms`);
    }
  }
});

function respondWithError(req, res, err) {
  if (res.writableEnded) return;

  let status = 500, message = 'Internal server error', detail;

  if (err instanceof HttpError) {
    status = err.status; message = err.message; detail = err.detail;
  } else if (err instanceof PipelineError) {
    status = 502; message = `Intelligence pipeline: ${err.message}`; detail = err.detail;
  } else {
    console.error('Unhandled error:', err);
  }

  if (req.url?.startsWith('/api/')) sendJson(res, status, { error: message, detail, status });
  else sendText(res, status, `${status} — ${message}`);
}

/* ── boot ─────────────────────────────────────────────────── */

await store.init();

server.listen(PORT, HOST, () => {
  console.log(`
  ValwithProof  ·  http://${HOST}:${PORT}

  routes   ${router.size} API endpoints
  static   ${PUBLIC_DIR}
  data     ${DATA_DIR}
  `.trim());
});

const shutdown = signal => {
  console.log(`\n${signal} — closing`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 3000).unref();
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

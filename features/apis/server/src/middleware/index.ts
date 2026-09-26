/**
 * Cross-cutting request handling: async errors, auth, rate limiting, and the
 * single place errors turn into responses.
 */
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { timingSafeEqual } from 'node:crypto';

import { config } from '../config.js';
import { HttpError, isHttpError } from '../lib/errors.js';
import { logger } from '../lib/logger.js';

/**
 * Express 4 does not catch rejected promises from async handlers; without this
 * a failed await hangs the request until the client times out.
 */
export const asyncRoute =
  <T extends RequestHandler>(handler: T): RequestHandler =>
  (req, res, next) => {
    void Promise.resolve(handler(req, res, next)).catch(next);
  };

/**
 * Admin auth.
 *
 * A bearer token rather than a user system, because the admin panel has
 * exactly one operator - the team maintaining the catalogue - and inventing
 * accounts for that would be ceremony. Compared in constant time so the
 * comparison cannot be used to guess the token one byte at a time.
 */
export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (!config.admin.enabled) {
    return next(
      new HttpError(
        503,
        'admin_disabled',
        'Catalogue writes are disabled because ADMIN_TOKEN is not set on the server.',
      ),
    );
  }

  const header = req.header('authorization') ?? '';
  const supplied = header.startsWith('Bearer ') ? header.slice(7) : req.header('x-admin-token') ?? '';

  if (!supplied || !safeEqual(supplied, config.admin.token)) {
    return next(HttpError.unauthorised());
  }
  return next();
};

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  // timingSafeEqual throws on length mismatch, which would itself leak length.
  if (bufA.length !== bufB.length) {
    timingSafeEqual(bufA, bufA);
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

/**
 * Fixed-window rate limit, per IP.
 *
 * The recommendation endpoint can spend real money on model tokens, so this is
 * cost control as much as abuse control.
 */
export function rateLimit(maxRequests = config.rateLimit.maxRequests): RequestHandler {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return (req, res, next) => {
    const key = req.ip ?? 'unknown';
    const now = Date.now();
    const entry = hits.get(key);

    if (!entry || entry.resetAt < now) {
      hits.set(key, { count: 1, resetAt: now + config.rateLimit.windowMs });
      // Opportunistic sweep so the map cannot grow without bound.
      if (hits.size > 10_000) {
        for (const [k, v] of hits) if (v.resetAt < now) hits.delete(k);
      }
      return next();
    }

    entry.count += 1;
    if (entry.count > maxRequests) {
      res.setHeader('Retry-After', Math.ceil((entry.resetAt - now) / 1000));
      return next(HttpError.tooMany());
    }
    return next();
  };
}

/** Terminal error handler. Nothing unexpected reaches the client. */
export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (isHttpError(error)) {
    if (error.status >= 500) logger.error({ error, path: req.path }, 'request failed');
    res.status(error.status).json({
      error: error.code,
      message: error.message,
      ...(error.details ? { details: error.details } : {}),
    });
    return;
  }

  logger.error({ error, path: req.path, method: req.method }, 'unhandled error');
  res.status(500).json({
    error: 'internal_error',
    message: config.isProduction
      ? 'Something went wrong on our side.'
      : String(error instanceof Error ? error.stack ?? error.message : error),
  });
}

export const notFound: RequestHandler = (req, _res, next) => {
  next(HttpError.notFound(`No route for ${req.method} ${req.path}.`));
};

/** One line per request, with the duration that actually matters. */
export const requestLogger: RequestHandler = (req, res, next) => {
  const started = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - started;
    const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';
    /* The gateway's supervisor asks /health on a timer. A healthy answer to
       that is not an event — it was a line every three seconds, all day,
       burying the requests that matter in the deploy log. */
    if (level === 'info' && req.path === '/health') return;
    logger[level]({ status: res.statusCode, ms }, `${req.method} ${req.originalUrl}`);
  });
  next();
};

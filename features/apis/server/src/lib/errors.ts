/**
 * One error type for the whole service.
 *
 * Anything thrown that is not an HttpError is, by definition, a bug rather
 * than an expected condition, and the error middleware treats it that way: it
 * gets a 500 and the details never reach the client.
 */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'HttpError';
  }

  static badRequest(message: string, details?: unknown): HttpError {
    return new HttpError(400, 'bad_request', message, details);
  }

  static unauthorised(message = 'Admin token missing or invalid.'): HttpError {
    return new HttpError(401, 'unauthorised', message);
  }

  static notFound(message = 'Not found.'): HttpError {
    return new HttpError(404, 'not_found', message);
  }

  static conflict(message: string, details?: unknown): HttpError {
    return new HttpError(409, 'conflict', message, details);
  }

  static tooMany(message = 'Too many requests. Slow down.'): HttpError {
    return new HttpError(429, 'rate_limited', message);
  }
}

export function isHttpError(error: unknown): error is HttpError {
  return error instanceof HttpError;
}

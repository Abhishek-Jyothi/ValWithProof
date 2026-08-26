/**
 * Minimal structured logger.
 *
 * Deliberately dependency-free: this service has three log lines that matter
 * and pulling in pino to produce them is not a trade worth making. Swap it for
 * pino later without touching call sites - the shape is the same.
 */
import { config } from '../config.js';

type Level = 'debug' | 'info' | 'warn' | 'error';

const LEVEL_ORDER: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const minLevel: Level = config.isProduction ? 'info' : 'debug';

function emit(level: Level, context: unknown, message?: string): void {
  if (LEVEL_ORDER[level] < LEVEL_ORDER[minLevel]) return;

  const [ctx, msg] =
    typeof context === 'string' ? [undefined, context] : [context, message];

  const line = {
    level,
    time: new Date().toISOString(),
    msg: msg ?? '',
    ...(ctx && typeof ctx === 'object' ? serialise(ctx as Record<string, unknown>) : {}),
  };

  const output = config.isProduction
    ? JSON.stringify(line)
    : `${line.time} ${level.toUpperCase().padEnd(5)} ${line.msg}` +
      (ctx && typeof ctx === 'object' && Object.keys(ctx).length
        ? ` ${JSON.stringify(serialise(ctx as Record<string, unknown>))}`
        : '');

  if (level === 'error') console.error(output);
  else if (level === 'warn') console.warn(output);
  else console.log(output);
}

/** Errors do not survive JSON.stringify, so unpack them. */
function serialise(ctx: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(ctx)) {
    out[key] =
      value instanceof Error
        ? { name: value.name, message: value.message, stack: value.stack?.split('\n').slice(0, 4) }
        : value;
  }
  return out;
}

export const logger = {
  debug: (ctx: unknown, msg?: string) => emit('debug', ctx, msg),
  info: (ctx: unknown, msg?: string) => emit('info', ctx, msg),
  warn: (ctx: unknown, msg?: string) => emit('warn', ctx, msg),
  error: (ctx: unknown, msg?: string) => emit('error', ctx, msg),
};

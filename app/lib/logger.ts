/**
 * Development-only console logger.
 * Completely silent in production (NODE_ENV !== 'development').
 */

const isDev = process.env.NODE_ENV === 'development';

type Level = 'log' | 'warn' | 'error';

function emit(level: Level, tag: string, ...args: unknown[]) {
  if (!isDev) return;
  console[level](`[${tag}]`, ...args);
}

export const logger = {
  log:   (tag: string, ...args: unknown[]) => emit('log', tag, ...args),
  warn:  (tag: string, ...args: unknown[]) => emit('warn', tag, ...args),
  error: (tag: string, ...args: unknown[]) => emit('error', tag, ...args),
};

/**
 * Structured operational logger — always active, including production.
 * Outputs JSON to stdout/stderr for Vercel Runtime Logs and keeps
 * a rolling in-memory buffer accessible via GET /api/debug.
 */

export interface OpsLogEntry {
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  tag: string;
  message: string;
  meta?: Record<string, unknown>;
}

const MAX_BUFFER = 200;
const buffer: OpsLogEntry[] = [];

export function opsLog(
  level: OpsLogEntry['level'],
  tag: string,
  message: string,
  meta?: Record<string, unknown>,
) {
  const entry: OpsLogEntry = {
    timestamp: new Date().toISOString(),
    level,
    tag,
    message,
    ...(meta && { meta }),
  };

  // Flat structure for Vercel Runtime Logs — easier to search and filter
  const flat = { timestamp: entry.timestamp, level, tag, message, ...meta };
  (level === 'error' ? console.error : console.log)(JSON.stringify(flat));

  buffer.push(entry);
  if (buffer.length > MAX_BUFFER) buffer.shift();
}

export function getRecentLogs(limit = MAX_BUFFER): OpsLogEntry[] {
  return buffer.slice(-limit);
}

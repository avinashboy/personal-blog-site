// Structured logs: one JSON line per event with time, level and message. Never pass secrets or passwords here.
type Level = 'info' | 'warn' | 'error';
type Meta = Record<string, unknown>;

function write(level: Level, msg: string, meta: Meta = {}): void {
  const line = JSON.stringify({ time: new Date().toISOString(), level, msg, ...meta });
  if (level === 'error') console.error(line);
  else console.log(line);
}

export const logger = {
  info: (msg: string, meta?: Meta) => write('info', msg, meta),
  warn: (msg: string, meta?: Meta) => write('warn', msg, meta),
  error: (msg: string, meta?: Meta) => write('error', msg, meta),
};

export function errorDetail(err: unknown): Meta {
  return err instanceof Error ? { error: err.message, stack: err.stack } : { error: String(err) };
}

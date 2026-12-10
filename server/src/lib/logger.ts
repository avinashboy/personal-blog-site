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

const SECRET_SETTINGS = ['MONGODB_URI', 'MONGODB_PASSWORD', 'SESSION_SECRET', 'RESEND_API_KEY'] as const;
const MIN_SECRET_LENGTH = 4; // shorter values would blank out ordinary words

// Driver errors can quote the connection string, so strip known secret values and any URL password.
export function redact(text: string, env: Record<string, string | undefined> = process.env): string {
  let out = text;
  for (const name of SECRET_SETTINGS) {
    const value = env[name]?.trim();
    if (value && value.length >= MIN_SECRET_LENGTH) out = out.split(value).join('[redacted]');
  }
  return out.replace(/\/\/[^/\s:@]+:[^/\s@]+@/g, '//[redacted]@');
}

export function errorDetail(err: unknown): Meta {
  if (!(err instanceof Error)) return { error: redact(String(err)) };
  return { name: err.name, error: redact(err.message), stack: err.stack === undefined ? undefined : redact(err.stack) };
}

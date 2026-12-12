// Reads and checks the settings that differ per machine. The API refuses to start when one is missing.
import { z } from 'zod';

const missing = (iss: { input?: unknown }) => (iss.input === undefined ? 'is missing' : undefined);
const required = z.string({ error: missing }).trim().min(1, 'is missing');
const url = z.url({ error: (iss) => missing(iss) ?? 'must be a full address, like http://localhost:5173' });

// A random secret of 32+ characters has far more different characters than this; 'changeme' has 7.
const MIN_DISTINCT_SECRET_CHARS = 10;
const isRepeatedPiece = (s: string) => (s + s).indexOf(s, 1) < s.length;
const looksRandom = (s: string) => new Set(s).size >= MIN_DISTINCT_SECRET_CHARS && !isRepeatedPiece(s);
const sessionSecret = required.min(32, 'must be at least 32 characters').refine(looksRandom,
  "is not random enough; make one with: node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\"");

const envSchema = z.object({
  MONGODB_URI: required,
  SESSION_SECRET: sessionSecret,
  CLIENT_ORIGIN: url,
  RESEND_API_KEY: required,
  EMAIL_FROM: required,
  APP_URL: url,
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});

export type Env = Readonly<z.infer<typeof envSchema>>;

export class EnvError extends Error {}

export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  // Treat empty lines in .env (e.g. "PORT=") as not set, so defaults and "is missing" apply.
  const input = Object.fromEntries(Object.entries(source).filter(([, v]) => v !== ''));
  const result = envSchema.safeParse(input);
  if (!result.success) {
    // Only setting names and rules go into the message, never the values.
    const problems = result.error.issues.map((i) => `${i.path.join('.')} ${i.message}`);
    throw new EnvError(`Cannot start: fix these settings in .env (see .env.example): ${problems.join('; ')}`);
  }
  return Object.freeze(result.data);
}

import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { loadEnv, EnvError } from './env.ts';

const valid = {
  MONGODB_URI: 'mongodb://localhost:27017/plainpost',
  SESSION_SECRET: randomBytes(32).toString('hex'),
  CLIENT_ORIGIN: 'http://localhost:5173',
  RESEND_API_KEY: 'test-key',
  EMAIL_FROM: 'Plainpost <hello@example.com>',
  APP_URL: 'http://localhost:5173',
};

describe('loadEnv', () => {
  it('returns the settings with defaults when all required ones are present', () => {
    const env = loadEnv(valid);
    expect(env.PORT).toBe(3000);
    expect(env.NODE_ENV).toBe('development');
    expect(Object.isFrozen(env)).toBe(true);
  });

  it.each(Object.keys(valid))('refuses to start without %s', (name) => {
    const { [name]: _dropped, ...rest } = valid as Record<string, string>;
    expect(() => loadEnv(rest)).toThrow(EnvError);
    expect(() => loadEnv(rest)).toThrow(new RegExp(`${name} is missing`));
  });

  it('treats an empty value as missing', () => {
    expect(() => loadEnv({ ...valid, MONGODB_URI: '' })).toThrow(/MONGODB_URI is missing/);
  });

  it('rejects a short session secret without printing its value', () => {
    expect(() => loadEnv({ ...valid, SESSION_SECRET: 'tooshort-secret' })).toThrow(/SESSION_SECRET must be at least 32/);
    try {
      loadEnv({ ...valid, SESSION_SECRET: 'tooshort-secret' });
    } catch (err) {
      expect((err as Error).message).not.toContain('tooshort-secret');
    }
  });

  it.each([
    ['one repeated character', 'a'.repeat(32)],
    ['one short piece repeated', 'changeme'.repeat(4)],
    ['a longer piece repeated', 'abcdefghijklmnop'.repeat(2)],
    ['too few different characters', 'abababababababababababababababcd'],
  ])('refuses a session secret that is %s, without printing it', (_case, secret) => {
    expect(() => loadEnv({ ...valid, SESSION_SECRET: secret })).toThrow(/SESSION_SECRET is not random enough.*randomBytes/);
    expect(() => loadEnv({ ...valid, SESSION_SECRET: secret })).not.toThrow(new RegExp(secret));
  });

  it('accepts a random 64-character secret', () => {
    expect(loadEnv({ ...valid, SESSION_SECRET: randomBytes(32).toString('hex') }).SESSION_SECRET).toHaveLength(64);
  });
});

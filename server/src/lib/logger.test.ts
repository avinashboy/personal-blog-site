import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import { errorDetail, logger } from './logger.ts';
import { errorHandler } from '../app.ts';

const URI = 'mongodb+srv://user:pass@host/db';
const SECRET = 'session-secret-value-that-is-long-enough';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function leakyError(): Error {
  const err = new Error(`connect failed for ${URI} using ${SECRET}`);
  err.stack = `MongoServerError: ${err.message}\n    at connect (${URI})`;
  err.name = 'MongoServerError';
  return err;
}

describe('errorDetail redaction', () => {
  it('a logged error line contains neither a URL password nor a secret setting value', () => {
    vi.stubEnv('SESSION_SECRET', SECRET);
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    logger.error('API failed to start', errorDetail(leakyError()));
    const line = String(spy.mock.calls[0]?.[0]);
    expect(line).not.toContain('pass@');
    expect(line).not.toContain(SECRET);
    expect(line).toContain('MongoServerError');
    expect(line).toContain('connect failed for mongodb+srv://[redacted]@host/db');
  });

  it('redacts the whole connection string when it is the MONGODB_URI setting', () => {
    vi.stubEnv('MONGODB_URI', 'mongodb+srv://u:secretpw@cluster.example/app');
    const detail = errorDetail(new Error('bad uri mongodb+srv://u:secretpw@cluster.example/app'));
    expect(JSON.stringify(detail)).not.toContain('secretpw');
  });

  it('handles non-Error values', () => {
    expect(errorDetail(`oops ${URI}`)).toEqual({ error: 'oops mongodb+srv://[redacted]@host/db' });
  });

  it('the 500 handler logs the error name and a redacted message', async () => {
    vi.stubEnv('SESSION_SECRET', SECRET);
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = express();
    app.get('/api/boom', () => {
      throw leakyError();
    });
    app.use(errorHandler);
    const res = await request(app).get('/api/boom');
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('pass');
    const line = String(spy.mock.calls[0]?.[0]);
    expect(line).toContain('"name":"MongoServerError"');
    expect(line).toContain('connect failed');
    expect(line).not.toContain('pass@');
    expect(line).not.toContain(SECRET);
  });
});

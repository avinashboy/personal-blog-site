import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { User } from '../users/model.ts';
import { browser, clearDb, outbox, startTestApp, stopTestApp } from '../test/setup.ts';
import { signUp } from './service.ts';
import { hashToken, MAX_EMAILS_PER_HOUR, requestReset, resetPassword } from './reset.ts';
import { ResetToken } from './resetTokens.ts';
import type { EmailSender } from '../email/sender.ts';
import { logger } from '../lib/logger.ts';

let app: Awaited<ReturnType<typeof startTestApp>>;
beforeAll(async () => {
  app = await startTestApp();
});
afterAll(stopTestApp);
beforeEach(async () => {
  await clearDb();
  outbox.outbox.length = 0;
  await signUp({ username: 'sara', email: 'sara@example.com', password: 'old password' });
});

const deps = { mailer: outbox, appUrl: 'http://localhost:5173' };
const T0 = new Date('2026-12-11T10:00:00Z');
const later = (ms: number) => new Date(T0.getTime() + ms);
const MINUTE = 60_000;

function tokenFromLastEmail(): string {
  const text = outbox.outbox.at(-1)!.text;
  return new URL(text.match(/http\S+/)![0]).searchParams.get('token')!;
}

describe('requestReset', () => {
  it('emails a one-time link to an active account and stores only the hash of its token', async () => {
    expect(await requestReset({ email: 'Sara@Example.com' }, deps, T0)).toBe('sent');
    expect(outbox.outbox).toHaveLength(1);
    expect(outbox.outbox[0]!.to).toBe('sara@example.com');
    expect(outbox.outbox[0]!.text).toContain('http://localhost:5173/reset-password?token=');
    const token = tokenFromLastEmail();
    const stored = await ResetToken.find().lean();
    expect(stored).toHaveLength(1);
    expect(stored[0]!.tokenHash).toBe(hashToken(token));
    expect(JSON.stringify(stored)).not.toContain(token);
  });

  it('sends nothing for an unknown email or a suspended account', async () => {
    expect(await requestReset({ email: 'nobody@example.com' }, deps, T0)).toBe('no-account');
    await User.updateOne({ username: 'sara' }, { suspended: true });
    expect(await requestReset({ email: 'sara@example.com' }, deps, T0)).toBe('no-account');
    expect(outbox.outbox).toHaveLength(0);
  });

  it('sends at most 3 emails per account per hour', async () => {
    for (let i = 0; i < MAX_EMAILS_PER_HOUR; i++) expect(await requestReset({ email: 'sara@example.com' }, deps, later(i * MINUTE))).toBe('sent');
    expect(await requestReset({ email: 'sara@example.com' }, deps, later(59 * MINUTE))).toBe('capped');
    expect(outbox.outbox).toHaveLength(3);
    // An hour after the first email, one more is allowed.
    expect(await requestReset({ email: 'sara@example.com' }, deps, later(60 * MINUTE + 1))).toBe('sent');
  });

  it('refuses a malformed email without sending', async () => {
    expect(await requestReset({ email: 'not an email' }, deps, T0)).toBe('invalid');
    expect(await requestReset({ email: 42 }, deps, T0)).toBe('invalid');
    expect(outbox.outbox).toHaveLength(0);
  });
});

describe('resetPassword', () => {
  it('works once, then the link has expired', async () => {
    await requestReset({ email: 'sara@example.com' }, deps, T0);
    const token = tokenFromLastEmail();
    expect(await resetPassword({ token, password: 'new password' }, later(MINUTE))).toMatchObject({ ok: true });
    expect(await resetPassword({ token, password: 'another password' }, later(2 * MINUTE))).toEqual({ ok: false, reason: 'expired' });
  });

  it('refuses a link older than 1 hour', async () => {
    await requestReset({ email: 'sara@example.com' }, deps, T0);
    const token = tokenFromLastEmail();
    expect(await resetPassword({ token, password: 'new password' }, later(60 * MINUTE))).toEqual({ ok: false, reason: 'expired' });
  });

  it('refuses an unknown or missing token as expired', async () => {
    expect(await resetPassword({ token: 'made-up', password: 'new password' }, T0)).toEqual({ ok: false, reason: 'expired' });
    expect(await resetPassword({ password: 'new password' }, T0)).toEqual({ ok: false, reason: 'expired' });
  });

  it('follows the 8-72 rule and keeps the link usable after a bad password', async () => {
    await requestReset({ email: 'sara@example.com' }, deps, T0);
    const token = tokenFromLastEmail();
    expect(await resetPassword({ token, password: 'short' }, T0)).toEqual({ ok: false, reason: 'invalid', fields: { password: 'Use 8 to 72 characters.' } });
    expect(await resetPassword({ token, password: 'x'.repeat(73) }, T0)).toMatchObject({ reason: 'invalid' });
    expect(await resetPassword({ token, password: 'new password' }, T0)).toMatchObject({ ok: true });
  });

  it('retires the other links of the account', async () => {
    await requestReset({ email: 'sara@example.com' }, deps, T0);
    const first = tokenFromLastEmail();
    await requestReset({ email: 'sara@example.com' }, deps, T0);
    await resetPassword({ token: tokenFromLastEmail(), password: 'new password' }, T0);
    expect(await resetPassword({ token: first, password: 'other password' }, T0)).toEqual({ ok: false, reason: 'expired' });
  });

  it('refuses a link for an account suspended since the email went out', async () => {
    await requestReset({ email: 'sara@example.com' }, deps, T0);
    await User.updateOne({ username: 'sara' }, { suspended: true });
    expect(await resetPassword({ token: tokenFromLastEmail(), password: 'new password' }, T0)).toEqual({ ok: false, reason: 'expired' });
  });
});

describe('reset routes', () => {
  async function loggedIn(password = 'old password') {
    const agent = await browser(app);
    const res = await agent.post('/api/auth/login', { email: 'sara@example.com', password });
    agent.csrfToken = res.body.csrfToken;
    return agent;
  }
  const until = async (check: () => boolean) => {
    await vi.waitFor(() => expect(check()).toBe(true));
  };

  it('gives the same answer whether or not the email has an account', async () => {
    const agent = await browser(app);
    const known = await agent.post('/api/auth/forgot-password', { email: 'sara@example.com' });
    const unknown = await agent.post('/api/auth/forgot-password', { email: 'nobody@example.com' });
    expect(known.status).toBe(202);
    expect(unknown.status).toBe(202);
    expect(unknown.body).toEqual(known.body);
    await until(() => outbox.outbox.length === 1);
  });

  it('a new password logs this browser in, ends every other session and clears the login lock', async () => {
    const other = await loggedIn();
    expect((await other.get('/api/posts/mine')).status).toBe(200);
    app.set('trust proxy', true); // guesses from 6 addresses, so the per-source limit (T54) does not stop them first
    for (let i = 0; i < 6; i++) {
      const guesser = await browser(app);
      await guesser.post('/api/auth/login', { email: 'sara@example.com', password: 'wrong guess' }, { 'X-CSRF-Token': guesser.csrfToken, 'X-Forwarded-For': `203.0.113.${i}` });
    }
    app.set('trust proxy', false);
    expect((await User.findOne({ username: 'sara' }).lean())!.lockUntil).not.toBeNull();

    const visitor = await browser(app);
    await visitor.post('/api/auth/forgot-password', { email: 'sara@example.com' });
    await until(() => outbox.outbox.length === 1);
    const res = await visitor.post('/api/auth/reset-password', { token: tokenFromLastEmail(), password: 'brand new password' });
    expect(res.status).toBe(200);
    expect(res.body.user.username).toBe('sara');
    visitor.csrfToken = res.body.csrfToken;

    expect((await visitor.get('/api/posts/mine')).status).toBe(200);
    expect((await other.get('/api/posts/mine')).status).toBe(401);
    const user = await User.findOne({ username: 'sara' }).lean();
    expect(user!.lockUntil).toBeNull();
    expect(user!.failedLogins).toBe(0);
    expect((await loggedIn('brand new password')).csrfToken).toBeTruthy();
  });

  it('refuses a malformed email with 400 and its message', async () => {
    const res = await (await browser(app)).post('/api/auth/forgot-password', { email: 'nope' });
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({ email: 'Enter an email address like name@example.com.' });
  });

  it('answers 410 for a used link and 400 for a bad password', async () => {
    const agent = await browser(app);
    await agent.post('/api/auth/forgot-password', { email: 'sara@example.com' });
    await until(() => outbox.outbox.length === 1);
    const token = tokenFromLastEmail();
    const bad = await agent.post('/api/auth/reset-password', { token, password: 'short' });
    expect(bad.status).toBe(400);
    expect(bad.body.fields).toEqual({ password: 'Use 8 to 72 characters.' });
    expect((await agent.post('/api/auth/reset-password', { token, password: 'good password' })).status).toBe(200);
    const again = await (await browser(app)).post('/api/auth/reset-password', { token, password: 'good password' });
    expect(again.status).toBe(410);
    expect(again.body.error).toBe('This link has expired.');
  });

  it('logs a failed email and still answers the same', async () => {
    const failing: EmailSender = { send: async () => { throw new Error('boom'); } };
    const errors = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    await expect(requestReset({ email: 'sara@example.com' }, { mailer: failing, appUrl: deps.appUrl }, T0)).rejects.toThrow('boom');
    // Through the route: the reply comes first, the failure is logged after.
    const { createApp } = await import('../app.ts');
    const { TEST_ENV } = await import('../test/setup.ts');
    const failingApp = await createApp(TEST_ENV, failing);
    const agent = await browser(failingApp);
    const res = await agent.post('/api/auth/forgot-password', { email: 'sara@example.com' });
    expect(res.status).toBe(202);
    await until(() => errors.mock.calls.some((c) => c[0] === 'Password reset email failed'));
    errors.mockRestore();
  });

  it('keeps sessions of other users', async () => {
    await signUp({ username: 'tom', email: 'tom@example.com', password: 'tom password' });
    const tom = await browser(app);
    tom.csrfToken = (await tom.post('/api/auth/login', { email: 'tom@example.com', password: 'tom password' })).body.csrfToken;
    const { endSessionsOf } = await import('./session.ts');
    await endSessionsOf((await User.findOne({ username: 'sara' }).lean())!._id.toString());
    expect((await tom.get('/api/posts/mine')).status).toBe(200);
    expect(mongoose.connection.readyState).toBe(1);
  });
});

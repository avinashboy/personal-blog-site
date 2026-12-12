import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { User } from '../users/model.ts';
import { Post } from '../posts/model.ts';
import { ResetToken } from '../auth/resetTokens.ts';
import { browser, clearDb, outbox, startTestApp, stopTestApp } from '../test/setup.ts';
import { signUp } from '../auth/service.ts';
import { requestReset } from '../auth/reset.ts';
import { logger } from '../lib/logger.ts';
import { changePassword, WRONG_PASSWORD } from './service.ts';

let app: Awaited<ReturnType<typeof startTestApp>>;
beforeAll(async () => {
  app = await startTestApp();
});
afterAll(stopTestApp);
beforeEach(clearDb);

const SARA = { username: 'sara', email: 'sara@example.com', password: 'old password' };

async function loggedIn(email = SARA.email, password = SARA.password) {
  const agent = await browser(app);
  const res = await agent.post('/api/auth/login', { email, password });
  expect(res.status).toBe(200);
  agent.csrfToken = res.body.csrfToken;
  return agent;
}

const saraId = async () => (await User.findOne({ username: 'sara' }).lean())!._id.toString();
const storedHash = async () => (await User.findOne({ username: 'sara' }).lean())!.passwordHash;

describe('changePassword rules', () => {
  beforeEach(async () => {
    await signUp(SARA);
  });

  it('refuses a wrong current password, or a new one outside 8-72 characters, and changes nothing', async () => {
    const before = await storedHash();
    const id = await saraId();
    expect(await changePassword(id, { currentPassword: 'wrong one', newPassword: 'new password' }, 'x'))
      .toEqual({ ok: false, reason: 'invalid', fields: { currentPassword: WRONG_PASSWORD } });
    expect(await changePassword(id, { currentPassword: SARA.password, newPassword: 'short' }, 'x'))
      .toEqual({ ok: false, reason: 'invalid', fields: { newPassword: 'Use 8 to 72 characters.' } });
    expect(await changePassword(id, { currentPassword: SARA.password, newPassword: 'x'.repeat(73) }, 'x')).toMatchObject({ reason: 'invalid' });
    expect(await changePassword(id, { newPassword: 'new password' }, 'x')).toMatchObject({ reason: 'invalid' });
    expect(await storedHash()).toBe(before);
  });

  it('stores only a salted bcrypt hash of the new password', async () => {
    expect(await changePassword(await saraId(), { currentPassword: SARA.password, newPassword: 'brand new password' }, 'x')).toEqual({ ok: true, passwordVersion: 1 });
    const hash = await storedHash();
    expect(hash).toMatch(/^\$2[aby]\$12\$/);
    expect(JSON.stringify(await User.findOne().lean())).not.toContain('brand new password');
  });

  it('counts wrong guesses towards the login lock', async () => {
    const id = await saraId();
    for (let i = 0; i < 5; i++) await changePassword(id, { currentPassword: 'wrong one', newPassword: 'new password' }, 'x');
    expect(await changePassword(id, { currentPassword: SARA.password, newPassword: 'new password' }, 'x')).toEqual({ ok: false, reason: 'locked' });
  });
});

describe('settings routes', () => {
  beforeEach(async () => {
    await signUp(SARA);
  });

  it('need a login', async () => {
    const visitor = await browser(app);
    expect((await visitor.get('/api/settings')).status).toBe(401);
    expect((await visitor.post('/api/settings/password', { currentPassword: SARA.password, newPassword: 'new password' })).status).toBe(401);
    expect((await visitor.post('/api/settings/delete-account', { password: SARA.password })).status).toBe(401);
    expect(await User.countDocuments()).toBe(1);
  });

  it('show the username, email and post counts (trash included)', async () => {
    const agent = await loggedIn();
    const a = (await agent.post('/api/posts', { title: 'One', markdown: 'x' })).body.post;
    await agent.post('/api/posts', { title: 'Two', markdown: 'y' });
    await agent.post(`/api/posts/${a.id}/trash`);
    const res = await agent.get('/api/settings');
    expect(res.status).toBe(200);
    expect(res.body.account).toEqual({ username: 'sara', email: 'sara@example.com', posts: { total: 2, trashed: 1 } });
  });

  it('change the password, keep this browser logged in and log out every other one', async () => {
    const other = await loggedIn();
    const here = await loggedIn();
    const logged = vi.spyOn(logger, 'info');
    const res = await here.post('/api/settings/password', { currentPassword: SARA.password, newPassword: 'brand new password' });
    expect(res.status).toBe(200);
    expect((await here.get('/api/settings')).status).toBe(200);
    expect((await other.get('/api/settings')).status).toBe(401);
    expect((await (await browser(app)).post('/api/auth/login', { email: SARA.email, password: SARA.password })).status).toBe(401);
    await loggedIn(SARA.email, 'brand new password');
    expect(JSON.stringify(logged.mock.calls)).not.toContain('brand new password');
    logged.mockRestore();
  });

  it('refuse a wrong current password with 400 and its message, and keep the other sessions', async () => {
    const other = await loggedIn();
    const here = await loggedIn();
    const res = await here.post('/api/settings/password', { currentPassword: 'not it at all', newPassword: 'brand new password' });
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({ currentPassword: WRONG_PASSWORD });
    expect(JSON.stringify(res.body)).not.toContain('not it at all');
    expect((await other.get('/api/settings')).status).toBe(200);
  });

  it('refuse a change without the CSRF token', async () => {
    const here = await loggedIn();
    const res = await here.post('/api/settings/password', { currentPassword: SARA.password, newPassword: 'brand new password' }, {});
    expect(res.status).toBe(403);
    await loggedIn();
  });

  it('refuse deletion with a wrong password and remove nothing', async () => {
    const here = await loggedIn();
    await here.post('/api/posts', { title: 'Kept', markdown: 'x' });
    const res = await here.post('/api/settings/delete-account', { password: 'not it at all' });
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({ password: WRONG_PASSWORD });
    expect(await User.countDocuments()).toBe(1);
    expect(await Post.countDocuments()).toBe(1);
    expect((await here.get('/api/settings')).status).toBe(200);
  });

  it('delete the account, every post (trash included), sessions and reset tokens, and free the username', async () => {
    await signUp({ username: 'tom', email: 'tom@example.com', password: 'tom password' });
    const tom = await loggedIn('tom@example.com', 'tom password');
    await tom.post('/api/posts', { title: 'Tom stays', markdown: 'x' });
    const other = await loggedIn();
    const here = await loggedIn();
    const live = (await here.post('/api/posts', { title: 'Live', markdown: 'x' })).body.post;
    await here.post(`/api/posts/${live.id}/publish`);
    const trashed = (await here.post('/api/posts', { title: 'Gone', markdown: 'y' })).body.post;
    await here.post(`/api/posts/${trashed.id}/trash`);
    await requestReset({ email: SARA.email }, { mailer: outbox, appUrl: 'http://localhost:5173' });
    const id = new mongoose.Types.ObjectId(await saraId());
    expect((await here.get(`/api/writers/sara/posts/${live.slug}`)).status).toBe(200);

    const res = await here.post('/api/settings/delete-account', { password: SARA.password });
    expect(res.status).toBe(204);
    expect(await User.countDocuments({ _id: id })).toBe(0);
    expect(await Post.countDocuments({ userId: id })).toBe(0);
    expect(await ResetToken.countDocuments({ userId: id })).toBe(0);
    expect(await mongoose.connection.collection('sessions').countDocuments({ session: { $regex: `"userId":"${id}"` } })).toBe(0);
    expect((await here.get('/api/settings')).status).toBe(401);
    expect((await other.get('/api/settings')).status).toBe(401);
    expect((await here.get(`/api/writers/sara/posts/${live.slug}`)).status).toBe(404);
    expect((await here.get("/api/writers/sara")).status).toBe(404);

    // Other writers keep everything; the username and email are free again.
    expect((await tom.get('/api/settings')).body.account.posts.total).toBe(1);
    expect((await signUp(SARA)).ok).toBe(true);
  });
});

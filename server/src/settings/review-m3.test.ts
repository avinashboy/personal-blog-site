// Findings from the milestone 3 review (T16). Each failing finding is marked it.fails until its fix task lands.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoStore } from 'connect-mongo';
import { logger } from '../lib/logger.ts';
import { User } from '../users/model.ts';
import { Post } from '../posts/model.ts';
import { browser, clearDb, outbox, startTestApp, stopTestApp } from '../test/setup.ts';
import { signUp } from '../auth/service.ts';
import { requestReset } from '../auth/reset.ts';
import { changePassword, deleteAccount } from './service.ts';

// Lets a test hold one password check after bcrypt answers, so the order of parallel attempts is fixed, not left to timing.
const hold = vi.hoisted(() => ({ plain: '', entered: () => {}, release: Promise.resolve() }));
vi.mock('../auth/passwords.ts', async (importOriginal) => {
  const real = await importOriginal<typeof import('../auth/passwords.ts')>();
  return {
    ...real,
    checkPassword: async (plain: string, hash: string) => {
      const matches = await real.checkPassword(plain, hash);
      if (plain === hold.plain) {
        hold.entered();
        await hold.release;
      }
      return matches;
    },
  };
});

let app: Awaited<ReturnType<typeof startTestApp>>;
beforeAll(async () => {
  app = await startTestApp();
});
afterAll(stopTestApp);
beforeEach(async () => {
  await clearDb();
  outbox.outbox.length = 0;
});

type Client = Awaited<ReturnType<typeof browser>>;
const deps = { mailer: outbox, appUrl: 'http://localhost:5173' };

async function writer(username: string, password = 'right password'): Promise<Client> {
  const agent = await browser(app);
  const res = await agent.post('/api/auth/signup', { username, email: `${username}@example.com`, password });
  agent.csrfToken = res.body.csrfToken;
  return agent;
}

async function login(email: string, password: string): Promise<Client> {
  const agent = await browser(app);
  const res = await agent.post('/api/auth/login', { email, password });
  agent.csrfToken = res.body.csrfToken;
  return agent;
}

const tokenFromLastEmail = () => new URL(outbox.outbox.at(-1)!.text.match(/http\S+/)![0]).searchParams.get('token')!;

describe('review M3', () => {
  // T34 (fixed): the cap used to be count-then-insert, so a burst of requests sent at once got far more than 3 emails through.
  it('sends at most 3 reset emails to one account even when many requests arrive at once', async () => {
    await signUp({ username: 'sara', email: 'sara@example.com', password: 'old password' });
    await Promise.all(Array.from({ length: 20 }, () => requestReset({ email: 'sara@example.com' }, deps)));
    expect(outbox.outbox.length).toBeLessThanOrEqual(3);
  });

  // T35 (fixed): a password change from Settings used to leave every reset link already emailed still working.
  it('retires waiting reset links when the password is changed in Settings', async () => {
    const sara = await writer('sara', 'old password');
    await requestReset({ email: 'sara@example.com' }, deps);
    const token = tokenFromLastEmail();
    const changed = await sara.post('/api/settings/password', { currentPassword: 'old password', newPassword: 'new password 1' });
    expect(changed.status).toBe(200);
    const visitor = await browser(app);
    const res = await visitor.post('/api/auth/reset-password', { token, password: 'attacker password' });
    expect(res.status).toBe(410);
  });

  it('keeps waiting reset links when a Settings password change fails', async () => {
    const sara = await writer('sara', 'old password');
    await requestReset({ email: 'sara@example.com' }, deps);
    const token = tokenFromLastEmail();
    expect((await sara.post('/api/settings/password', { currentPassword: 'wrong', newPassword: 'new password 1' })).status).toBe(400);
    expect((await sara.post('/api/settings/password', { currentPassword: 'old password', newPassword: 'short' })).status).toBe(400);
    const res = await (await browser(app)).post('/api/auth/reset-password', { token, password: 'reset password 1' });
    expect(res.status).toBe(200);
  });

  // T36, T63: Settings read the lock, checked the password and only then counted the miss, so parallel guesses all got an answer.
  // T42: password checks are held after bcrypt answers, so the order of the attempts is fixed, not left to timing.
  describe.each([
    ['change password', (id: string, pw: string) => changePassword(id, { currentPassword: pw, newPassword: 'new password 1' }, 'none')],
    ['delete account', (id: string, pw: string) => deleteAccount(id, { password: pw })],
  ])('%s, with many guesses at once', (_, attempt) => {
    const locked = { ok: false, reason: 'locked' };
    const reasons = (results: { ok: boolean; reason?: string }[]) => results.map((r) => r.reason ?? 'ok').sort();
    let release = () => {};
    let id = '';
    beforeEach(async () => {
      const signed = await signUp({ username: 'sara', email: 'sara@example.com', password: 'right password' });
      id = signed.ok ? signed.user.id : '';
      hold.release = new Promise<void>((resolve) => { release = resolve; });
    });
    afterEach(() => {
      hold.plain = '';
      release();
    });
    /** Resolves once `count` checks of `plain` are being held. */
    const held = (plain: string, count: number) => new Promise<void>((resolve) => {
      let seen = 0;
      hold.plain = plain;
      hold.entered = () => { if (++seen === count) resolve(); };
    });

    it('refuses the right password while 5 wrong guesses are still being checked', async () => {
      const allHeld = held('wrong guess', 5);
      const wrong = Array.from({ length: 5 }, () => attempt(id, 'wrong guess'));
      await allHeld;
      expect(await attempt(id, 'right password')).toEqual(locked);
      release();
      expect(reasons(await Promise.all(wrong))).toEqual(Array(5).fill('invalid'));
      expect(await User.countDocuments({ username: 'sara' })).toBe(1);
    });

    it('answers only as many wrong guesses as the lock allows; a right password that came first still works', async () => {
      const ownerHeld = held('right password', 1);
      const owner = attempt(id, 'right password');
      await ownerHeld;
      const wrong = await Promise.all(Array.from({ length: 10 }, (__, i) => attempt(id, `guess ${i}`)));
      expect(reasons(wrong)).toEqual([...Array(4).fill('invalid'), ...Array(6).fill('locked')]);
      release();
      expect(await owner).toMatchObject({ ok: true });
    });
  });

  // T37: a session ended while one of its requests was in flight made the store's touch fail, logged as a server error.
  it('a request whose session is ended while it runs logs no error, and the next request gets 401', async () => {
    const sara = await writer('sara');
    const errors = vi.spyOn(logger, 'error');
    const touch = MongoStore.prototype.touch;
    vi.spyOn(MongoStore.prototype, 'touch').mockImplementationOnce(function (this: MongoStore, sid, session, callback) {
      // The session ends (say, a password change elsewhere) just before this request's store touch.
      void mongoose.connection.collection('sessions').deleteMany({}).then(() => touch.call(this, sid, session, callback));
    });
    try {
      const res = await sara.get('/api/posts/mine');
      await new Promise((resolve) => setTimeout(resolve, 50)); // the touch finishes after the response is written
      expect(res.status).not.toBe(500);
      expect(errors).not.toHaveBeenCalled();
      expect((await sara.get('/api/posts/mine')).status).toBe(401);
    } finally {
      vi.restoreAllMocks();
    }
  });

  it('a real session store failure still answers 500 and is logged', async () => {
    const sara = await writer('sara');
    const errors = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    vi.spyOn(MongoStore.prototype, 'get').mockImplementationOnce((_sid, callback) => callback(new Error('store down')));
    try {
      expect((await sara.get('/api/posts/mine')).status).toBe(500);
      expect(errors).toHaveBeenCalled();
    } finally {
      vi.restoreAllMocks();
    }
  });

  // Probes that hold today; kept as regression guards for the attacks the review tried.
  it('refuses to trash, restore, edit or publish another writer\'s post, and a trashed post can only be restored', async () => {
    const sara = await writer('sara');
    const tom = await writer('tom');
    const { id } = (await sara.post('/api/posts', { title: 'Mine', markdown: 'Text' })).body.post;
    expect((await tom.post(`/api/posts/${id}/trash`)).status).toBe(404);
    expect((await sara.post(`/api/posts/${id}/trash`)).status).toBe(204);
    expect((await tom.post(`/api/posts/${id}/restore`)).status).toBe(404);
    expect((await sara.post(`/api/posts/${id}/publish`)).status).toBe(404);
    const put = await request(app).put(`/api/posts/${id}`).send({ title: 'x', markdown: 'y' })
      .set({ 'X-Forwarded-Proto': 'https', Cookie: sara.cookie(), 'X-CSRF-Token': sara.csrfToken });
    expect(put.status).toBe(404);
    expect((await Post.findById(id).lean())!.deletedAt).not.toBeNull();
  });

  it('deleting an account touches only that account, and its old session is refused', async () => {
    const sara = await writer('sara');
    const tom = await writer('tom');
    await tom.post('/api/posts', { title: 'Tom', markdown: 'Text' });
    const saraElsewhere = await login('sara@example.com', 'right password');
    expect((await sara.post('/api/settings/delete-account', { password: 'right password', userId: 'x' })).status).toBe(204);
    expect(await User.countDocuments({ username: 'tom' })).toBe(1);
    expect(await Post.countDocuments()).toBe(1);
    expect((await saraElsewhere.get('/api/settings')).status).toBe(401);
    expect((await tom.get('/api/settings')).status).toBe(200);
  });

  it('refuses settings changes without the CSRF token or a login', async () => {
    const sara = await writer('sara');
    expect((await sara.post('/api/settings/delete-account', { password: 'right password' }, {})).status).toBe(403);
    expect((await (await browser(app)).post('/api/settings/password', { currentPassword: 'a', newPassword: 'bbbbbbbb' })).status).toBe(401);
  });

  it('a session ended by a password change stays ended', async () => {
    const sara = await writer('sara', 'old password');
    const other = await login('sara@example.com', 'old password');
    await sara.post('/api/settings/password', { currentPassword: 'old password', newPassword: 'new password 1' });
    expect((await other.get('/api/posts/mine')).status).toBe(401);
    expect((await other.post('/api/settings/password', { currentPassword: 'new password 1', newPassword: 'third password' })).status).toBeGreaterThanOrEqual(400);
    expect((await sara.get('/api/posts/mine')).status).toBe(200);
  });
});

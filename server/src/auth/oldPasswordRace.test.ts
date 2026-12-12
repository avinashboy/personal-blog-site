// T64, T65, T66: a request caught mid-check cannot act on what it checked once a reset, password change or suspension has
// finished, and a delete that stops part way does not lock the account.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { browser, clearDb, outbox, startTestApp, stopTestApp } from '../test/setup.ts';
import { Post } from '../posts/model.ts';
import { User } from '../users/model.ts';
import { signUp } from './service.ts';
import { requestReset } from './reset.ts';

// Holds the next call of one step after it has done its work, so the order of the two requests is fixed, not left to timing.
type Step = 'check' | 'hash' | 'delete posts';
const hold = vi.hoisted(() => ({
  next: null as null | { step: Step; wait: () => Promise<void> },
  async after<T>(step: Step, work: Promise<T>): Promise<T> {
    const result = await work;
    const held = hold.next;
    if (held?.step !== step) return result;
    hold.next = null;
    await held.wait();
    return result;
  },
}));
vi.mock('./passwords.ts', async (importOriginal) => {
  const real = await importOriginal<typeof import('./passwords.ts')>();
  return {
    ...real,
    checkPassword: (plain: string, hash: string) => hold.after('check', real.checkPassword(plain, hash)),
    hashPassword: (plain: string) => hold.after('hash', real.hashPassword(plain)),
  };
});
vi.mock('../posts/repository.ts', async (importOriginal) => {
  const real = await importOriginal<typeof import('../posts/repository.ts')>();
  return {
    ...real,
    deleteAllPostsOf: (id: Parameters<typeof real.deleteAllPostsOf>[0]) => hold.after('delete posts', real.deleteAllPostsOf(id)),
  };
});

let app: Awaited<ReturnType<typeof startTestApp>>;
beforeAll(async () => {
  app = await startTestApp();
});
afterAll(stopTestApp);
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});
beforeEach(async () => {
  hold.next = null;
  await clearDb();
  outbox.outbox.length = 0;
  await signUp({ username: 'sara', email: EMAIL, password: OLD });
});

type Client = Awaited<ReturnType<typeof browser>>;
const EMAIL = 'sara@example.com';
const OLD = 'old password';
const NEW = 'brand new password';

const logIn = (agent: Client, password: string) => agent.post('/api/auth/login', { email: EMAIL, password });
const usable = async (agent: Client) => (await agent.get('/api/posts/mine')).status === 200;

async function loggedIn(password: string): Promise<Client> {
  const agent = await browser(app);
  const res = await logIn(agent, password);
  expect(res.status).toBe(200);
  agent.csrfToken = res.body.csrfToken;
  return agent;
}

/** Starts `request`, waits until its `step` is held, runs `meanwhile` to the end, then lets the request go on. */
async function heldDuring<T>(request: () => Promise<T>, meanwhile: () => Promise<void>, step: Step = 'check'): Promise<T> {
  let release = () => {};
  const released = new Promise<void>((resolve) => { release = resolve; });
  const entered = new Promise<void>((resolve) => {
    hold.next = { step, wait: () => { resolve(); return released; } };
  });
  const pending = request();
  await entered;
  try {
    await meanwhile();
  } finally {
    release();
  }
  return pending;
}

async function useResetLink(agent: Client) {
  await requestReset({ email: EMAIL }, { mailer: outbox, appUrl: 'http://localhost:5173' });
  const token = new URL(outbox.outbox.at(-1)!.text.match(/http\S+/)![0]).searchParams.get('token')!;
  return agent.post('/api/auth/reset-password', { token, password: NEW });
}

async function resetPasswordIn(agent: Client) {
  expect((await useResetLink(agent)).status).toBe(200);
}

async function changePasswordIn(agent: Client) {
  expect((await agent.post('/api/settings/password', { currentPassword: OLD, newPassword: NEW })).status).toBe(200);
}

/** Logs a new admin in and returns what they can do to Sara's account. */
async function staff() {
  await signUp({ username: 'boss', email: 'boss@example.com', password: OLD });
  await User.updateOne({ username: 'boss' }, { role: 'admin' });
  const agent = await browser(app);
  agent.csrfToken = (await agent.post('/api/auth/login', { email: 'boss@example.com', password: OLD })).body.csrfToken;
  const id = (await User.findOne({ email: EMAIL }).lean())!._id.toString();
  return async (action: 'suspend' | 'unsuspend') =>
    expect((await agent.post(`/api/admin/accounts/${id}/${action}`)).status).toBe(204);
}

describe.each([
  ['a reset', () => browser(app), resetPasswordIn],
  ['a password change in Settings', () => loggedIn(OLD), changePasswordIn],
])('a log in with the old password, held mid-check during %s', (_, openOwner, setNewPassword) => {
  it('ends up with no usable session, while the browser that set the new password stays logged in', async () => {
    const owner = await openOwner();
    const thief = await browser(app);
    await heldDuring(() => logIn(thief, OLD), () => setNewPassword(owner));
    expect(await usable(thief)).toBe(false);
    expect((await thief.get('/api/auth/session')).body.user).toBeNull();
    expect(await usable(owner)).toBe(true);
    expect(await usable(await loggedIn(NEW))).toBe(true);
  });
});

it('a password change in Settings, held mid-check during a reset, cannot replace the password the reset set', async () => {
  const thief = await loggedIn(OLD);
  const owner = await browser(app);
  const res = await heldDuring(
    () => thief.post('/api/settings/password', { currentPassword: OLD, newPassword: 'the thief password' }),
    () => resetPasswordIn(owner),
  );
  expect(res.status).toBe(400);
  expect(res.body.fields).toEqual({ currentPassword: "That's not your current password." });
  expect(await usable(thief)).toBe(false);
  expect(await usable(owner)).toBe(true);
  expect((await logIn(await browser(app), 'the thief password')).status).toBe(401);
  expect(await usable(await loggedIn(NEW))).toBe(true);
});

it('an account stored before password versions were kept logs in, keeps its browser through a change and ends the others', async () => {
  await User.collection.updateOne({ email: EMAIL }, { $unset: { passwordVersion: '' } });
  const [owner, other] = [await loggedIn(OLD), await loggedIn(OLD)];
  expect(await usable(owner)).toBe(true);
  await changePasswordIn(owner);
  expect(await usable(owner)).toBe(true);
  expect(await usable(other)).toBe(false);
});

describe('Delete account', () => {
  const deleteIn = (agent: Client, password: string) => agent.post('/api/settings/delete-account', { password });
  const writePost = async (agent: Client) =>
    expect((await agent.post('/api/posts', { title: 'Kept', body: 'Words' })).status).toBe(201);
  const left = async () => [await User.countDocuments(), await Post.countDocuments()];

  it('held mid-check with the old password during a reset, leaves the account and its posts', async () => {
    const thief = await loggedIn(OLD);
    await writePost(thief);
    const owner = await browser(app);
    const res = await heldDuring(() => deleteIn(thief, OLD), () => resetPasswordIn(owner));
    expect(await left()).toEqual([1, 1]);
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({ password: "That's not your current password." });
    expect(await usable(owner)).toBe(true);
    expect(await usable(thief)).toBe(false);
  });

  it('once under way, is not overtaken by a reset that is told it worked', async () => {
    const owner = await loggedIn(OLD);
    await writePost(owner);
    const other = await browser(app);
    const res = await heldDuring(() => deleteIn(owner, OLD), async () => {
      expect((await useResetLink(other)).status).toBe(410); // told the link no longer works
    }, 'delete posts');
    expect(res.status).toBe(204);
    expect(await left()).toEqual([0, 0]);
  });

  it('with the current password, after a reset, removes the account and its posts', async () => {
    const owner = await browser(app);
    await resetPasswordIn(owner);
    owner.csrfToken = (await owner.get('/api/auth/session')).body.csrfToken;
    await writePost(owner);
    expect((await deleteIn(owner, NEW)).status).toBe(204);
    expect(await left()).toEqual([0, 0]);
  });

  it('held mid-check during a suspension, leaves the account suspended and its posts in place', async () => {
    const act = await staff();
    const writer = await loggedIn(OLD);
    await writePost(writer);
    const res = await heldDuring(() => deleteIn(writer, OLD), () => act('suspend'));
    expect(await left()).toEqual([2, 1]); // Sara and the admin
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({ password: "That's not your current password." });
    expect((await User.findOne({ email: EMAIL }).lean())!.suspended).toBe(true);
    await act('unsuspend');
    expect((await deleteIn(await loggedIn(OLD), OLD)).status).toBe(204);
  });

  const recoveries: [string, (owner: Client) => Promise<void>, password: string | null][] = [
    ['change the password in Settings', changePasswordIn, NEW],
    ['reset it by email', async () => resetPasswordIn(await browser(app)), NEW],
    ['delete the account again', async (owner) => {
      expect((await deleteIn(owner, OLD)).status).toBe(204);
      expect(await left()).toEqual([0, 0]);
    }, null],
  ];

  it.each(recoveries)('that fails part way lets the owner %s at once', async (_, recover, password) => {
    const owner = await loggedIn(OLD);
    await writePost(owner);
    hold.next = { step: 'delete posts', wait: () => Promise.reject(new Error('the database went away')) };
    const res = await deleteIn(owner, OLD);
    expect(res.status).toBe(500);
    expect(res.text).not.toContain('went away');
    expect(await User.countDocuments()).toBe(1);
    await recover(owner);
    if (password) expect((await deleteIn(await loggedIn(password), password)).status).toBe(204);
    expect(await left()).toEqual([0, 0]);
  });

  // The held delete runs no more code while the owner recovers, exactly what the API stopping part way leaves behind.
  // It is let go afterwards, to show that a delete that was only slow cannot remove an account that has moved on.
  it.each(recoveries)('that stops part way with no clean-up lets the owner %s a minute later', async (_, recover, password) => {
    const owner = await loggedIn(OLD);
    await writePost(owner);
    const late = await heldDuring(() => deleteIn(owner, OLD), async () => {
      vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 61_000 });
      await recover(owner);
    }, 'delete posts');
    expect(late.status).toBe(password ? 400 : 204);
    if (password) expect((await deleteIn(await loggedIn(password), password)).status).toBe(204);
    expect(await left()).toEqual([0, 0]);
  });

  it('still under way refuses a password change in Settings and says why', async () => {
    const owner = await loggedIn(OLD);
    const res = await heldDuring(() => deleteIn(owner, OLD), async () => {
      const refusal = await owner.post('/api/settings/password', { currentPassword: OLD, newPassword: NEW });
      expect(refusal.status).toBe(409);
      expect(refusal.body).toEqual({ error: 'This account is being deleted. If it is still here in a minute, try again.' });
    }, 'delete posts');
    expect(res.status).toBe(204);
    expect(await left()).toEqual([0, 0]);
  });

  it('has the database give up on removing the posts well before a new password is allowed again', async () => {
    const removePosts = vi.spyOn(Post.collection, 'deleteMany');
    expect((await deleteIn(await loggedIn(OLD), OLD)).status).toBe(204);
    expect(removePosts.mock.calls[0]![1]).toMatchObject({ maxTimeMS: 30_000 });
  });
});

describe('a suspension, later lifted', () => {
  it.each<[string, () => Promise<Client>, (agent: Client) => Promise<unknown>, Step]>([
    ['a log in', () => browser(app), (agent) => logIn(agent, OLD), 'check'],
    ['a reset', () => browser(app), useResetLink, 'hash'],
    ['a password change in Settings', () => loggedIn(OLD),
      (agent) => agent.post('/api/settings/password', { currentPassword: OLD, newPassword: NEW }), 'hash'],
  ])('leaves no usable session to %s held while it was made', async (_, open, request, step) => {
    const act = await staff();
    const writer = await open();
    await heldDuring(() => request(writer), () => act('suspend'), step);
    expect(await usable(writer)).toBe(false);
    await act('unsuspend');
    expect(await usable(writer)).toBe(false);
  });

  it('refuses a log in while it lasts and lets the writer log in again after', async () => {
    const act = await staff();
    const before = await loggedIn(OLD);
    await act('suspend');
    expect((await logIn(await browser(app), OLD)).body.reason).toBe('suspended');
    await act('unsuspend');
    expect(await usable(before)).toBe(false);
    expect(await usable(await loggedIn(OLD))).toBe(true);
  });
});

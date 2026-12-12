// T64: a password check that started before a reset or a password change cannot act with the old password after it.
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { browser, clearDb, outbox, startTestApp, stopTestApp } from '../test/setup.ts';
import { User } from '../users/model.ts';
import { signUp } from './service.ts';
import { requestReset } from './reset.ts';

// Holds the next password check after bcrypt has answered, so the order of the two requests is fixed, not left to timing.
const hold = vi.hoisted(() => ({ next: null as null | (() => Promise<void>) }));
vi.mock('./passwords.ts', async (importOriginal) => {
  const real = await importOriginal<typeof import('./passwords.ts')>();
  return {
    ...real,
    checkPassword: async (plain: string, hash: string) => {
      const matches = await real.checkPassword(plain, hash);
      const held = hold.next;
      hold.next = null;
      await held?.();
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

/** Starts `request`, waits until its password check is held, runs `meanwhile` to the end, then lets the request go on. */
async function heldDuring<T>(request: () => Promise<T>, meanwhile: () => Promise<void>): Promise<T> {
  let release = () => {};
  const released = new Promise<void>((resolve) => { release = resolve; });
  const entered = new Promise<void>((resolve) => {
    hold.next = () => { resolve(); return released; };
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

async function resetPasswordIn(agent: Client) {
  await requestReset({ email: EMAIL }, { mailer: outbox, appUrl: 'http://localhost:5173' });
  const token = new URL(outbox.outbox.at(-1)!.text.match(/http\S+/)![0]).searchParams.get('token')!;
  const res = await agent.post('/api/auth/reset-password', { token, password: NEW });
  expect(res.status).toBe(200);
}

async function changePasswordIn(agent: Client) {
  expect((await agent.post('/api/settings/password', { currentPassword: OLD, newPassword: NEW })).status).toBe(200);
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

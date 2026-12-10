// Data access for users: the only place that queries the User collection.
import mongoose from 'mongoose';
import { User, type UserDoc } from './model.ts';

export interface PublicUser {
  id: string;
  username: string;
  role: UserDoc['role'];
}

export function toPublicUser(user: UserDoc): PublicUser {
  return { id: user._id.toString(), username: user.username, role: user.role };
}

export async function findUserById(id: string): Promise<UserDoc | null> {
  if (!mongoose.isValidObjectId(id)) return null;
  return User.findById(id).lean<UserDoc>();
}

export async function findUserByEmail(email: string): Promise<UserDoc | null> {
  return User.findOne({ email: email.toLowerCase() }).lean<UserDoc>();
}

export async function usernameExists(username: string): Promise<boolean> {
  return (await User.exists({ username })) !== null;
}

export async function emailExists(email: string): Promise<boolean> {
  return (await User.exists({ email: email.toLowerCase() })) !== null;
}

export async function createUser(data: { username: string; email: string; passwordHash: string }): Promise<UserDoc> {
  const user = await User.create({ username: data.username, email: data.email, passwordHash: data.passwordHash });
  return user.toObject<UserDoc>();
}

// shortcut: read-then-write, so parallel guesses can each count as one miss; switch to an atomic update if that matters.
export async function setLoginCounters(
  id: mongoose.Types.ObjectId,
  counters: { failedLogins: number; failedLoginsSince: Date | null; lockUntil: Date | null },
): Promise<void> {
  await User.updateOne({ _id: id }, { $set: counters });
}

/** True when a MongoDB unique-index error was caused by the given field. */
export function isDuplicateKey(err: unknown, field: string): boolean {
  const e = err as { code?: number; keyPattern?: Record<string, unknown> } | null;
  return e?.code === 11000 && !!e.keyPattern && field in e.keyPattern;
}

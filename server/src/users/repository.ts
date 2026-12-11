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

/** Applies a login-counter update pipeline in one atomic step, so parallel requests can't overwrite each other. */
export async function updateLoginCounters(id: mongoose.Types.ObjectId, pipeline: mongoose.PipelineStage[]): Promise<void> {
  await User.updateOne({ _id: id }, pipeline, { updatePipeline: true });
}

/** Sets the login counters only if the user also matches `condition`, atomically. True when it was set. */
export async function setLoginCountersIf(
  id: mongoose.Types.ObjectId,
  condition: mongoose.QueryFilter<UserDoc>,
  counters: { failedLogins: number; failedLoginsSince: Date | null; lockUntil: Date | null },
): Promise<boolean> {
  const { matchedCount } = await User.updateOne({ _id: id, ...condition }, { $set: counters });
  return matchedCount > 0;
}

/** Records one reset email if fewer than `max` went out in the `windowMs` before `now`, atomically. True when recorded. */
export async function reserveResetEmail(id: mongoose.Types.ObjectId, now: Date, max: number, windowMs: number): Promise<boolean> {
  const recent = {
    $filter: { input: { $ifNull: ['$resetEmailsAt', []] }, cond: { $gt: ['$$this', new Date(now.getTime() - windowMs)] } },
  };
  const { modifiedCount } = await User.updateOne(
    { _id: id, $expr: { $lt: [{ $size: recent }, max] } },
    [{ $set: { resetEmailsAt: { $concatArrays: [recent, [now]] } } }],
    { updatePipeline: true },
  );
  return modifiedCount > 0;
}

/** True when a MongoDB unique-index error was caused by the given field. */
export function isDuplicateKey(err: unknown, field: string): boolean {
  const e = err as { code?: number; keyPattern?: Record<string, unknown> } | null;
  return e?.code === 11000 && !!e.keyPattern && field in e.keyPattern;
}

/** The writer behind a public address; null when the username is unknown or the account is suspended. */
export async function findActiveUserByUsername(username: string): Promise<UserDoc | null> {
  return User.findOne({ username, suspended: false }).lean<UserDoc>();
}

/** Stores a new password hash and clears any login lock. */
export async function setPassword(id: mongoose.Types.ObjectId, passwordHash: string): Promise<void> {
  await User.updateOne({ _id: id }, { $set: { passwordHash, failedLogins: 0, failedLoginsSince: null, lockUntil: null } });
}

export async function deleteUser(id: mongoose.Types.ObjectId): Promise<void> {
  await User.deleteOne({ _id: id });
}

// Data access for users: the only place that queries the User collection.
import mongoose from 'mongoose';
import { User, type UserDoc } from './model.ts';
import { Post } from '../posts/model.ts';
import { escapeRegex } from '../lib/regex.ts';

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

/** Applies a login-counter update pipeline if the user also matches `condition`, in one atomic step. Null when it does not match. */
export async function claimLoginAttempt(
  id: mongoose.Types.ObjectId, condition: mongoose.QueryFilter<UserDoc>, pipeline: mongoose.PipelineStage[],
): Promise<UserDoc | null> {
  return User.findOneAndUpdate({ _id: id, ...condition }, pipeline, { updatePipeline: true, returnDocument: 'after' }).lean<UserDoc>();
}

export async function setLoginCounters(
  id: mongoose.Types.ObjectId, counters: { failedLogins: number; failedLoginsSince: Date | null; lockUntil: Date | null },
): Promise<void> {
  await User.updateOne({ _id: id }, { $set: counters });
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

/** Any account with this username, suspended or not (staff filters). */
export async function findUserByUsername(username: string): Promise<UserDoc | null> {
  return User.findOne({ username }).lean<UserDoc>();
}

/**
 * Stores a new password hash and clears any login lock. Returns the new password version, which every older session lacks.
 * In one atomic step, null when the account is gone, being deleted or suspended, or when `replacing` is given and is no longer
 * the stored hash.
 */
export async function setPassword(id: mongoose.Types.ObjectId, passwordHash: string, replacing?: string): Promise<number | null> {
  const updated = await User.findOneAndUpdate(
    { _id: id, deleting: { $ne: true }, suspended: { $ne: true }, ...(replacing && { passwordHash: replacing }) },
    { $set: { passwordHash, failedLogins: 0, failedLoginsSince: null, lockUntil: null }, $inc: { passwordVersion: 1 } },
    { returnDocument: 'after' },
  ).lean<UserDoc>();
  return updated && updated.passwordVersion;
}

/** Marks the account as being deleted if `passwordHash` is still the stored one, in one atomic step. False when it is not. */
export async function claimDeletion(id: mongoose.Types.ObjectId, passwordHash: string): Promise<boolean> {
  return (await User.updateOne({ _id: id, passwordHash }, { $set: { deleting: true } })).matchedCount > 0;
}

export async function deleteUser(id: mongoose.Types.ObjectId): Promise<void> {
  await User.deleteOne({ _id: id });
}

/** Gives the account with this email the admin role (admins are never suspended). Returns it as it was before; null when none. */
export async function makeAdminByEmail(email: string): Promise<UserDoc | null> {
  return User.findOneAndUpdate({ email: email.toLowerCase() }, { $set: { role: 'admin', suspended: false } }).lean<UserDoc>();
}

/**
 * Suspends or unsuspends a writer account in one write; admins never match. Suspending also moves the password version on, so
 * a log in that was being checked meanwhile stays worthless after the suspension is lifted (T65).
 * Returns the canonical (lowercase) id of the writer it updated, or null when no writer has that id.
 */
export async function setWriterSuspended(id: string, suspended: boolean): Promise<string | null> {
  if (!mongoose.isValidObjectId(id)) return null;
  const updated = await User.findOneAndUpdate(
    { _id: id, role: 'writer' },
    { $set: { suspended }, ...(suspended && { $inc: { passwordVersion: 1 } }) },
    { projection: { _id: 1 } },
  ).lean();
  return updated ? updated._id.toString() : null;
}

export interface AccountRow {
  _id: mongoose.Types.ObjectId;
  username: string;
  email: string;
  role: UserDoc['role'];
  suspended: boolean;
  createdAt: Date;
  /** Published posts, hidden ones included; drafts and trash are the writer's own business. */
  posts: number;
}

/**
 * One page of accounts, newest first, whose username or email starts with `prefix` (all when empty), and how many match.
 * One aggregate: each row's post count comes from a $lookup, never a query per account.
 */
export async function listAccounts(prefix: string, skip: number, limit: number): Promise<{ rows: AccountRow[]; total: number }> {
  const starts = new RegExp(`^${escapeRegex(prefix)}`);
  const match = prefix ? { $or: [{ username: starts }, { email: starts }] } : {};
  const [result] = await User.aggregate<{ rows: AccountRow[]; total: { n: number }[] }>([
    { $match: match },
    { $sort: { createdAt: -1, _id: -1 } },
    {
      $facet: {
        rows: [
          { $skip: skip },
          { $limit: limit },
          {
            $lookup: {
              from: Post.collection.name,
              localField: '_id',
              foreignField: 'userId',
              pipeline: [{ $match: { status: 'published', deletedAt: null } }, { $count: 'n' }],
              as: 'postCount',
            },
          },
          {
            $project: {
              username: 1, email: 1, role: 1, suspended: 1, createdAt: 1,
              posts: { $ifNull: [{ $first: '$postCount.n' }, 0] },
            },
          },
        ],
        total: [{ $count: 'n' }],
      },
    },
  ]);
  return { rows: result?.rows ?? [], total: result?.total[0]?.n ?? 0 };
}

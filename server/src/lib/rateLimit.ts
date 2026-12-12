// Per-key attempt counts in fixed windows, kept in MongoDB so each count is one atomic step, shared by every copy of the API.
import mongoose from 'mongoose';

export interface Limit {
  max: number;
  windowMs: number;
}

interface Counter {
  _id: string;
  count: number;
  resetAt: Date;
}

const counters = () => mongoose.connection.collection<Counter>('rate_limits');

/** Call once after connecting: lets MongoDB drop counters whose window has ended. */
export async function ensureRateLimitIndex(): Promise<void> {
  await counters().createIndex({ resetAt: 1 }, { expireAfterSeconds: 0 });
}

/** Counts one attempt for `key` before the work is done; false once the count is past the limit for this window. */
export async function claim(key: string, limit: Limit, now = new Date()): Promise<boolean> {
  const open = { $gte: ['$resetAt', now] }; // the window's last moment still counts, as in the account lock
  const doc = await counters().findOneAndUpdate(
    { _id: key },
    [{ $set: {
      count: { $cond: [open, { $add: ['$count', 1] }, 1] },
      resetAt: { $cond: [open, '$resetAt', new Date(now.getTime() + limit.windowMs)] },
    } }],
    { upsert: true, returnDocument: 'after' },
  );
  return doc!.count <= limit.max;
}

/** Takes back one claim, for an attempt that should not count (for example a right password). */
export async function release(key: string): Promise<void> {
  await counters().updateOne({ _id: key, count: { $gt: 0 } }, { $inc: { count: -1 } });
}

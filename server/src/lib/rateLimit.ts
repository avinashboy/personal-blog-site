// Per-key attempt counts over a sliding window, kept in MongoDB so each count is one atomic step, shared by every copy of the API.
import mongoose from 'mongoose';

export interface Limit {
  max: number;
  windowMs: number;
}

interface Counter {
  _id: string;
  /** Times of the claims still inside the window; never more than the limit, as refused claims are not kept. */
  hits: Date[];
  allowed: boolean;
  /** When MongoDB may drop the counter: one window after the last kept claim. */
  resetAt: Date;
}

const counters = () => mongoose.connection.collection<Counter>('rate_limits');

/** Call once after connecting: lets MongoDB drop counters whose window has ended. */
export async function ensureRateLimitIndex(): Promise<void> {
  await counters().createIndex({ resetAt: 1 }, { expireAfterSeconds: 0 });
}

/**
 * Counts one attempt for `key` before the work is done; false once `limit.max` attempts fall within the last `windowMs`.
 * Sliding, not fixed, so attempts on both sides of a window's end cannot add up past the limit in any one window.
 */
export async function claim(key: string, limit: Limit, now = new Date()): Promise<boolean> {
  const since = new Date(now.getTime() - limit.windowMs); // a claim exactly one window old still counts, as in the account lock
  const doc = await counters().findOneAndUpdate(
    { _id: key },
    [
      { $set: { hits: { $filter: { input: { $ifNull: ['$hits', []] }, cond: { $gte: ['$$this', since] } } } } },
      { $set: { allowed: { $lt: [{ $size: '$hits' }, limit.max] } } },
      { $set: {
        hits: { $cond: ['$allowed', { $concatArrays: ['$hits', [now]] }, '$hits'] },
        resetAt: { $cond: ['$allowed', new Date(now.getTime() + limit.windowMs), { $ifNull: ['$resetAt', now] }] },
      } },
    ],
    { upsert: true, returnDocument: 'after' },
  );
  return doc!.allowed;
}

/** Takes back one claim, for an attempt that should not count (for example a right password). */
export async function release(key: string): Promise<void> {
  await counters().updateOne({ _id: key }, { $pop: { hits: 1 } });
}

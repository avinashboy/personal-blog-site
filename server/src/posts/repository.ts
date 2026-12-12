// Data access for posts: the only place that queries the Post collection. Every lookup is scoped to its owner.
import mongoose from 'mongoose';
import { Post, type PostDoc } from './model.ts';
import { User } from '../users/model.ts';
import { escapeRegex } from '../lib/regex.ts';

export interface PostFields {
  title: string;
  slug: string;
  markdown: string;
  excerpt: string;
}

const ownFilter = (userId: string, id: string) => ({ _id: id, userId, deletedAt: null });

/** The writer's own, not-trashed post; null for a bad id, another writer's post, or a trashed one. */
export async function findOwnPost(userId: string, id: string): Promise<PostDoc | null> {
  if (!mongoose.isValidObjectId(id)) return null;
  return Post.findOne(ownFilter(userId, id)).lean<PostDoc>();
}

/** One page of the writer's not-trashed posts, newest first, without their text. */
export async function listOwnPosts(userId: string, skip: number, limit: number): Promise<PostDoc[]> {
  return Post.find({ userId, deletedAt: null })
    .select('-markdown')
    .sort({ createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit)
    .lean<PostDoc[]>();
}

export interface StatusCounts {
  published: number;
  drafts: number;
  hidden: number;
}

/** How many not-trashed posts the writer has of each kind; hidden by staff wins over published or draft. */
export async function countOwnPosts(userId: string): Promise<StatusCounts> {
  const groups = await Post.aggregate<{ _id: { status: string; hidden: boolean }; n: number }>([
    { $match: { userId: new mongoose.Types.ObjectId(userId), deletedAt: null } },
    { $group: { _id: { status: '$status', hidden: '$hidden' }, n: { $sum: 1 } } },
  ]);
  const counts = { published: 0, drafts: 0, hidden: 0 };
  for (const { _id, n } of groups) {
    if (_id.hidden) counts.hidden += n;
    else if (_id.status === 'published') counts.published += n;
    else counts.drafts += n;
  }
  return counts;
}

/** In one query: the writer's slugs (trashed posts included, `exceptId` left out) that are `base` or `stem-N`. */
export async function slugsLike(userId: string, base: string, stem: string, exceptId?: string): Promise<Set<string>> {
  const filter = { userId, $or: [{ slug: base }, { slug: new RegExp(`^${escapeRegex(stem)}-\\d+$`) }], ...(exceptId && { _id: { $ne: exceptId } }) };
  const docs = await Post.find(filter).select('slug').lean<{ slug: string }[]>();
  return new Set(docs.map((d) => d.slug));
}

export async function createPost(userId: string, fields: PostFields): Promise<PostDoc> {
  const post = await Post.create({ userId, ...fields });
  return post.toObject<PostDoc>();
}

/** A published post needs a title and some text; these filters make that part of the write itself, so no save can race past it. */
const HAS_TEXT = { title: /\S/, markdown: /\S/ };

/** Saves the fields; with `draftOnly` (a blank title or text) it only touches a post that is not published. */
export async function updateOwnPost(userId: string, id: string, fields: PostFields, draftOnly = false): Promise<PostDoc | null> {
  if (!mongoose.isValidObjectId(id)) return null;
  const filter = { ...ownFilter(userId, id), ...(draftOnly && { status: 'draft' as const }) };
  return Post.findOneAndUpdate(filter, { $set: fields }, { returnDocument: 'after' }).lean<PostDoc>();
}

export async function setOwnPostStatus(
  userId: string,
  id: string,
  set: { status: PostDoc['status']; firstPublishedAt?: Date },
): Promise<PostDoc | null> {
  if (!mongoose.isValidObjectId(id)) return null;
  const filter = { ...ownFilter(userId, id), ...(set.status === 'published' && HAS_TEXT) };
  return Post.findOneAndUpdate(filter, { $set: set }, { returnDocument: 'after' }).lean<PostDoc>();
}

/** Moves the writer's own post to the trash; null if it is not theirs or already trashed. */
export async function trashOwnPost(userId: string, id: string): Promise<PostDoc | null> {
  if (!mongoose.isValidObjectId(id)) return null;
  return Post.findOneAndUpdate(ownFilter(userId, id), { $set: { deletedAt: new Date() } }, { returnDocument: 'after' }).lean<PostDoc>();
}

/** Takes the writer's own post out of the trash as a draft (never straight back to live); null if it is not in their trash. */
export async function restoreOwnPost(userId: string, id: string): Promise<PostDoc | null> {
  if (!mongoose.isValidObjectId(id)) return null;
  const filter = { _id: id, userId, deletedAt: { $ne: null } };
  return Post.findOneAndUpdate(filter, { $set: { deletedAt: null, status: 'draft' } }, { returnDocument: 'after' }).lean<PostDoc>();
}

/** One page of the writer's trash, most recently deleted first, without the text, and how many there are. */
export async function listOwnTrash(userId: string, skip: number, limit: number): Promise<{ docs: PostDoc[]; total: number }> {
  const filter = { userId, deletedAt: { $ne: null } };
  const [docs, total] = await Promise.all([
    Post.find(filter).select('-markdown').sort({ deletedAt: -1, _id: -1 }).skip(skip).limit(limit).lean<PostDoc[]>(),
    Post.countDocuments(filter),
  ]);
  return { docs, total };
}

/** What anyone may read: published, not hidden by staff, not in the trash. (The writer must also be active.) */
export const PUBLIC_FILTER = { status: 'published', hidden: false, deletedAt: null } as const;

/** The writer's public post with this slug, or null. */
export async function findPublicPost(userId: mongoose.Types.ObjectId, slug: string): Promise<PostDoc | null> {
  return Post.findOne({ ...PUBLIC_FILTER, userId, slug }).lean<PostDoc>();
}

export interface FeedRow {
  title: string;
  slug: string;
  excerpt: string;
  firstPublishedAt: Date;
  username: string;
}

/**
 * One page of public posts, newest first by first-published date, with each writer's username, in a single aggregate:
 * the $lookup joins the writer and drops posts of suspended writers, so there is never a query per post.
 */
export async function listPublicFeed(skip: number, limit: number, userId?: mongoose.Types.ObjectId): Promise<{ rows: FeedRow[]; total: number }> {
  const [result] = await Post.aggregate<{ rows: FeedRow[]; total: { n: number }[] }>([
    { $match: { ...PUBLIC_FILTER, ...(userId && { userId }) } },
    { $sort: { firstPublishedAt: -1, _id: -1 } },
    {
      $lookup: {
        from: User.collection.name,
        localField: 'userId',
        foreignField: '_id',
        pipeline: [{ $match: { suspended: false } }, { $project: { _id: 0, username: 1 } }],
        as: 'writer',
      },
    },
    { $unwind: '$writer' },
    {
      $facet: {
        rows: [
          { $skip: skip },
          { $limit: limit },
          { $project: { _id: 0, title: 1, slug: 1, excerpt: 1, firstPublishedAt: 1, username: '$writer.username' } },
        ],
        total: [{ $count: 'n' }],
      },
    },
  ]);
  return { rows: result?.rows ?? [], total: result?.total[0]?.n ?? 0 };
}

/** What staff may see: published posts, hidden ones included. Never drafts or the trash. */
const STAFF_FILTER = { status: 'published', deletedAt: null } as const;

export interface StaffPostRow {
  _id: mongoose.Types.ObjectId;
  title: string;
  slug: string;
  hidden: boolean;
  firstPublishedAt: Date;
  username: string;
}

/** One page of published posts (of one writer if given), newest first, with each writer's username, in one aggregate. */
export async function listStaffPosts(skip: number, limit: number, userId?: mongoose.Types.ObjectId): Promise<{ rows: StaffPostRow[]; total: number }> {
  const [result] = await Post.aggregate<{ rows: StaffPostRow[]; total: { n: number }[] }>([
    { $match: { ...STAFF_FILTER, ...(userId && { userId }) } },
    { $sort: { firstPublishedAt: -1, _id: -1 } },
    {
      $facet: {
        rows: [
          { $skip: skip },
          { $limit: limit },
          { $lookup: { from: User.collection.name, localField: 'userId', foreignField: '_id', pipeline: [{ $project: { _id: 0, username: 1 } }], as: 'writer' } },
          { $unwind: '$writer' },
          { $project: { title: 1, slug: 1, hidden: 1, firstPublishedAt: 1, username: '$writer.username' } },
        ],
        total: [{ $count: 'n' }],
      },
    },
  ]);
  return { rows: result?.rows ?? [], total: result?.total[0]?.n ?? 0 };
}

/** Hides or unhides a published, not-trashed post; false if there is no such post. */
export async function setPostHidden(id: string, hidden: boolean): Promise<boolean> {
  if (!mongoose.isValidObjectId(id)) return false;
  return (await Post.updateOne({ _id: id, ...STAFF_FILTER }, { $set: { hidden } })).matchedCount > 0;
}

/** How many posts the writer has in all, trash included, and how many of those are in the trash. */
export async function countAllOwnPosts(userId: string): Promise<{ total: number; trashed: number }> {
  const [total, trashed] = await Promise.all([
    Post.countDocuments({ userId }),
    Post.countDocuments({ userId, deletedAt: { $ne: null } }),
  ]);
  return { total, trashed };
}

/** Below DELETION_CLAIM_MS (users/repository.ts), so no post removal is still running when a new password is allowed again. */
const DELETE_POSTS_MAX_MS = 30_000;

/** Deletes every post of the writer for good, trash included (account deletion). Fails if the database needs too long. */
export async function deleteAllPostsOf(userId: mongoose.Types.ObjectId): Promise<void> {
  await Post.deleteMany({ userId }, { maxTimeMS: DELETE_POSTS_MAX_MS });
}

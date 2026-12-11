// Data access for posts: the only place that queries the Post collection. Every lookup is scoped to its owner.
import mongoose from 'mongoose';
import { Post, type PostDoc } from './model.ts';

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

/** True when another of the writer's posts (trashed ones included) has this slug. */
export async function slugTaken(userId: string, slug: string, exceptId?: string): Promise<boolean> {
  const filter = exceptId ? { userId, slug, _id: { $ne: exceptId } } : { userId, slug };
  return (await Post.exists(filter)) !== null;
}

export async function createPost(userId: string, fields: PostFields): Promise<PostDoc> {
  const post = await Post.create({ userId, ...fields });
  return post.toObject<PostDoc>();
}

export async function updateOwnPost(userId: string, id: string, fields: PostFields): Promise<PostDoc | null> {
  if (!mongoose.isValidObjectId(id)) return null;
  return Post.findOneAndUpdate(ownFilter(userId, id), { $set: fields }, { returnDocument: 'after' }).lean<PostDoc>();
}

export async function setOwnPostStatus(
  userId: string,
  id: string,
  set: { status: PostDoc['status']; firstPublishedAt?: Date },
): Promise<PostDoc | null> {
  if (!mongoose.isValidObjectId(id)) return null;
  return Post.findOneAndUpdate(ownFilter(userId, id), { $set: set }, { returnDocument: 'after' }).lean<PostDoc>();
}

/** What anyone may read: published, not hidden by staff, not in the trash. (The writer must also be active.) */
export const PUBLIC_FILTER = { status: 'published', hidden: false, deletedAt: null } as const;

/** The writer's public post with this slug, or null. */
export async function findPublicPost(userId: mongoose.Types.ObjectId, slug: string): Promise<PostDoc | null> {
  return Post.findOne({ ...PUBLIC_FILTER, userId, slug }).lean<PostDoc>();
}

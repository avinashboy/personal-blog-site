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

/** The writer's not-trashed posts, newest first, without their text. */
export async function listOwnPosts(userId: string): Promise<PostDoc[]> {
  return Post.find({ userId, deletedAt: null }).select('-markdown').sort({ createdAt: -1, _id: -1 }).lean<PostDoc[]>();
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

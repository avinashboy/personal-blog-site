// Rules for what anyone may read: only published, not-hidden, not-trashed posts of active writers. Anything else is "not found".
import { findActiveUserByUsername } from '../users/repository.ts';
import { findPublicPost } from './repository.ts';

export interface PublicPost {
  title: string;
  slug: string;
  markdown: string;
  username: string;
  firstPublishedAt: string;
}

const MAX_PARAM = 200; // longer than any username or slug, so such an address can't exist

/** The post at /@username/slug, or null whatever the reason (missing, draft, trashed, hidden, suspended writer). */
export async function getPublicPost(username: string, slug: string): Promise<PublicPost | null> {
  if (username.length > MAX_PARAM || slug.length > MAX_PARAM) return null;
  const writer = await findActiveUserByUsername(username);
  if (!writer) return null;
  const post = await findPublicPost(writer._id, slug);
  if (!post?.firstPublishedAt) return null;
  return { title: post.title, slug: post.slug, markdown: post.markdown, username: writer.username, firstPublishedAt: post.firstPublishedAt.toISOString() };
}

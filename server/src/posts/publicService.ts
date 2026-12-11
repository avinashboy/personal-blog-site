// Rules for what anyone may read: only published, not-hidden, not-trashed posts of active writers. Anything else is "not found".
import { findActiveUserByUsername } from '../users/repository.ts';
import { findPublicPost, listPublicFeed, type FeedRow } from './repository.ts';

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

/** Public lists load 20 posts a page. */
export const FEED_PAGE_SIZE = 20;

export interface FeedPost {
  title: string;
  slug: string;
  excerpt: string;
  username: string;
  firstPublishedAt: string;
}

export interface FeedPage {
  posts: FeedPost[];
  page: number;
  pageSize: number;
  total: number;
}

const toFeedPost = (r: FeedRow): FeedPost => ({ ...r, firstPublishedAt: r.firstPublishedAt.toISOString() });

async function feedPage(page: number, userId?: Parameters<typeof listPublicFeed>[2]): Promise<FeedPage> {
  const { rows, total } = await listPublicFeed((page - 1) * FEED_PAGE_SIZE, FEED_PAGE_SIZE, userId);
  return { posts: rows.map(toFeedPost), page, pageSize: FEED_PAGE_SIZE, total };
}

/** Home: the latest public posts from every active writer. */
export const getHomeFeed = (page: number) => feedPage(page);

/** The writer page: one active writer's public posts, or null when the username is unknown or suspended. */
export async function getWriterFeed(username: string, page: number): Promise<(FeedPage & { username: string }) | null> {
  if (username.length > MAX_PARAM) return null;
  const writer = await findActiveUserByUsername(username);
  if (!writer) return null;
  return { username: writer.username, ...(await feedPage(page, writer._id)) };
}

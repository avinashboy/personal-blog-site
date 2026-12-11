// Business rules for writing posts: validate, make the slug unique for this writer, store the excerpt, publish and unpublish.
import { fieldErrors, type FieldErrors } from '../auth/validation.ts';
import { logger } from '../lib/logger.ts';
import { isDuplicateKey } from '../users/repository.ts';
import { makeExcerpt } from './excerpt.ts';
import type { PostDoc } from './model.ts';
import {
  countOwnPosts,
  createPost,
  findOwnPost,
  listOwnPosts,
  listOwnTrash,
  restoreOwnPost,
  setOwnPostStatus,
  slugsLike,
  trashOwnPost,
  updateOwnPost,
  type PostFields,
  type StatusCounts,
} from './repository.ts';
import { freeSlugs, slugify, slugStem } from './slug.ts';
import { savePostSchema } from './validation.ts';

export interface PostSummary {
  id: string;
  title: string;
  slug: string;
  status: PostDoc['status'];
  hidden: boolean;
  createdAt: string;
  updatedAt: string;
  firstPublishedAt: string | null;
}
export interface OwnPost extends PostSummary {
  markdown: string;
  excerpt: string;
}

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

export function toSummary(p: PostDoc): PostSummary {
  return {
    id: p._id.toString(),
    title: p.title,
    slug: p.slug,
    status: p.status,
    hidden: p.hidden,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    firstPublishedAt: iso(p.firstPublishedAt),
  };
}

export function toOwnPost(p: PostDoc): OwnPost {
  return { ...toSummary(p), markdown: p.markdown, excerpt: p.excerpt };
}

export type SaveResult = { ok: true; post: OwnPost } | { ok: false; reason: 'invalid'; fields: FieldErrors } | { ok: false; reason: 'not-found' } | { ok: false; reason: 'slug-busy' };

// A duplicate-key error means another save took that slug at the same moment. Each try costs one slug query and
// one write, and retries spread over the next few free slugs so racing saves stop picking the same one.
const SLUG_TRIES = 6;
const SLUG_SPREAD = 10;

/** Creates the post (no id) or updates the writer's own post. A taken slug gets -2, -3... */
export async function savePost(userId: string, id: string | null, input: unknown): Promise<SaveResult> {
  const parsed = savePostSchema.safeParse(input ?? {});
  if (!parsed.success) return { ok: false, reason: 'invalid', fields: fieldErrors(parsed.error) };
  const { title, markdown } = parsed.data;
  const base = parsed.data.slug || slugify(title) || 'untitled';

  if (id && !(await findOwnPost(userId, id))) return { ok: false, reason: 'not-found' };
  const missing = missingText({ title, markdown });
  for (let attempt = 1; attempt <= SLUG_TRIES; attempt++) {
    const free = freeSlugs(base, await slugsLike(userId, base, slugStem(base), id ?? undefined), SLUG_SPREAD);
    if (free.length === 0) break;
    const slug = attempt === 1 ? free[0] : free[Math.floor(Math.random() * free.length)];
    const fields: PostFields = { title, slug, markdown, excerpt: makeExcerpt(markdown) };
    try {
      const post = id ? await updateOwnPost(userId, id, fields, missing !== null) : await createPost(userId, fields);
      if (post) return { ok: true, post: toOwnPost(post) };
      // Nothing matched: gone, or published and this save would leave it without a title or text.
      return missing && (await findOwnPost(userId, id!)) ? { ok: false, reason: 'invalid', fields: missing } : { ok: false, reason: 'not-found' };
    } catch (err) {
      if (!isDuplicateKey(err, 'slug')) throw err;
    }
  }
  logger.warn('No free slug for a post', { userId, postId: id, slug: base });
  return { ok: false, reason: 'slug-busy' };
}

export async function getOwnPost(userId: string, id: string): Promise<OwnPost | null> {
  const post = await findOwnPost(userId, id);
  return post ? toOwnPost(post) : null;
}

/** Lists never return every row: one page of this many at a time. */
export const PAGE_SIZE = 50;

export interface OwnPage {
  posts: PostSummary[];
  page: number;
  pageSize: number;
  total: number;
  counts: StatusCounts;
}

export async function listOwn(userId: string, page: number): Promise<OwnPage> {
  const [docs, counts] = await Promise.all([listOwnPosts(userId, (page - 1) * PAGE_SIZE, PAGE_SIZE), countOwnPosts(userId)]);
  const total = counts.published + counts.drafts + counts.hidden;
  return { posts: docs.map(toSummary), page, pageSize: PAGE_SIZE, total, counts };
}

export const PUBLISH_MESSAGES = { title: 'Add a title to publish', markdown: 'Add some text to publish' } as const;

/** The publish messages for a blank title or text (spaces alone are not text), or null when both are there. */
function missingText(post: { title: string; markdown: string }): FieldErrors | null {
  const fields: FieldErrors = {};
  if (!post.title.trim()) fields.title = PUBLISH_MESSAGES.title;
  if (!post.markdown.trim()) fields.markdown = PUBLISH_MESSAGES.markdown;
  return Object.keys(fields).length > 0 ? fields : null;
}

/** Publishes the post as last saved. It needs a title and some text; the first-published date is set once and kept. */
export async function publishPost(userId: string, id: string): Promise<SaveResult> {
  const post = await findOwnPost(userId, id);
  if (!post) return { ok: false, reason: 'not-found' };
  const missing = missingText(post);
  if (missing) return { ok: false, reason: 'invalid', fields: missing };
  // The write checks the title and text again, so a save that empties the post meanwhile cannot slip through.
  const updated = await setOwnPostStatus(userId, id, { status: 'published', firstPublishedAt: post.firstPublishedAt ?? new Date() });
  if (updated) return { ok: true, post: toOwnPost(updated) };
  const now = await findOwnPost(userId, id);
  return now ? { ok: false, reason: 'invalid', fields: missingText(now) ?? {} } : { ok: false, reason: 'not-found' };
}

/** Turns the post back into a draft; it keeps its first-published date for the next publish. */
export async function unpublishPost(userId: string, id: string): Promise<SaveResult> {
  const updated = await setOwnPostStatus(userId, id, { status: 'draft' });
  return updated ? { ok: true, post: toOwnPost(updated) } : { ok: false, reason: 'not-found' };
}

export interface TrashedPost {
  id: string;
  title: string;
  deletedAt: string;
}
export interface TrashPage {
  posts: TrashedPost[];
  page: number;
  pageSize: number;
  total: number;
}

/** One page of the writer's trash; the screen works out the days left from deletedAt. */
export async function listTrash(userId: string, page: number): Promise<TrashPage> {
  const { docs, total } = await listOwnTrash(userId, (page - 1) * PAGE_SIZE, PAGE_SIZE);
  const posts = docs.map((p) => ({ id: p._id.toString(), title: p.title, deletedAt: p.deletedAt!.toISOString() }));
  return { posts, page, pageSize: PAGE_SIZE, total };
}

/** Moves the post to the trash: it leaves My posts and every public page at once. */
export async function trashPost(userId: string, id: string): Promise<boolean> {
  return (await trashOwnPost(userId, id)) !== null;
}

/** Brings a trashed post back as a draft with its slug (slugs stay unique with the trash included, so it never clashes). */
export async function restorePost(userId: string, id: string): Promise<SaveResult> {
  const post = await restoreOwnPost(userId, id);
  return post ? { ok: true, post: toOwnPost(post) } : { ok: false, reason: 'not-found' };
}

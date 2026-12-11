// Business rules for writing posts: validate, make the slug unique for this writer, store the excerpt, publish and unpublish.
import { fieldErrors, type FieldErrors } from '../auth/validation.ts';
import { isDuplicateKey } from '../users/repository.ts';
import { makeExcerpt } from './excerpt.ts';
import type { PostDoc } from './model.ts';
import {
  countOwnPosts,
  createPost,
  findOwnPost,
  listOwnPosts,
  setOwnPostStatus,
  slugTaken,
  updateOwnPost,
  type PostFields,
  type StatusCounts,
} from './repository.ts';
import { slugify, uniqueSlug } from './slug.ts';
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

export type SaveResult = { ok: true; post: OwnPost } | { ok: false; reason: 'invalid'; fields: FieldErrors } | { ok: false; reason: 'not-found' };

const SLUG_RETRIES = 3;

/** Creates the post (no id) or updates the writer's own post. A taken slug gets -2, -3... */
export async function savePost(userId: string, id: string | null, input: unknown): Promise<SaveResult> {
  const parsed = savePostSchema.safeParse(input ?? {});
  if (!parsed.success) return { ok: false, reason: 'invalid', fields: fieldErrors(parsed.error) };
  const { title, markdown } = parsed.data;
  const base = parsed.data.slug || slugify(title) || 'untitled';

  if (id && !(await findOwnPost(userId, id))) return { ok: false, reason: 'not-found' };
  for (let attempt = 1; ; attempt++) {
    const slug = await uniqueSlug(base, (s) => slugTaken(userId, s, id ?? undefined));
    const fields: PostFields = { title, slug, markdown, excerpt: makeExcerpt(markdown) };
    try {
      const post = id ? await updateOwnPost(userId, id, fields) : await createPost(userId, fields);
      return post ? { ok: true, post: toOwnPost(post) } : { ok: false, reason: 'not-found' };
    } catch (err) {
      // Two saves raced for the same free slug: look again.
      if (!isDuplicateKey(err, 'slug') || attempt >= SLUG_RETRIES) throw err;
    }
  }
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

/** Publishes the post as last saved. It needs a title and some text; the first-published date is set once and kept. */
export async function publishPost(userId: string, id: string): Promise<SaveResult> {
  const post = await findOwnPost(userId, id);
  if (!post) return { ok: false, reason: 'not-found' };
  const fields: FieldErrors = {};
  if (!post.title.trim()) fields.title = PUBLISH_MESSAGES.title;
  if (!post.markdown.trim()) fields.markdown = PUBLISH_MESSAGES.markdown;
  if (Object.keys(fields).length > 0) return { ok: false, reason: 'invalid', fields };
  const updated = await setOwnPostStatus(userId, id, { status: 'published', firstPublishedAt: post.firstPublishedAt ?? new Date() });
  return updated ? { ok: true, post: toOwnPost(updated) } : { ok: false, reason: 'not-found' };
}

/** Turns the post back into a draft; it keeps its first-published date for the next publish. */
export async function unpublishPost(userId: string, id: string): Promise<SaveResult> {
  const updated = await setOwnPostStatus(userId, id, { status: 'draft' });
  return updated ? { ok: true, post: toOwnPost(updated) } : { ok: false, reason: 'not-found' };
}

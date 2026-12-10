// Business rules for writing posts: validate, make the slug unique for this writer, store the excerpt.
import { fieldErrors, type FieldErrors } from '../auth/validation.ts';
import { isDuplicateKey } from '../users/repository.ts';
import { makeExcerpt } from './excerpt.ts';
import type { PostDoc } from './model.ts';
import { createPost, findOwnPost, listOwnPosts, slugTaken, updateOwnPost, type PostFields } from './repository.ts';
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

export async function listOwn(userId: string): Promise<PostSummary[]> {
  return (await listOwnPosts(userId)).map(toSummary);
}

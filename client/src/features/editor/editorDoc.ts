// The editor's document state and its rules, kept apart from the screen so they can be tested on their own.
import type { OwnPost, PostInput } from '../posts/postsApi.ts';
import { followsTitle, slugify } from './slug.ts';

export interface EditorDoc extends PostInput {
  /** The id in the address this document was opened for ('new' for a post not saved yet). */
  forId: string;
  load: 'loading' | 'ready' | 'not-found' | 'error';
  /** The post as last saved; null until the first save. */
  saved: OwnPost | null;
  /** While true, the slug is remade from the title as it is typed. */
  slugAuto: boolean;
}

export function freshDoc(id: string): EditorDoc {
  return { forId: id, load: id === 'new' ? 'ready' : 'loading', saved: null, title: '', slug: '', markdown: '', slugAuto: true };
}

export function openedDoc(id: string, post: OwnPost): EditorDoc {
  const slugAuto = post.status === 'draft' && followsTitle(post.slug, post.title);
  return { forId: id, load: 'ready', saved: post, title: post.title, slug: post.slug, markdown: post.markdown, slugAuto };
}

export function isDirty(doc: EditorDoc): boolean {
  const base = doc.saved ?? { title: '', slug: '', markdown: '' };
  // A new post's made-up slug alone is not a change.
  const slugChanged = doc.saved ? doc.slug !== base.slug : !doc.slugAuto && doc.slug !== '';
  return doc.title !== base.title || doc.markdown !== base.markdown || slugChanged;
}

export function withTitle(doc: EditorDoc, title: string): EditorDoc {
  return { ...doc, title, slug: doc.slugAuto ? slugify(title) : doc.slug };
}

export function withSlug(doc: EditorDoc, slug: string): EditorDoc {
  return { ...doc, slug, slugAuto: false };
}

/** After a save: remember the post, and take its slug (maybe -2) unless the writer changed the slug meanwhile.
 * Once published, the slug no longer follows the title: changing it would break the link. */
export function afterSave(doc: EditorDoc, sent: PostInput, post: OwnPost): EditorDoc {
  const slugAuto = doc.slugAuto && post.status === 'draft';
  return { ...doc, saved: post, slug: doc.slug === sent.slug ? post.slug : doc.slug, slugAuto };
}

/** Why Publish post can't be used yet, or null when it can (the server checks the same). */
export function publishBlock(doc: Pick<PostInput, 'title' | 'markdown'>): string | null {
  if (!doc.title.trim()) return 'Add a title to publish';
  if (!doc.markdown.trim()) return 'Add some text to publish';
  return null;
}

export const inputOf = (doc: EditorDoc): PostInput => ({ title: doc.title, slug: doc.slug, markdown: doc.markdown });

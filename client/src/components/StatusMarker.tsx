// Status marker: a post's status as a circle glyph plus a word, never colour (● Published, ○ Draft, ◐ Hidden by staff).
import type { ReactNode } from 'react';
export type PostStatus = 'draft' | 'published' | 'hidden';

const WORDS: Record<PostStatus, string> = { draft: 'Draft', published: 'Published', hidden: 'Hidden by staff' };

const GLYPHS: Record<PostStatus, ReactNode> = {
  draft: <circle cx="5" cy="5" r="4" fill="none" stroke="currentColor" strokeWidth="1.2" />,
  published: <circle cx="5" cy="5" r="4.5" fill="currentColor" />,
  hidden: (
    <>
      <circle cx="5" cy="5" r="4" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <path d="M5 1a4 4 0 0 1 0 8z" fill="currentColor" />
    </>
  ),
};

/** Hidden by staff wins over published: it is what readers see. */
export function postStatus(post: { status: 'draft' | 'published'; hidden: boolean }): PostStatus {
  return post.hidden ? 'hidden' : post.status;
}

export function StatusMarker({ status }: { status: PostStatus }) {
  return (
    <span className="status">
      <svg className="status-glyph" viewBox="0 0 10 10" aria-hidden="true">{GLYPHS[status]}</svg>
      {WORDS[status]}
    </span>
  );
}

// Prose (.prose): a post rendered for reading, the same in the editor preview and on the post page.
import { useMemo, type ReactNode } from 'react';
import { renderMarkdown } from '../lib/markdown.ts';

interface Props {
  title: string;
  /** 1 on the post page; 2 in the preview, which sits under the page's own h1. Headings in the text follow it down. */
  titleLevel?: 1 | 2;
  byline: ReactNode;
  markdown: string;
}

export function Prose({ title, titleLevel = 1, byline, markdown }: Props) {
  const Title = titleLevel === 1 ? 'h1' : 'h2';
  // The HTML comes only from renderMarkdown, which cleans it with DOMPurify.
  const html = useMemo(() => renderMarkdown(markdown, titleLevel - 1), [markdown, titleLevel]);
  return (
    <article className="prose">
      <Title className="prose-title">{title || 'Untitled'}</Title>
      <p className="prose-byline">{byline}</p>
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </article>
  );
}

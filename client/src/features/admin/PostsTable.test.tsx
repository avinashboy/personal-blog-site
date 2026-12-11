import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { PostsTable } from './PostsTable.tsx';
import type { StaffPost } from './adminApi.ts';

const base: StaffPost = { id: '1', title: 'Hello world', slug: 'hello-world', username: 'sara', hidden: false, firstPublishedAt: '2026-12-08T12:00:00.000Z' };
const noop = () => {};

const render = (posts: StaffPost[], writer = '') =>
  renderToStaticMarkup(<MemoryRouter><PostsTable posts={posts} writer={writer} busyId="2" onToggle={noop} /></MemoryRouter>);

describe('PostsTable', () => {
  it('links a shown post to its page and offers Hide post, with its date and status as glyph plus word', () => {
    const html = render([base]);
    expect(html).toMatch(/href="\/@sara\/hello-world"[^>]*>Hello world</);
    expect(html).toContain('Dec 8, 2026');
    expect(html).toMatch(/<\/svg>Published/);
    expect(html).toContain('aria-label="Hide post Hello world"');
    expect(html).toContain('Published posts, newest first');
  });

  it('shows a hidden post unlinked with Unhide post, and waits on the post being changed', () => {
    const html = render([{ ...base, id: '2', hidden: true }], 'sara');
    expect(html).not.toContain('href="/@sara/hello-world"');
    expect(html).toMatch(/<\/svg>Hidden by staff/);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*aria-label="Unhide post Hello world"/);
    expect(html).toContain('Published posts by sara, newest first');
  });
});

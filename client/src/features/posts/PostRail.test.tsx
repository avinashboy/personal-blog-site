import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { PostRail } from './PostRail.tsx';
import type { MyPosts } from './useMyPosts.ts';
import type { PostSummary } from './postsApi.ts';

const noop = () => {};
const render = (posts: MyPosts, currentId?: string) =>
  renderToStaticMarkup(<MemoryRouter><PostRail posts={posts} currentId={currentId} onRetry={noop} /></MemoryRouter>);

const summary = (over: Partial<PostSummary>): PostSummary => ({
  id: 'a', title: 'A post', slug: 'a-post', status: 'draft', hidden: false,
  createdAt: '2026-12-10T12:00:00.000Z', updatedAt: '2026-12-10T12:00:00.000Z', firstPublishedAt: null, ...over,
});

const ready = (posts: PostSummary[], total = posts.length): MyPosts => ({
  status: 'ready', posts, page: 1, pageSize: 50, total, counts: { published: 0, drafts: total, hidden: 0 },
});

describe('PostRail', () => {
  it('shows a loading state', () => {
    expect(render({ status: 'loading' })).toContain('aria-label="Loading your posts"');
  });

  it('shows an error state with Try again', () => {
    const html = render({ status: 'error' });
    expect(html).toContain('role="alert"');
    expect(html).toContain('Couldn&#x27;t load your posts.');
    expect(html).toContain('Try again</button>');
  });

  it('shows an empty state', () => {
    expect(render(ready([]))).toContain('No posts yet.');
  });

  it('lists posts with glyph + word, "Untitled" for an empty title, and marks the open one', () => {
    const html = render(
      ready([summary({ id: 'b', title: '' }), summary({ id: 'c', status: 'published' }), summary({ id: 'd', status: 'published', hidden: true })]),
      'b',
    );
    expect(html).toMatch(/aria-current="page" href="\/write\/b"[^>]*><span class="post-title is-untitled">Untitled</);
    expect(html).toMatch(/<svg class="status-glyph"[^>]*>.*<\/svg>Draft/);
    expect(html).toContain('</svg>Published</span>');
    expect(html).toContain('</svg>Hidden by staff</span>');
    expect(html).toContain('<time dateTime="2026-12-10T12:00:00.000Z">');
    expect(html).not.toContain('See all');
  });

  it('links to My posts when there are more posts than the rail holds', () => {
    expect(render(ready([summary({})], 1234))).toMatch(/href="\/dashboard"[^>]*>See all 1,234 posts<\/a>/);
  });
});

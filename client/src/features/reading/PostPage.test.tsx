// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { PostScreen } from './PostPage.tsx';
import type { Loaded } from '../../lib/useLoad.ts';
import type { PublicPost } from './readingApi.ts';
import { usernameFromHandle } from '../../lib/handle.ts';

const render = (post: Loaded<PublicPost>) => renderToStaticMarkup(<MemoryRouter><PostScreen post={post} onRetry={() => {}} /></MemoryRouter>);

const ready: Loaded<PublicPost> = {
  status: 'ready',
  data: { title: 'Hello', slug: 'hello', username: 'sara', firstPublishedAt: '2026-12-03T12:00:00.000Z', markdown: '## Part\n\n<script>alert(1)</script>' },
};

describe('PostScreen', () => {
  it('shows the title as h1, the writer link, the date, the body and More from', () => {
    const html = render(ready);
    expect(html).toContain('<h1 class="prose-title">Hello</h1>');
    expect(html).toContain('<a class="link" href="/@sara" data-discover="true">sara</a>');
    expect(html).toContain('<time dateTime="2026-12-03T12:00:00.000Z">December 3, 2026</time>');
    expect(html).toContain('<h2');
    expect(html).toMatch(/More from (<!-- -->)?sara/);
    expect(html).not.toContain('<script');
  });

  it('shows a loading state', () => {
    expect(render({ status: 'loading' })).toContain('aria-label="Loading post"');
  });

  it('shows an error state with Try again', () => {
    const html = render({ status: 'error' });
    expect(html).toContain('role="alert"');
    expect(html).toContain('Try again</button>');
  });

  it('shows the same Not found page, which never says why', () => {
    const html = render({ status: 'not-found' });
    expect(html).toContain('This page doesn&#x27;t exist');
    expect(html).toContain('href="/"');
  });
});

describe('usernameFromHandle', () => {
  it('takes the username after the @ and refuses anything else', () => {
    expect(usernameFromHandle('@sara')).toBe('sara');
    expect(usernameFromHandle('sara')).toBeNull();
    expect(usernameFromHandle('@')).toBeNull();
    expect(usernameFromHandle(undefined)).toBeNull();
  });
});

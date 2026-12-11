import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { HomeScreen } from '../home/HomePage.tsx';
import { WriterScreen } from './WriterPage.tsx';
import { pageParam, type FeedPage } from './readingApi.ts';
import type { Loaded } from '../../lib/useLoad.ts';

const item = (n: number) => ({ title: `Post ${n}`, slug: `post-${n}`, excerpt: `Excerpt ${n}`, username: 'sara', firstPublishedAt: '2026-12-03T12:00:00.000Z' });
const ready = (posts: number, total = posts, page = 1): Loaded<FeedPage> => ({
  status: 'ready',
  data: { posts: Array.from({ length: posts }, (_, i) => item(i)), page, pageSize: 20, total },
});

const home = (feed: Loaded<FeedPage>, loggedIn = false) =>
  renderToStaticMarkup(<MemoryRouter><HomeScreen feed={feed} onRetry={() => {}} loggedIn={loggedIn} /></MemoryRouter>);
const writer = (feed: Loaded<FeedPage>) =>
  renderToStaticMarkup(<MemoryRouter><WriterScreen username="sara" feed={feed} onRetry={() => {}} /></MemoryRouter>);

describe('Home', () => {
  it('lists each post with its title link, writer link, date and excerpt', () => {
    const html = home(ready(1));
    expect(html).toContain('<h1 class="page-title">Latest posts</h1>');
    expect(html).toMatch(/<h2 class="feed-title"><a href="\/@sara\/post-0"[^>]*>Post 0<\/a><\/h2>/);
    expect(html).toMatch(/<a href="\/@sara"[^>]*>sara<\/a>/);
    expect(html).toContain('<time dateTime="2026-12-03T12:00:00.000Z">December 3, 2026</time>');
    expect(html).toContain('Excerpt 0');
    expect(html).not.toContain('Older posts');
  });

  it('shows Older posts when there are more than 20, and Newer posts after page 1', () => {
    expect(home(ready(20, 45))).toMatch(/href="\/\?page=2"[^>]*>Older posts<\/a>/);
    const second = home(ready(20, 45, 2));
    expect(second).toMatch(/href="\/\?page=1"[^>]*>Newer posts<\/a>/);
    expect(second).toMatch(/href="\/\?page=3"[^>]*>Older posts<\/a>/);
  });

  it('shows the empty state, with Sign up for visitors and New post when logged in', () => {
    const html = home(ready(0));
    expect(html).toContain('No posts yet. Be the first to write one.');
    expect(html).toContain('href="/signup"');
    expect(home(ready(0), true)).toContain('href="/write/new"');
  });

  it('shows a loading state', () => {
    expect(home({ status: 'loading' })).toContain('aria-label="Loading posts"');
  });

  it('shows Couldn’t load posts with Try again', () => {
    const html = home({ status: 'error' });
    expect(html).toContain('role="alert"');
    expect(html).toContain('Couldn&#x27;t load posts');
    expect(html).toContain('Try again</button>');
  });
});

describe('Writer page', () => {
  it('has the writer’s name as the page title and pages by /@username?page=', () => {
    const html = writer(ready(20, 21));
    expect(html).toContain('<h1 class="page-title">sara</h1>');
    expect(html).toMatch(/href="\/@sara\?page=2"[^>]*>Older posts<\/a>/);
  });

  it('has an empty state, a loading state, an error state and Not found', () => {
    expect(writer(ready(0))).toContain('hasn&#x27;t published anything yet');
    expect(writer({ status: 'loading' })).toContain('aria-label="Loading posts"');
    expect(writer({ status: 'error' })).toContain('Try again</button>');
    expect(writer({ status: 'not-found' })).toContain('This page doesn&#x27;t exist');
  });
});

describe('pageParam', () => {
  it('reads a page number and falls back to 1 for anything else', () => {
    expect(pageParam('3')).toBe(3);
    for (const bad of [null, '', '0', '-2', 'abc', '1.5', '999999999']) expect(pageParam(bad)).toBe(1);
  });
});

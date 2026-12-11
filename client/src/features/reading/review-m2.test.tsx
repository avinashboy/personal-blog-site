// Findings from the milestone 2 review (T12). Each test is marked it.fails until its fix task lands.
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { HomeScreen } from '../home/HomePage.tsx';
import { WriterScreen } from './WriterPage.tsx';
import type { FeedPage } from './readingApi.ts';
import type { Loaded } from '../../lib/useLoad.ts';

// Page 9 of a list of 45 posts: nothing on this page, but the list is not empty.
const pastTheEnd: Loaded<FeedPage> = { status: 'ready', data: { posts: [], page: 9, pageSize: 20, total: 45 } };

describe('review M2', () => {
  // T31: a page number past the end shows "No posts yet" on Home and the writer page, and no way back.
  it.fails('a page past the end of Home or a writer page does not claim there are no posts, and links back to page 1', () => {
    const home = renderToStaticMarkup(<MemoryRouter><HomeScreen feed={pastTheEnd} onRetry={() => {}} loggedIn={false} /></MemoryRouter>);
    const writer = renderToStaticMarkup(<MemoryRouter><WriterScreen username="sara" feed={pastTheEnd} onRetry={() => {}} /></MemoryRouter>);

    expect(home).not.toContain('No posts yet');
    expect(home).toMatch(/href="\/(\?page=1)?"/);
    expect(writer).not.toContain('No posts yet');
    expect(writer).toMatch(/href="\/@sara(\?page=1)?"/);
  });
});

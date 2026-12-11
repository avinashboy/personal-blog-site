// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { TrashList } from './TrashList.tsx';
import type { Loaded } from '../../lib/useLoad.ts';
import type { TrashPage } from '../posts/postsApi.ts';

const render = (state: Loaded<TrashPage>, page = 1) =>
  renderToStaticMarkup(
    <MemoryRouter><TrashList list={{ ...state, reload: () => {} }} page={page} busyId={null} actionError={null} onRestore={() => {}} /></MemoryRouter>,
  );

const page = (posts: TrashPage['posts'], total = posts.length): Loaded<TrashPage> => ({ status: 'ready', data: { posts, page: 1, pageSize: 50, total } });

describe('TrashList (screen states)', () => {
  it('lists each trashed post with the date deleted, the days left and Restore', () => {
    const deletedAt = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString();
    const html = render(page([{ id: '1', title: 'Hello', deletedAt }, { id: '2', title: '', deletedAt }]));
    expect(html).toContain('Hello');
    expect(html).toMatch(/Deleted (<!-- -->)?<time dateTime="[^"]+">\w{3} \d+<\/time>(<!-- -->)? · (<!-- -->)?22(<!-- -->)? (<!-- -->)?days(<!-- -->)? left/);
    expect(html).toContain('Untitled');
    expect(html.match(/>Restore</g)).toHaveLength(2);
  });

  it('says "The trash is empty" when there is nothing in it', () => {
    expect(render(page([]))).toContain('The trash is empty');
  });

  it('shows a loading state', () => {
    expect(render({ status: 'loading' })).toContain('Loading the trash');
  });

  it('shows an error state with Try again', () => {
    const html = render({ status: 'error' });
    expect(html).toContain('role="alert"');
    expect(html).toContain('Try again</button>');
  });

  it('says "Nothing on this page" past the last page, never "empty"', () => {
    const html = render(page([], 3), 2);
    expect(html).toContain('Nothing on this page');
    expect(html).not.toContain('The trash is empty');
  });
});

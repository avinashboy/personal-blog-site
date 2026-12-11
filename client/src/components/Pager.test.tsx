import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { Pager } from './Pager.tsx';

const render = (page: number, total: number) =>
  renderToStaticMarkup(<MemoryRouter><Pager page={page} pageSize={50} total={total} hrefFor={(p) => `/list?page=${p}`} /></MemoryRouter>);

describe('Pager', () => {
  it('shows the range and only the links that lead somewhere', () => {
    const first = render(1, 120);
    expect(first).toContain('Showing 1–50 of 120');
    expect(first).not.toContain('Newer');
    expect(first).toMatch(/href="\/list\?page=2"[^>]*>Older<\/a>/);

    const middle = render(2, 120);
    expect(middle).toContain('Showing 51–100 of 120');
    expect(middle).toMatch(/href="\/list\?page=1"[^>]*>Newer<\/a>/);

    const last = render(3, 120);
    expect(last).toContain('Showing 101–120 of 120');
    expect(last).not.toContain('Older');
  });
});

describe('Pager with a noun', () => {
  it('names what the links lead to', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter><Pager page={2} pageSize={20} total={60} hrefFor={(p) => `/?page=${p}`} noun="posts" /></MemoryRouter>,
    );
    expect(html).toContain('>Newer posts</a>');
    expect(html).toContain('>Older posts</a>');
  });
});

// Findings from the milestone 4 review (T20). Each failing finding is marked it.fails until its fix task lands.
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { Pager } from '../../components/Pager.tsx';

const hrefFor = (p: number) => `/admin?page=${p}`;

describe('T40: the pager on a page past the end of a staff list', () => {
  // /admin?page=99 with 4 accounts shows "Nothing on this page" above "Showing 4–4 of 4" and a "Newer" link to page 98,
  // which is past the end too. The staff tabs always show the pager, so every page past the end says this.
  it.fails('claims no rows it does not show, and Newer goes to the last page that has rows', () => {
    const html = renderToStaticMarkup(<MemoryRouter><Pager page={99} pageSize={50} total={4} hrefFor={hrefFor} /></MemoryRouter>);
    expect(html).not.toContain('Showing 4–4 of 4');
    expect(html).not.toContain('href="/admin?page=98"');
    expect(html).toContain('href="/admin?page=1"');
  });
});

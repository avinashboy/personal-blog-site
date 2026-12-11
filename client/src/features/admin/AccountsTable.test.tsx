import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { AccountsTable } from './AccountsTable.tsx';
import type { Account } from './adminApi.ts';

const base: Account = { id: '1', username: 'sara', email: 'sara@example.com', role: 'writer', suspended: false, posts: 1, createdAt: '2026-12-10T12:00:00.000Z' };
const noop = () => {};

function render(accounts: Account[]) {
  return renderToStaticMarkup(
    <MemoryRouter><AccountsTable accounts={accounts} busyId={null} onSuspend={noop} onUnsuspend={noop} /></MemoryRouter>,
  );
}

describe('AccountsTable', () => {
  it('shows each account with its writer page, post count, joined date and status as glyph plus word', () => {
    const html = render([base, { ...base, id: '2', username: 'tom', posts: 3, suspended: true }]);
    expect(html).toMatch(/href="\/@sara"[^>]*>sara</);
    expect(html).toContain('1 post<');
    expect(html).toContain('3 posts<');
    expect(html).toContain('Dec 10, 2026');
    expect(html).toMatch(/<svg class="status-glyph"[^>]*aria-hidden="true">.*<\/svg>Active/);
    expect(html).toMatch(/<\/svg>Suspended/);
    expect(html).toContain('aria-label="Suspend account sara"');
    expect(html).toContain('aria-label="Unsuspend account tom"');
  });

  it("gives admin rows no button: they say admins can't be suspended", () => {
    const html = render([{ ...base, role: 'admin' }]);
    expect(html).toContain('Admin<');
    expect(html).toContain('Admins can&#x27;t be suspended');
    expect(html).not.toContain('<button');
  });
});

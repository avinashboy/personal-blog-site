// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { AccountSettings } from './AccountSettings.tsx';
import type { Loaded } from '../../lib/useLoad.ts';
import type { Account } from './settingsApi.ts';

const render = (state: Loaded<Account>) => renderToStaticMarkup(<AccountSettings account={{ ...state, reload: () => {} }} />);

describe('AccountSettings (screen states)', () => {
  it('shows the username and email read-only, the password form and the delete section', () => {
    const html = render({ status: 'ready', data: { username: 'sara', email: 'sara@example.com', posts: { total: 0, trashed: 0 } } });
    expect(html).toContain('sara@example.com');
    expect(html).toContain("Changing your username or email isn&#x27;t possible yet.");
    expect(html).not.toMatch(/<input[^>]*value="sara/);
    expect(html).toContain('Current password');
    expect(html).toContain('Delete my account');
  });

  it('shows a loading state', () => {
    expect(render({ status: 'loading' })).toContain('aria-label="Loading your account"');
  });

  it('shows an error with Try again', () => {
    const html = render({ status: 'error' });
    expect(html).toContain('role="alert"');
    expect(html).toContain('Try again');
    expect(html).not.toContain('Current password');
  });
});

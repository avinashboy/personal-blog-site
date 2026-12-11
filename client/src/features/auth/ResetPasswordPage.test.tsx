// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { AuthProvider } from './AuthContext.tsx';
import { ResetPasswordPage } from './ResetPasswordPage.tsx';

const render = (url: string) =>
  renderToStaticMarkup(<MemoryRouter initialEntries={[url]}><AuthProvider><ResetPasswordPage /></AuthProvider></MemoryRouter>);

describe('ResetPasswordPage', () => {
  it('asks for a new password when the link has a token', () => {
    const html = render('/reset-password?token=abc');
    expect(html).toContain('New password');
    expect(html).not.toContain('This link has expired');
  });

  it('says the link has expired, with a way to ask for a new one, when the token is missing', () => {
    const html = render('/reset-password');
    expect(html).toContain('This link has expired');
    expect(html).toContain('href="/forgot-password"');
    expect(html).not.toContain('New password');
  });
});

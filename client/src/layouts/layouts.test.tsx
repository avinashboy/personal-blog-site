import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import { SiteLayout } from './SiteLayout.tsx';
import { WorkspaceLayout } from './WorkspaceLayout.tsx';

function renderSite(user?: { username: string; role?: 'writer' | 'admin' }) {
  return renderToStaticMarkup(
    <MemoryRouter>
      <Routes>
        <Route element={<SiteLayout user={user} />}>
          <Route index element={<p>page</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

const noop = () => {};

describe('SiteLayout', () => {
  it('shows the wordmark, Log in and Sign up to a visitor', () => {
    const html = renderSite();
    expect(html).toMatch(/class="wordmark" href="\/"[^>]*>Plainpost<\/a>/);
    expect(html).toMatch(/href="\/login"[^>]*>Log in</);
    expect(html).toMatch(/href="\/signup"[^>]*>Sign up</);
    expect(html).not.toContain('My posts');
    expect(html).toContain('<p>page</p>');
    expect(html).toContain('site-footer');
  });

  it('shows My posts instead when logged in', () => {
    const html = renderSite({ username: 'sara' });
    expect(html).toMatch(/href="\/dashboard"[^>]*>My posts</);
    expect(html).not.toContain('Log in');
    expect(html).not.toContain('Staff');
    expect(html).not.toContain('Settings');
    expect(html).not.toContain('Log out');
  });

  it('gives an admin Staff, Settings and Log out beside My posts (T38: staff screens use this frame)', () => {
    const html = renderSite({ username: 'boss', role: 'admin' });
    expect(html).toMatch(/href="\/admin"[^>]*>Staff</);
    expect(html).toMatch(/href="\/settings"[^>]*>Settings</);
    expect(html).toMatch(/<button[^>]*>Log out</);
    expect(html).toMatch(/href="\/dashboard"[^>]*>My posts</);
  });
});

describe('WorkspaceLayout', () => {
  it('puts the rail beside the main pane, with account, Settings and Log out', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <WorkspaceLayout title="Editor" username="sara" onLogOut={noop} rail={<ul className="post-list" />}>
          <p>body</p>
        </WorkspaceLayout>
      </MemoryRouter>,
    );
    expect(html).toContain('class="app"');
    expect(html).toContain('<nav class="rail" aria-label="Your posts">');
    expect(html).toContain('<span class="account">sara</span>');
    expect(html).toContain('Settings</a>');
    expect(html).toContain('Log out</button>');
    expect(html).toContain('<h1 class="toolbar-title">Editor</h1>');
    expect(html).toContain('<div class="main-body"><p>body</p></div>');
  });

  it('drops the rail and moves the wordmark into the toolbar when solo', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <WorkspaceLayout title="My posts" username="sara" onLogOut={noop}>
          <p>list</p>
        </WorkspaceLayout>
      </MemoryRouter>,
    );
    expect(html).toContain('class="app app-solo"');
    expect(html).not.toContain('class="rail"');
    expect(html).toMatch(/class="toolbar"><a class="wordmark"/);
    expect(html).toMatch(/class="toolbar-actions">.*Settings<\/a>.*Log out<\/button>/);
    expect(html).not.toContain('Staff');
  });

  it('gives admins a Staff link beside Settings, in the rail and in the solo toolbar', () => {
    for (const rail of [<ul key="r" className="post-list" />, undefined]) {
      const html = renderToStaticMarkup(
        <MemoryRouter>
          <WorkspaceLayout title="My posts" username="boss" staff onLogOut={noop} rail={rail}><p>x</p></WorkspaceLayout>
        </MemoryRouter>,
      );
      expect(html).toMatch(/href="\/admin"[^>]*>Staff<\/a>.*Settings<\/a>/);
    }
  });
});

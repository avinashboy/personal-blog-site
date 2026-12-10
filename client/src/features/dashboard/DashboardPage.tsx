// My posts /dashboard: the writer's own posts. Until posts exist (T09) it shows the "no posts" empty state.
import { useState } from 'react';
import { WorkspaceLayout } from '../../layouts/WorkspaceLayout.tsx';
import { Alert } from '../../components/Alert.tsx';
import { ButtonLink } from '../../components/Button.tsx';
import { useAuth } from '../auth/AuthContext.tsx';
import { logOut } from '../auth/authApi.ts';
import { ApiError, GENERIC_ERROR } from '../../lib/api.ts';

const plusIcon = (
  <svg className="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.5" fill="none" /></svg>
);

export function DashboardPage() {
  const { user } = useAuth();
  const [error, setError] = useState('');

  async function onLogOut() {
    try {
      await logOut();
      // A full page load clears everything the app held for this writer (and avoids the guard sending us to /login).
      window.location.assign('/');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : GENERIC_ERROR);
    }
  }

  return (
    <WorkspaceLayout
      title="My posts"
      username={user?.username ?? ''}
      onLogOut={onLogOut}
      toolbar={<ButtonLink variant="primary" to="/write/new">{plusIcon}New post</ButtonLink>}
    >
      {error && <Alert>{error}</Alert>}
      <div className="empty">
        <h2>No posts yet</h2>
        <p>Your drafts and published posts will be listed here, newest first.</p>
        <ButtonLink variant="primary" to="/write/new">{plusIcon}Write your first post</ButtonLink>
      </div>
    </WorkspaceLayout>
  );
}

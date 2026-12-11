// Site frame for public, account and staff screens: header with wordmark and account links, main area, footer.
import { Link, Outlet } from 'react-router';
import { Button, ButtonLink } from '../components/Button.tsx';
import { Alert } from '../components/Alert.tsx';
import { useLogOut } from '../features/auth/useLogOut.ts';

interface Props {
  /** The logged-in user, if any. Admins also get Staff, Settings and Log out: their staff screens live in this frame. */
  user?: { username: string; role?: 'writer' | 'admin' } | null;
}

export function SiteLayout({ user = null }: Props) {
  const { onLogOut, error } = useLogOut();
  return (
    <div className="site">
      <header className="site-header">
        <Link className="wordmark" to="/">Plainpost</Link>
        {user ? (
          <>
            {user.role === 'admin' && (
              <div className="toolbar-actions">
                <ButtonLink variant="plain" to="/admin">Staff</ButtonLink>
                <ButtonLink variant="plain" to="/settings">Settings</ButtonLink>
                <Button variant="plain" onClick={onLogOut}>Log out</Button>
              </div>
            )}
            <ButtonLink to="/dashboard">My posts</ButtonLink>
          </>
        ) : (
          <>
            <ButtonLink variant="plain" to="/login">Log in</ButtonLink>
            <ButtonLink to="/signup">Sign up</ButtonLink>
          </>
        )}
      </header>
      {error && <Alert>{error}</Alert>}
      <Outlet />
      <footer className="site-footer">Plainpost · Text only, written by people.</footer>
    </div>
  );
}

// Site frame for public, account and staff screens: header with wordmark and account links, main area, footer.
import { Link, Outlet } from 'react-router';
import { ButtonLink } from '../components/Button.tsx';

interface Props {
  /** The logged-in user, if any. Admins also get a Staff link. */
  user?: { username: string; role?: 'writer' | 'admin' } | null;
}

export function SiteLayout({ user = null }: Props) {
  return (
    <div className="site">
      <header className="site-header">
        <Link className="wordmark" to="/">Plainpost</Link>
        {user ? (
          <>
            {user.role === 'admin' && <ButtonLink variant="plain" to="/admin">Staff</ButtonLink>}
            <ButtonLink to="/dashboard">My posts</ButtonLink>
          </>
        ) : (
          <>
            <ButtonLink variant="plain" to="/login">Log in</ButtonLink>
            <ButtonLink to="/signup">Sign up</ButtonLink>
          </>
        )}
      </header>
      <Outlet />
      <footer className="site-footer">Plainpost · Text only, written by people.</footer>
    </div>
  );
}

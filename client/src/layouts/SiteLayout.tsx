// Site frame for public, account and staff screens: header with wordmark and account links, main area, footer.
import { Link, Outlet } from 'react-router';
import { ButtonLink } from '../components/Button.tsx';

interface Props {
  /** The logged-in user, if any. Wired to the session in the login task. */
  user?: { username: string } | null;
}

export function SiteLayout({ user = null }: Props) {
  return (
    <div className="site">
      <header className="site-header">
        <Link className="wordmark" to="/">Plainpost</Link>
        {user ? (
          <ButtonLink to="/dashboard">My posts</ButtonLink>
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

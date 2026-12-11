// Workspace frame for logged-in writer screens: rail (wordmark, new post, the screen's list, account) beside the main pane.
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Button, ButtonLink } from '../components/Button.tsx';

interface Props {
  title?: string;
  username: string;
  /** Admins get a Staff link beside Settings. */
  staff?: boolean;
  onLogOut: () => void;
  /** Rail content (tabs and post list). Without it the frame is solo: no rail; wordmark, Settings and Log out in the toolbar (My posts). */
  rail?: ReactNode;
  toolbar?: ReactNode;
  /** Phones only: the rail is shown (the "Posts" button). */
  railOpen?: boolean;
  /** Children are the whole main pane, toolbar included (the editor). */
  ownMain?: boolean;
  /** Extra classes on the frame, such as the editor's three columns (app-editor). */
  className?: string;
  children: ReactNode;
}

const plusIcon = (
  <svg className="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.5" fill="none" /></svg>
);

export function WorkspaceLayout({ title, username, staff = false, onLogOut, rail, toolbar, railOpen, ownMain, className, children }: Props) {
  const staffLink = staff && <ButtonLink variant="plain" to="/admin">Staff</ButtonLink>;
  return (
    <div className="workspace">
      <div className={[rail ? 'app' : 'app app-solo', railOpen && 'is-rail-open', className].filter(Boolean).join(' ')}>
        {rail && (
          <nav className="rail" aria-label="Your posts">
            <Link className="wordmark" to="/">Plainpost</Link>
            <ButtonLink className="btn-new" to="/write/new">{plusIcon}New post</ButtonLink>
            {rail}
            <div className="rail-foot">
              <span className="account">{username}</span>
              {staffLink}
              <ButtonLink variant="plain" to="/settings">Settings</ButtonLink>
              <Button variant="plain" onClick={onLogOut}>Log out</Button>
            </div>
          </nav>
        )}
        {ownMain ? children : <main className="main">
          <div className="toolbar">
            {!rail && <Link className="wordmark" to="/">Plainpost</Link>}
            <h1 className="toolbar-title">{title}</h1>
            {rail ? toolbar : (
              <div className="toolbar-actions">
                {staffLink}
                <ButtonLink variant="plain" to="/settings">Settings</ButtonLink>
                <Button variant="plain" onClick={onLogOut}>Log out</Button>
                {toolbar}
              </div>
            )}
          </div>
          <div className="main-body">{children}</div>
        </main>}
      </div>
    </div>
  );
}

// Settings /settings: the account (read-only), change password, delete account, in the workspace frame beside the post rail.
import { useState } from 'react';
import { WorkspaceLayout } from '../../layouts/WorkspaceLayout.tsx';
import { Alert } from '../../components/Alert.tsx';
import { Button } from '../../components/Button.tsx';
import { useLoad } from '../../lib/useLoad.ts';
import { useAuth } from '../auth/AuthContext.tsx';
import { useLogOut } from '../auth/useLogOut.ts';
import { PostRail } from '../posts/PostRail.tsx';
import { useMyPosts } from '../posts/useMyPosts.ts';
import { AccountSettings } from './AccountSettings.tsx';
import { getAccount } from './settingsApi.ts';

const postsIcon = (
  <svg className="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" strokeWidth="1.5" fill="none" /></svg>
);

export function SettingsPage() {
  const { user } = useAuth();
  const { onLogOut, error: logOutError } = useLogOut();
  const myPosts = useMyPosts();
  const account = useLoad(getAccount, 'account');
  const [railOpen, setRailOpen] = useState(false);

  return (
    <WorkspaceLayout username={user?.username ?? ''} staff={user?.role === 'admin'} onLogOut={onLogOut} railOpen={railOpen} ownMain
      rail={<PostRail posts={myPosts} onRetry={myPosts.reload} />}>
      <main className="main">
        <div className="toolbar">
          <Button className="btn-posts" aria-expanded={railOpen} onClick={() => setRailOpen((o) => !o)}>{postsIcon}Posts</Button>
          <h1 className="toolbar-title">Settings</h1>
        </div>
        <div className="main-body">
          {logOutError && <Alert>{logOutError}</Alert>}
          <AccountSettings account={account} />
        </div>
      </main>
    </WorkspaceLayout>
  );
}

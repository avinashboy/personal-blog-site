// Staff /admin: admins only. Anyone else sees Not found, the same as the API's 404, so the page's existence isn't revealed.
import { Alert } from '../../components/Alert.tsx';
import { Button } from '../../components/Button.tsx';
import { Loading } from '../../components/Loading.tsx';
import { NotFound } from '../../components/NotFound.tsx';
import { useAuth } from '../auth/AuthContext.tsx';
import { Tabs } from '../../components/Tabs.tsx';
import { AccountsTab } from './AccountsTab.tsx';
import { PostsTab } from './PostsTab.tsx';

export function AdminPage({ tab }: { tab: 'accounts' | 'posts' }) {
  const { status, user, retry } = useAuth();
  if (status === 'loading') return <main className="site-main"><Loading label="Loading" rows={3} /></main>;
  if (status === 'error') {
    return (
      <main className="site-main">
        <Alert action={<Button onClick={retry}>Try again</Button>}>Couldn&apos;t reach Plainpost. Check your connection and try again.</Alert>
      </main>
    );
  }
  if (user?.role !== 'admin') return <main className="site-main"><NotFound /></main>;
  return (
    <main className="site-main is-wide">
      <h1 className="page-title">Staff</h1>
      <p className="page-lede">Hide a post or suspend an account. Staff never see drafts or trash.</p>
      <Tabs label="Staff lists" tabs={[
        { to: '/admin', label: 'Accounts', current: tab === 'accounts' },
        { to: '/admin/posts', label: 'Posts', current: tab === 'posts' },
      ]} />
      {tab === 'accounts' ? <AccountsTab /> : <PostsTab />}
    </main>
  );
}

// My posts /dashboard: the writer's own posts, 50 a page, with the counts line, publish, unpublish and move to trash.
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { WorkspaceLayout } from '../../layouts/WorkspaceLayout.tsx';
import { Alert } from '../../components/Alert.tsx';
import { Button, ButtonLink } from '../../components/Button.tsx';
import { EmptyState } from '../../components/EmptyState.tsx';
import { Loading } from '../../components/Loading.tsx';
import { Pager } from '../../components/Pager.tsx';
import { PastTheEnd } from '../../components/PastTheEnd.tsx';
import { ApiError, GENERIC_ERROR } from '../../lib/api.ts';
import { useAuth } from '../auth/AuthContext.tsx';
import { useLogOut } from '../auth/useLogOut.ts';
import { MoveToTrashDialog } from '../posts/MoveToTrashDialog.tsx';
import { PostListTabs } from '../posts/PostListTabs.tsx';
import { publishPost, trashPost, unpublishPost, type PostSummary } from '../posts/postsApi.ts';
import { useMyPosts } from '../posts/useMyPosts.ts';
import { countsLine } from './countsLine.ts';
import { PostsTable } from './PostsTable.tsx';

const plusIcon = (
  <svg className="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.5" fill="none" /></svg>
);

const pageHref = (page: number) => (page > 1 ? `/dashboard?page=${page}` : '/dashboard');

export function DashboardPage() {
  const { user } = useAuth();
  const { onLogOut, error: logOutError } = useLogOut();
  const [params] = useSearchParams();
  const asked = Number(params.get('page'));
  const page = Number.isInteger(asked) && asked > 1 ? asked : 1;
  const list = useMyPosts(page);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toTrash, setToTrash] = useState<PostSummary | null>(null);

  async function change(post: PostSummary, action: (id: string) => Promise<unknown>) {
    setBusyId(post.id);
    setActionError(null);
    try {
      await action(post.id);
      list.reload();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : GENERIC_ERROR);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <WorkspaceLayout
      title="My posts"
      username={user?.username ?? ''} staff={user?.role === 'admin'}
      onLogOut={onLogOut}
      toolbar={<ButtonLink variant="primary" to="/write/new">{plusIcon}New post</ButtonLink>}
    >
      {logOutError && <Alert>{logOutError}</Alert>}
      <PostListTabs current="posts" />
      {list.status === 'loading' && <Loading label="Loading your posts" />}
      {list.status === 'error' && (
        <Alert action={<Button onClick={list.reload}>Try again</Button>}>Couldn&apos;t load your posts. Check your connection and try again.</Alert>
      )}
      {list.status === 'ready' && list.total === 0 && (
        <EmptyState title="No posts yet" action={<ButtonLink variant="primary" to="/write/new">{plusIcon}Write your first post</ButtonLink>}>
          Your drafts and published posts will be listed here, newest first.
        </EmptyState>
      )}
      {list.status === 'ready' && list.total > 0 && (
        <>
          <p className="dash-count num">{countsLine(list.counts)}</p>
          {actionError && <Alert>{actionError}</Alert>}
          {list.posts.length > 0 ? (
            <PostsTable posts={list.posts} busyId={busyId} onPublish={(p) => change(p, publishPost)} onUnpublish={(p) => change(p, unpublishPost)} onTrash={setToTrash} />
          ) : (
            <PastTheEnd firstPage="/dashboard" />
          )}
          {list.total > list.pageSize && <Pager page={page} pageSize={list.pageSize} total={list.total} hrefFor={pageHref} />}
        </>
      )}
      <MoveToTrashDialog
        post={toTrash}
        onCancel={() => setToTrash(null)}
        onConfirm={() => {
          if (toTrash) void change(toTrash, trashPost);
          setToTrash(null);
        }}
      />
    </WorkspaceLayout>
  );
}

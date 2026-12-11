// Trash /dashboard/trash: the writer's trashed posts with the date deleted and the days left, and Restore (back as a draft).
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { WorkspaceLayout } from '../../layouts/WorkspaceLayout.tsx';
import { Alert } from '../../components/Alert.tsx';
import { ApiError, GENERIC_ERROR } from '../../lib/api.ts';
import { useLoad } from '../../lib/useLoad.ts';
import { useAuth } from '../auth/AuthContext.tsx';
import { useLogOut } from '../auth/useLogOut.ts';
import { PostListTabs } from '../posts/PostListTabs.tsx';
import { listMyTrash, restorePost, TRASH_DAYS, type TrashedPost } from '../posts/postsApi.ts';
import { TrashList } from './TrashList.tsx';

const EXPLAIN = `Posts in the trash are deleted for good after ${TRASH_DAYS} days. Restored posts come back as drafts.`;

export function TrashPage() {
  const { user } = useAuth();
  const { onLogOut, error: logOutError } = useLogOut();
  const [params] = useSearchParams();
  const asked = Number(params.get('page'));
  const page = Number.isInteger(asked) && asked > 1 ? asked : 1;
  const list = useLoad(() => listMyTrash(page), String(page));
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function restore(post: TrashedPost) {
    setBusyId(post.id);
    setActionError(null);
    try {
      await restorePost(post.id);
      list.reload();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : GENERIC_ERROR);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <WorkspaceLayout title="My posts" username={user?.username ?? ''} staff={user?.role === 'admin'} onLogOut={onLogOut}>
      {logOutError && <Alert>{logOutError}</Alert>}
      <PostListTabs current="trash" />
      <p className="dash-count">{EXPLAIN}</p>
      <TrashList list={list} page={page} busyId={busyId} actionError={actionError} onRestore={restore} />
    </WorkspaceLayout>
  );
}

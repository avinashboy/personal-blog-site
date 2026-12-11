// The Trash list's states: loading, error, empty ("The trash is empty"), past the last page, and the table with Restore.
import { Alert } from '../../components/Alert.tsx';
import { Button } from '../../components/Button.tsx';
import { EmptyState } from '../../components/EmptyState.tsx';
import { Loading } from '../../components/Loading.tsx';
import { Pager } from '../../components/Pager.tsx';
import { PastTheEnd } from '../../components/PastTheEnd.tsx';
import { daysLeft, shortDate } from '../../lib/dates.ts';
import type { Loaded } from '../../lib/useLoad.ts';
import { useNow } from '../../lib/useNow.ts';
import { TRASH_DAYS, type TrashedPost, type TrashPage } from '../posts/postsApi.ts';

const FIRST_PAGE = '/dashboard/trash';
const pageHref = (page: number) => (page > 1 ? `${FIRST_PAGE}?page=${page}` : FIRST_PAGE);

interface Props {
  list: Loaded<TrashPage> & { reload: () => void };
  page: number;
  /** The post whose restore is under way; its button waits. */
  busyId: string | null;
  actionError: string | null;
  onRestore: (post: TrashedPost) => void;
}

export function TrashList({ list, page, busyId, actionError, onRestore }: Props) {
  return (
    <>
      {list.status === 'loading' && <Loading label="Loading the trash" />}
      {(list.status === 'error' || list.status === 'not-found') && (
        <Alert action={<Button onClick={list.reload}>Try again</Button>}>Couldn&apos;t load the trash. Check your connection and try again.</Alert>
      )}
      {list.status === 'ready' && list.data.total === 0 && (
        <EmptyState title="The trash is empty">Posts you move to the trash wait here for {TRASH_DAYS} days, so you can restore them.</EmptyState>
      )}
      {list.status === 'ready' && list.data.total > 0 && (
        <>
          {actionError && <Alert>{actionError}</Alert>}
          {list.data.posts.length > 0 ? (
            <TrashTable posts={list.data.posts} busyId={busyId} onRestore={onRestore} />
          ) : (
            <PastTheEnd firstPage={FIRST_PAGE} />
          )}
          {list.data.total > list.data.pageSize && <Pager page={page} pageSize={list.data.pageSize} total={list.data.total} hrefFor={pageHref} />}
        </>
      )}
    </>
  );
}

interface TableProps {
  posts: TrashedPost[];
  busyId: string | null;
  onRestore: (post: TrashedPost) => void;
}

function TrashTable({ posts, busyId, onRestore }: TableProps) {
  const now = useNow();
  return (
    <table className="table">
      <thead>
        <tr>
          <th scope="col">Title</th>
          <th scope="col">In the trash</th>
          <th scope="col" className="actions"><span className="sr-only">Actions</span></th>
        </tr>
      </thead>
      <tbody>
        {posts.map((p) => {
          const left = daysLeft(p.deletedAt, TRASH_DAYS, now);
          return (
            <tr key={p.id}>
              <td>{p.title ? p.title : <span className="muted">Untitled</span>}</td>
              <td className="muted">
                Deleted <time dateTime={p.deletedAt}>{shortDate(p.deletedAt)}</time> · {left} {left === 1 ? 'day' : 'days'} left
              </td>
              <td className="actions">
                <Button disabled={busyId === p.id} onClick={() => onRestore(p)}>Restore<span className="sr-only"> {p.title || 'Untitled'}</span></Button>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

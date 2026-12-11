// Staff Posts tab: published posts (hidden ones included), 50 a page, filtered by writer username (on Enter); Hide / Unhide post.
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Alert } from '../../components/Alert.tsx';
import { Button, ButtonLink } from '../../components/Button.tsx';
import { EmptyState } from '../../components/EmptyState.tsx';
import { Loading } from '../../components/Loading.tsx';
import { NotFound } from '../../components/NotFound.tsx';
import { Pager } from '../../components/Pager.tsx';
import { PastTheEnd } from '../../components/PastTheEnd.tsx';
import { ApiError, GENERIC_ERROR } from '../../lib/api.ts';
import { pageParam } from '../reading/readingApi.ts';
import { useLoad } from '../../lib/useLoad.ts';
import { hidePost, listStaffPosts, unhidePost, type StaffPost } from './adminApi.ts';
import { PostsTable } from './PostsTable.tsx';
import { SearchField } from './SearchField.tsx';

const FIRST_PAGE = '/admin/posts';
const listHref = (writer: string, page = 1) => {
  const params = new URLSearchParams({ ...(writer && { writer }), ...(page > 1 && { page: String(page) }) }).toString();
  return params ? `${FIRST_PAGE}?${params}` : FIRST_PAGE;
};

export function PostsTab() {
  const [params, setParams] = useSearchParams();
  const writer = (params.get('writer') ?? '').trim().toLowerCase();
  const page = pageParam(params.get('page'));
  const list = useLoad(() => listStaffPosts(page, writer), `${page}:${writer}`);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function toggle(post: StaffPost) {
    setBusyId(post.id);
    setActionError(null);
    try {
      await (post.hidden ? unhidePost : hidePost)(post.id);
      list.reload();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : GENERIC_ERROR);
    } finally {
      setBusyId(null);
    }
  }

  if (list.status === 'not-found') return <NotFound />;
  return (
    <>
      <SearchField key={writer} id="writer" label="Filter by writer username" hint="The whole username. Press Enter to filter."
        initial={writer} onSearch={(text) => setParams(text ? { writer: text } : {})} />
      {list.status === 'loading' && <Loading label="Loading posts" />}
      {list.status === 'error' && (
        <Alert action={<Button onClick={list.reload}>Try again</Button>}>Couldn&apos;t load the posts. Check your connection and try again.</Alert>
      )}
      {list.status === 'ready' && list.data.total === 0 && (
        writer ? (
          <EmptyState title={`No published posts by “${writer}”`} action={<ButtonLink to={FIRST_PAGE}>Clear filter</ButtonLink>}>
            The filter needs the whole username. Check the spelling.
          </EmptyState>
        ) : (
          <EmptyState title="No published posts yet">Posts show here once writers publish them.</EmptyState>
        )
      )}
      {list.status === 'ready' && list.data.total > 0 && (
        <>
          {actionError && <Alert>{actionError}</Alert>}
          {list.data.posts.length > 0 ? (
            <PostsTable posts={list.data.posts} writer={writer} busyId={busyId} onToggle={toggle} />
          ) : (
            <PastTheEnd firstPage={listHref(writer)} />
          )}
          <Pager page={page} pageSize={list.data.pageSize} total={list.data.total} hrefFor={(p) => listHref(writer, p)} />
        </>
      )}
    </>
  );
}

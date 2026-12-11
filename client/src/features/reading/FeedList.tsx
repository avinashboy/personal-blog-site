// The states every public list of posts goes through: loading, couldn't load, empty, past the last page, or the feed with its pager.
import type { ReactNode } from 'react';
import { Alert } from '../../components/Alert.tsx';
import { Button } from '../../components/Button.tsx';
import { Feed } from '../../components/Feed.tsx';
import { Loading } from '../../components/Loading.tsx';
import { Pager } from '../../components/Pager.tsx';
import { PastTheEnd } from '../../components/PastTheEnd.tsx';
import type { Loaded } from '../../lib/useLoad.ts';
import type { FeedPage } from './readingApi.ts';

interface Props {
  feed: Loaded<FeedPage>;
  onRetry: () => void;
  /** The empty state to show when the list has no posts. */
  empty: ReactNode;
  hrefFor: (page: number) => string;
}

export function FeedList({ feed, onRetry, empty, hrefFor }: Props) {
  if (feed.status === 'loading') return <Loading label="Loading posts" rows={8} />;
  if (feed.status !== 'ready') {
    return <Alert action={<Button onClick={onRetry}>Try again</Button>}>Couldn&apos;t load posts. Check your connection, then try again.</Alert>;
  }
  const { posts, page, pageSize, total } = feed.data;
  if (posts.length === 0) return total > 0 ? <PastTheEnd firstPage={hrefFor(1)} /> : <>{empty}</>;
  return (
    <>
      <Feed posts={posts} />
      {total > pageSize && <Pager page={page} pageSize={pageSize} total={total} hrefFor={hrefFor} noun="posts" />}
    </>
  );
}

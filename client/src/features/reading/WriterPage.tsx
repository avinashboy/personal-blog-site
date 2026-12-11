// Writer page /@username: one writer's published posts, 20 a page, newest first. Unknown or suspended writers are Not found.
import { useParams, useSearchParams } from 'react-router';
import { EmptyState } from '../../components/EmptyState.tsx';
import { NotFoundPage } from '../../components/NotFound.tsx';
import { usernameFromHandle, writerPath } from '../../lib/handle.ts';
import { useLoad, type Loaded } from '../../lib/useLoad.ts';
import { FeedList } from './FeedList.tsx';
import { getWriterFeed, pageParam, type FeedPage } from './readingApi.ts';

export function WriterPage() {
  const username = usernameFromHandle(useParams().handle);
  const page = pageParam(useSearchParams()[0].get('page'));
  const feed = useLoad(() => (username ? getWriterFeed(username, page) : Promise.reject(new Error('not a writer address'))), `${username}?${page}`);
  if (!username) return <NotFoundPage />;
  return <WriterScreen username={username} feed={feed} onRetry={feed.reload} />;
}

export function WriterScreen({ username, feed, onRetry }: { username: string; feed: Loaded<FeedPage>; onRetry: () => void }) {
  if (feed.status === 'not-found') return <NotFoundPage />;
  return (
    <main className="site-main">
      <h1 className="page-title">{username}</h1>
      <p className="page-lede">Posts by {username}, newest first.</p>
      <FeedList
        feed={feed}
        onRetry={onRetry}
        empty={<EmptyState title="No posts yet.">{username} hasn&apos;t published anything yet.</EmptyState>}
        hrefFor={(p) => `${writerPath(username)}?page=${p}`}
      />
    </main>
  );
}

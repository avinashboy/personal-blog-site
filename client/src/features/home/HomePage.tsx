// Home: the latest published posts from every writer, 20 a page, newest first.
import { useSearchParams } from 'react-router';
import { ButtonLink } from '../../components/Button.tsx';
import { EmptyState } from '../../components/EmptyState.tsx';
import { useLoad, type Loaded } from '../../lib/useLoad.ts';
import { useAuth } from '../auth/AuthContext.tsx';
import { FeedList } from '../reading/FeedList.tsx';
import { getHomeFeed, pageParam, type FeedPage } from '../reading/readingApi.ts';

export function HomePage() {
  const page = pageParam(useSearchParams()[0].get('page'));
  const feed = useLoad(() => getHomeFeed(page), String(page));
  const loggedIn = useAuth().user !== null;
  return <HomeScreen feed={feed} onRetry={feed.reload} loggedIn={loggedIn} />;
}

export function HomeScreen({ feed, onRetry, loggedIn }: { feed: Loaded<FeedPage>; onRetry: () => void; loggedIn: boolean }) {
  const empty = (
    <EmptyState
      title="No posts yet. Be the first to write one."
      action={loggedIn ? <ButtonLink to="/write/new">New post</ButtonLink> : <ButtonLink to="/signup">Sign up</ButtonLink>}
    >
      Published posts from every writer show up here, newest first.
    </EmptyState>
  );
  return (
    <main className="site-main">
      <h1 className="page-title">Latest posts</h1>
      <p className="page-lede">New writing from everyone on Plainpost, newest first.</p>
      <FeedList feed={feed} onRetry={onRetry} empty={empty} hrefFor={(p) => `/?page=${p}`} />
    </main>
  );
}

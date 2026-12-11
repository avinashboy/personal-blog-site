// The rail's Posts / Trash tabs and post list: the writer's newest 50 posts with status glyph + word, and a link to the rest on My posts.
import { Link } from 'react-router';
import { StatusMarker, postStatus } from '../../components/StatusMarker.tsx';
import { Button } from '../../components/Button.tsx';
import { shortDate } from '../../lib/dates.ts';
import { PostListTabs } from './PostListTabs.tsx';
import type { MyPosts } from './useMyPosts.ts';

interface Props {
  posts: MyPosts;
  currentId?: string;
  onRetry: () => void;
}

export function PostRail({ posts, currentId, onRetry }: Props) {
  return (
    <>
      <PostListTabs current="posts" />
      {posts.status === 'loading' && (
        <div className="post-list" role="status" aria-label="Loading your posts">
          <span className="skeleton" />
          <span className="skeleton" />
          <span className="skeleton" />
        </div>
      )}
      {posts.status === 'error' && (
        <div className="post-list rail-msg" role="alert">
          <p>Couldn&apos;t load your posts.</p>
          <Button onClick={onRetry}>Try again</Button>
        </div>
      )}
      {posts.status === 'ready' && posts.posts.length === 0 && (
        <div className="post-list rail-msg">
          <p>No posts yet. Your drafts and published posts will be listed here.</p>
        </div>
      )}
      {posts.status === 'ready' && posts.posts.length > 0 && (
        <ul className="post-list">
          {posts.posts.map((p) => (
            <li key={p.id}>
              <Link className="post-row" to={`/write/${p.id}`} aria-current={p.id === currentId ? 'page' : undefined}>
                <span className={p.title ? 'post-title' : 'post-title is-untitled'}>{p.title || 'Untitled'}</span>
                <span className="post-meta">
                  <StatusMarker status={postStatus(p)} />
                  <time dateTime={p.createdAt}>{shortDate(p.createdAt)}</time>
                </span>
              </Link>
            </li>
          ))}
          {posts.total > posts.posts.length && (
            <li className="rail-msg">
              <Link to="/dashboard">{`See all ${posts.total.toLocaleString('en')} posts`}</Link>
            </li>
          )}
        </ul>
      )}
    </>
  );
}

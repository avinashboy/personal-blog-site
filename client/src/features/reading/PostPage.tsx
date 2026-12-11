// Post page /@username/post-slug: one published post for anyone to read. Every other case is the same Not found page.
import { Link, useParams } from 'react-router';
import { Alert } from '../../components/Alert.tsx';
import { Button, ButtonLink } from '../../components/Button.tsx';
import { Loading } from '../../components/Loading.tsx';
import { NotFoundPage } from '../../components/NotFound.tsx';
import { Prose } from '../../components/Prose.tsx';
import { longDate } from '../../lib/dates.ts';
import { useLoad, type Loaded } from '../../lib/useLoad.ts';
import { getPublicPost, type PublicPost } from './readingApi.ts';
import { usernameFromHandle, writerPath } from '../../lib/handle.ts';

export function PostPage() {
  const { handle, slug = '' } = useParams();
  const username = usernameFromHandle(handle);
  const post = useLoad(() => (username ? getPublicPost(username, slug) : Promise.reject(new Error('not a writer address'))), `${handle}/${slug}`);
  if (!username) return <NotFoundPage />;
  return <PostScreen post={post} onRetry={post.reload} />;
}

export function PostScreen({ post, onRetry }: { post: Loaded<PublicPost>; onRetry: () => void }) {
  if (post.status === 'not-found') return <NotFoundPage />;
  return (
    <main className="site-main is-reading">
      {post.status === 'loading' && <div className="prose"><Loading label="Loading post" rows={6} /></div>}
      {post.status === 'error' && (
        <div className="prose">
          <Alert action={<Button onClick={onRetry}>Try again</Button>}>Couldn&apos;t load this post. Check your connection and try again.</Alert>
        </div>
      )}
      {post.status === 'ready' && <PostBody post={post.data} />}
    </main>
  );
}

function PostBody({ post }: { post: PublicPost }) {
  const byline = (
    <>
      <Link className="link" to={writerPath(post.username)}>{post.username}</Link>
      {' · '}
      <time dateTime={post.firstPublishedAt}>{longDate(post.firstPublishedAt)}</time>
    </>
  );
  return (
    <>
      <Prose title={post.title} titleLevel={1} byline={byline} markdown={post.markdown} />
      <div className="prose">
        <p><ButtonLink to={writerPath(post.username)}>More from {post.username}</ButtonLink></p>
      </div>
    </>
  );
}

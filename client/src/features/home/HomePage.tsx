// Home: the latest posts from every writer. Until posts exist (T11) it shows the empty state.
import { ButtonLink } from '../../components/Button.tsx';

export function HomePage() {
  return (
    <main className="site-main">
      <h1 className="page-title">Latest posts</h1>
      <p className="page-lede">New writing from everyone on Plainpost, newest first.</p>
      <div className="empty">
        <h2>No posts yet. Be the first to write one.</h2>
        <p>Published posts from every writer show up here, newest first.</p>
        <ButtonLink to="/signup">Sign up</ButtonLink>
      </div>
    </main>
  );
}

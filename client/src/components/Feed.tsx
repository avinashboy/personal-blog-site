// Feed: a public list of posts, each with title, writer, first-published date and excerpt. See .feed.
import { Link } from 'react-router';
import { longDate } from '../lib/dates.ts';
import { postPath, writerPath } from '../lib/handle.ts';

export interface FeedItem {
  title: string;
  slug: string;
  excerpt: string;
  username: string;
  firstPublishedAt: string;
}

export function Feed({ posts }: { posts: FeedItem[] }) {
  return (
    <ol className="feed">
      {posts.map((p) => (
        <li key={`${p.username}/${p.slug}`} className="feed-item">
          <h2 className="feed-title"><Link to={postPath(p.username, p.slug)}>{p.title}</Link></h2>
          <p className="feed-meta">
            <Link to={writerPath(p.username)}>{p.username}</Link>
            {' · '}
            <time dateTime={p.firstPublishedAt}>{longDate(p.firstPublishedAt)}</time>
          </p>
          {p.excerpt && <p className="feed-excerpt">{p.excerpt}</p>}
        </li>
      ))}
    </ol>
  );
}

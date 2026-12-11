// Staff posts table: title (linked while readers can see it), writer, published date, status, and Hide / Unhide post.
import { Link } from 'react-router';
import { Button } from '../../components/Button.tsx';
import { StatusMarker } from '../../components/StatusMarker.tsx';
import { dateWithYear } from '../../lib/dates.ts';
import { postPath } from '../../lib/handle.ts';
import type { StaffPost } from './adminApi.ts';

interface Props {
  posts: StaffPost[];
  writer: string;
  /** The post whose change is under way; its button waits. */
  busyId: string | null;
  onToggle: (post: StaffPost) => void;
}

export function PostsTable({ posts, writer, busyId, onToggle }: Props) {
  return (
    <table className="table">
      <caption className="sr-only">{writer ? `Published posts by ${writer}, newest first` : 'Published posts, newest first'}</caption>
      <thead>
        <tr>
          <th scope="col">Title</th>
          <th scope="col">Writer</th>
          <th scope="col">Published</th>
          <th scope="col">Status</th>
          <th scope="col" className="actions"><span className="sr-only">Action</span></th>
        </tr>
      </thead>
      <tbody>
        {posts.map((p) => (
          <tr key={p.id}>
            <td className="wrap">{p.hidden ? p.title : <Link className="link" to={postPath(p.username, p.slug)}>{p.title}</Link>}</td>
            <td>{p.username}</td>
            <td><time dateTime={p.firstPublishedAt}>{dateWithYear(p.firstPublishedAt)}</time></td>
            <td><StatusMarker status={p.hidden ? 'hidden' : 'published'} /></td>
            <td className="actions">
              <Button disabled={busyId === p.id} onClick={() => onToggle(p)} aria-label={`${p.hidden ? 'Unhide' : 'Hide'} post ${p.title}`}>
                {p.hidden ? 'Unhide post' : 'Hide post'}
              </Button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

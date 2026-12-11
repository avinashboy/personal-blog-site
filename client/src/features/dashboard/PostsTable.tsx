// My posts table: one row per post with status glyph + word, updated date, and Edit, Publish post / Unpublish and Move to trash.
import { Button, ButtonLink } from '../../components/Button.tsx';
import { StatusMarker, postStatus } from '../../components/StatusMarker.tsx';
import { shortDate } from '../../lib/dates.ts';
import type { PostSummary } from '../posts/postsApi.ts';

interface Props {
  posts: PostSummary[];
  /** The post whose publish or unpublish is under way; its buttons wait. */
  busyId: string | null;
  onPublish: (post: PostSummary) => void;
  onUnpublish: (post: PostSummary) => void;
  onTrash: (post: PostSummary) => void;
}

export function PostsTable({ posts, busyId, onPublish, onUnpublish, onTrash }: Props) {
  return (
    <table className="table">
      <thead>
        <tr>
          <th scope="col">Title</th>
          <th scope="col">Status</th>
          <th scope="col" className="num">Updated</th>
          <th scope="col" className="actions"><span className="sr-only">Actions</span></th>
        </tr>
      </thead>
      <tbody>
        {posts.map((p) => {
          const name = p.title || 'Untitled';
          const busy = busyId === p.id;
          return (
            <tr key={p.id}>
              <td>{p.title ? p.title : <span className="muted">Untitled</span>}</td>
              <td><StatusMarker status={postStatus(p)} /></td>
              <td className="num muted"><time dateTime={p.updatedAt}>{shortDate(p.updatedAt)}</time></td>
              <td className="actions">
                <ButtonLink variant="plain" to={`/write/${p.id}`}>Edit<span className="sr-only"> {name}</span></ButtonLink>{' '}
                {p.status === 'published' ? (
                  <Button variant="plain" disabled={busy} onClick={() => onUnpublish(p)}>Unpublish<span className="sr-only"> {name}</span></Button>
                ) : (
                  <Button variant="plain" disabled={busy || !p.title} title={p.title ? undefined : 'Add a title to publish'} onClick={() => onPublish(p)}>
                    Publish post<span className="sr-only"> {name}</span>
                  </Button>
                )}{' '}
                <Button variant="plain" disabled={busy} onClick={() => onTrash(p)}>Move to trash<span className="sr-only"> {name}</span></Button>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

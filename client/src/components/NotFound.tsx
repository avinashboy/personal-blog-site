// The Not found message: never says why (missing, someone else's, removed), with a way back.
import { Link } from 'react-router';

export function NotFound({ backTo = '/', backLabel = 'Go to the home page' }: { backTo?: string; backLabel?: string }) {
  return (
    <div className="empty">
      <h1 className="page-title">Not found</h1>
      <p>This page doesn&apos;t exist. The link may be wrong, or the post is no longer here.</p>
      <Link className="link" to={backTo}>{backLabel}</Link>
    </div>
  );
}

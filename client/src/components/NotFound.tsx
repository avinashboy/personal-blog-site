// The Not found message: never says why (missing, someone else's, removed), with a way back.
import { ButtonLink } from './Button.tsx';

export function NotFound({ backTo = '/', backLabel = 'Go to the home page' }: { backTo?: string; backLabel?: string }) {
  return (
    <>
      <h1 className="page-title">This page doesn&apos;t exist</h1>
      <p className="page-lede">The link may be wrong, or the post is no longer here.</p>
      <ButtonLink variant="primary" to={backTo}>{backLabel}</ButtonLink>
    </>
  );
}

/** Not found as a whole page inside the site frame: unknown addresses and every post that isn't public. */
export function NotFoundPage() {
  return (
    <main className="site-main">
      <NotFound />
    </main>
  );
}

// Pager: "Showing 1–50 of 1,284" with Newer / Older links, for lists that load a page at a time. See .pager.
import { ButtonLink } from './Button.tsx';

interface Props {
  page: number;
  pageSize: number;
  total: number;
  /** The address of a page of this list. */
  hrefFor: (page: number) => string;
  /** What the list holds, for the links: "Older posts". Plain "Newer" / "Older" without it. */
  noun?: string;
}

export function Pager({ page, pageSize, total, hrefFor, noun }: Props) {
  const label = (word: string) => (noun ? `${word} ${noun}` : word);
  const first = Math.min((page - 1) * pageSize + 1, total);
  const last = Math.min(page * pageSize, total);
  // Past the end the page shows no rows, so claim none and lead back to the last page that has some.
  const pastEnd = page > 1 && (page - 1) * pageSize >= total;
  const newer = pastEnd ? Math.max(1, Math.ceil(total / pageSize)) : page - 1;
  return (
    <nav className="pager" aria-label="Pages">
      <span className="num">
        {pastEnd ? `${total.toLocaleString('en')} in all` : `Showing ${first.toLocaleString('en')}–${last.toLocaleString('en')} of ${total.toLocaleString('en')}`}
      </span>
      <span>
        {page > 1 && <ButtonLink to={hrefFor(newer)}>{label('Newer')}</ButtonLink>}{' '}
        {last < total && <ButtonLink to={hrefFor(page + 1)}>{label('Older')}</ButtonLink>}
      </span>
    </nav>
  );
}

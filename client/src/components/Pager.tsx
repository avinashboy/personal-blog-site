// Pager: "Showing 1–50 of 1,284" with Newer / Older links, for lists that load a page at a time. See .pager.
import { ButtonLink } from './Button.tsx';

interface Props {
  page: number;
  pageSize: number;
  total: number;
  /** The address of a page of this list. */
  hrefFor: (page: number) => string;
}

export function Pager({ page, pageSize, total, hrefFor }: Props) {
  const first = Math.min((page - 1) * pageSize + 1, total);
  const last = Math.min(page * pageSize, total);
  return (
    <nav className="pager" aria-label="Pages">
      <span className="num">Showing {first.toLocaleString('en')}–{last.toLocaleString('en')} of {total.toLocaleString('en')}</span>
      <span>
        {page > 1 && <ButtonLink to={hrefFor(page - 1)}>Newer</ButtonLink>}{' '}
        {last < total && <ButtonLink to={hrefFor(page + 1)}>Older</ButtonLink>}
      </span>
    </nav>
  );
}

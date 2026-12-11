// A page number past the end of a list that has posts: say so and link back to the first page (never "no posts yet").
import { ButtonLink } from './Button.tsx';
import { EmptyState } from './EmptyState.tsx';

export function PastTheEnd({ firstPage }: { firstPage: string }) {
  return (
    <EmptyState title="Nothing on this page" action={<ButtonLink to={firstPage}>Go to the first page</ButtonLink>}>
      The list is shorter than this page number.
    </EmptyState>
  );
}

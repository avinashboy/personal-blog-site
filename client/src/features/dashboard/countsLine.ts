// The counts line under the My posts tabs, e.g. "3 published · 4 drafts · 1 hidden by staff".
import type { StatusCounts } from '../posts/postsApi.ts';

export function countsLine({ published, drafts, hidden }: StatusCounts): string {
  const parts = [`${published.toLocaleString('en')} published`, `${drafts.toLocaleString('en')} ${drafts === 1 ? 'draft' : 'drafts'}`];
  if (hidden > 0) parts.push(`${hidden.toLocaleString('en')} hidden by staff`);
  return parts.join(' · ');
}

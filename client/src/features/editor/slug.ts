// The editor's own copy of the server's slug rule (server/src/posts/slug.ts), so the link follows the title as it is typed.
const BASE_MAX = 90;

export function slugify(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, BASE_MAX)
    .replace(/^-+|-+$/g, '');
}

/** True when the slug was made from this title (maybe with -2, -3...), so it should keep following the title. */
export function followsTitle(slug: string, title: string): boolean {
  const base = slugify(title) || 'untitled';
  return slug === base || new RegExp(`^${base}-\\d+$`).test(slug);
}

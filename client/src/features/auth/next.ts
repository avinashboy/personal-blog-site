// Where to go after login: only a path on this site; anything else (other sites, //host, /\host) goes to My posts.
export const AFTER_LOGIN = '/dashboard';

export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return AFTER_LOGIN;
  return next;
}

/** The login link for a page that needs a logged-in writer, e.g. /login?next=/dashboard. */
export function loginPath(from: string): string {
  return `/login?next=${encodeURIComponent(from).replaceAll('%2F', '/')}`;
}

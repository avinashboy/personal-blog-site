// Where to go after login: only a path on this site; anything else (other sites, //host, /\host) goes to My posts.
export const AFTER_LOGIN = '/dashboard';

// Browsers drop tab/newline and treat \ as /, so either can turn "/x/host" into "//host".
// eslint-disable-next-line no-control-regex
const UNSAFE_CHARS = /[\u0000-\u001f\u007f\\]/;
const CHECK_ORIGIN = 'https://plainpost.invalid';

export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || UNSAFE_CHARS.test(next)) return AFTER_LOGIN;
  try {
    return new URL(next, CHECK_ORIGIN).origin === CHECK_ORIGIN ? next : AFTER_LOGIN;
  } catch {
    return AFTER_LOGIN; // unparseable, e.g. "//["
  }
}

/** The login link for a page that needs a logged-in writer, e.g. /login?next=/dashboard. */
export function loginPath(from: string): string {
  return `/login?next=${encodeURIComponent(from).replaceAll('%2F', '/')}`;
}

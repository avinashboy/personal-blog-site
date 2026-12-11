// Public addresses put an @ before the username: /@sara/a-post. Anything else is not a writer address.
export function usernameFromHandle(handle: string | undefined): string | null {
  return handle?.startsWith('@') && handle.length > 1 ? handle.slice(1) : null;
}

export const writerPath = (username: string) => `/@${username}`;
export const postPath = (username: string, slug: string) => `/@${username}/${slug}`;

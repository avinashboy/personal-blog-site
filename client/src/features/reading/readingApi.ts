// API calls for public reading: no login needed.
import { api } from '../../lib/api.ts';

export interface PublicPost {
  title: string;
  slug: string;
  markdown: string;
  username: string;
  firstPublishedAt: string;
}

const enc = encodeURIComponent;

export const getPublicPost = (username: string, slug: string) =>
  api<{ post: PublicPost }>(`/writers/${enc(username)}/posts/${enc(slug)}`).then((r) => r.post);

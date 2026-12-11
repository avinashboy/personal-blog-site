// API calls for public reading (a post, Home's feed, a writer's page): no login needed.
import { api } from '../../lib/api.ts';
import type { FeedItem } from '../../components/Feed.tsx';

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

export interface FeedPage {
  posts: FeedItem[];
  page: number;
  pageSize: number;
  total: number;
}

export const getHomeFeed = (page: number) => api<FeedPage>(`/feed?page=${page}`);

export const getWriterFeed = (username: string, page: number) =>
  api<FeedPage & { username: string }>(`/writers/${enc(username)}?page=${page}`);

/** The ?page= number from the address; anything that isn't a page number means page 1. */
export function pageParam(value: string | null): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 100_000 ? n : 1;
}

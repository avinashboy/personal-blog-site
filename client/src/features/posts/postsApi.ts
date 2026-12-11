// API calls for the writer's own posts.
import { api } from '../../lib/api.ts';

export interface PostSummary {
  id: string;
  title: string;
  slug: string;
  status: 'draft' | 'published';
  hidden: boolean;
  createdAt: string;
  updatedAt: string;
  firstPublishedAt: string | null;
}
export interface OwnPost extends PostSummary {
  markdown: string;
  excerpt: string;
}
export interface PostInput {
  title: string;
  slug: string;
  markdown: string;
}

export interface StatusCounts {
  published: number;
  drafts: number;
  hidden: number;
}
/** One page (50) of the writer's posts, the total, and the counts line. */
export interface OwnPage {
  posts: PostSummary[];
  page: number;
  pageSize: number;
  total: number;
  counts: StatusCounts;
}

export const listMyPosts = (page = 1) => api<OwnPage>(`/posts/mine?page=${page}`);
export const getPost = (id: string) => api<{ post: OwnPost }>(`/posts/${encodeURIComponent(id)}`).then((r) => r.post);
export const createPost = (body: PostInput) => api<{ post: OwnPost }>('/posts', { method: 'POST', body }).then((r) => r.post);
export const updatePost = (id: string, body: PostInput) =>
  api<{ post: OwnPost }>(`/posts/${encodeURIComponent(id)}`, { method: 'PUT', body }).then((r) => r.post);
export const publishPost = (id: string) =>
  api<{ post: OwnPost }>(`/posts/${encodeURIComponent(id)}/publish`, { method: 'POST' }).then((r) => r.post);
export const unpublishPost = (id: string) =>
  api<{ post: OwnPost }>(`/posts/${encodeURIComponent(id)}/unpublish`, { method: 'POST' }).then((r) => r.post);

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

export const listMyPosts = () => api<{ posts: PostSummary[] }>('/posts/mine').then((r) => r.posts);
export const getPost = (id: string) => api<{ post: OwnPost }>(`/posts/${encodeURIComponent(id)}`).then((r) => r.post);
export const createPost = (body: PostInput) => api<{ post: OwnPost }>('/posts', { method: 'POST', body }).then((r) => r.post);
export const updatePost = (id: string, body: PostInput) =>
  api<{ post: OwnPost }>(`/posts/${encodeURIComponent(id)}`, { method: 'PUT', body }).then((r) => r.post);

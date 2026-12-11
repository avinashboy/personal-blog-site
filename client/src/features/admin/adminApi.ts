// API calls for staff. The server answers 404 to anyone who is not an admin.
import { api } from '../../lib/api.ts';

export interface Account {
  id: string;
  username: string;
  email: string;
  role: 'writer' | 'admin';
  suspended: boolean;
  /** Published posts, hidden ones included. */
  posts: number;
  createdAt: string;
}

export interface AccountsPage {
  accounts: Account[];
  page: number;
  pageSize: number;
  total: number;
  q: string;
}

const enc = encodeURIComponent;

export const listAccounts = (page: number, q: string) => api<AccountsPage>(`/admin/accounts?page=${page}&q=${enc(q)}`);
export const suspendAccount = (id: string) => api<unknown>(`/admin/accounts/${enc(id)}/suspend`, { method: 'POST' });
export const unsuspendAccount = (id: string) => api<unknown>(`/admin/accounts/${enc(id)}/unsuspend`, { method: 'POST' });

export interface StaffPost {
  id: string;
  title: string;
  slug: string;
  username: string;
  hidden: boolean;
  firstPublishedAt: string;
}

export interface StaffPostsPage {
  posts: StaffPost[];
  page: number;
  pageSize: number;
  total: number;
  writer: string;
}

export const listStaffPosts = (page: number, writer: string) => api<StaffPostsPage>(`/admin/posts?page=${page}&writer=${enc(writer)}`);
export const hidePost = (id: string) => api<unknown>(`/admin/posts/${enc(id)}/hide`, { method: 'POST' });
export const unhidePost = (id: string) => api<unknown>(`/admin/posts/${enc(id)}/unhide`, { method: 'POST' });

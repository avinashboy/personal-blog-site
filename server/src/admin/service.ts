// Staff rules: make an admin, list and find accounts, suspend and unsuspend writers. Knows nothing about HTTP.
import { z } from 'zod';
import { email as emailRule } from '../auth/validation.ts';
import { endSessionsOf } from '../auth/session.ts';
import { findUserById, findUserByUsername, listAccounts, makeAdminByEmail, setWriterSuspended } from '../users/repository.ts';
import { listStaffPosts, setPostHidden } from '../posts/repository.ts';

/** Staff lists load 50 rows a page. */
export const STAFF_PAGE_SIZE = 50;

export type MakeAdminResult = { ok: true; username: string; already: boolean } | { ok: false; reason: 'invalid' | 'no-account' };

export async function makeAdmin(input: unknown): Promise<MakeAdminResult> {
  const parsed = emailRule.safeParse(input);
  if (!parsed.success) return { ok: false, reason: 'invalid' };
  const before = await makeAdminByEmail(parsed.data);
  if (!before) return { ok: false, reason: 'no-account' };
  return { ok: true, username: before.username, already: before.role === 'admin' };
}

export interface Account {
  id: string;
  username: string;
  email: string;
  role: 'writer' | 'admin';
  suspended: boolean;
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

const accountsQuery = z.object({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  // Usernames and emails are stored lowercase, so the search is too.
  q: z.string().trim().toLowerCase().max(254).default(''),
});

/** One page of accounts, newest first, filtered by username or email prefix; null for a bad page or search. */
export async function findAccounts(query: unknown): Promise<AccountsPage | null> {
  const parsed = accountsQuery.safeParse(query);
  if (!parsed.success) return null;
  const { page, q } = parsed.data;
  const { rows, total } = await listAccounts(q, (page - 1) * STAFF_PAGE_SIZE, STAFF_PAGE_SIZE);
  const accounts = rows.map((r) => ({
    id: r._id.toString(), username: r.username, email: r.email, role: r.role, suspended: r.suspended, posts: r.posts,
    createdAt: r.createdAt.toISOString(),
  }));
  return { accounts, page, pageSize: STAFF_PAGE_SIZE, total, q };
}

export type SuspendResult = 'done' | 'not-found' | 'admin';

/** Suspends (ending every session at once) or unsuspends a writer. Admin accounts, the caller's own included, are refused. */
export async function setSuspended(userId: string, suspended: boolean): Promise<SuspendResult> {
  const writerId = await setWriterSuspended(userId, suspended);
  if (writerId) {
    // The canonical id, since the route also accepts the same id written in capitals.
    if (suspended) await endSessionsOf(writerId);
    return 'done';
  }
  return (await findUserById(userId)) ? 'admin' : 'not-found';
}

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

const postsQuery = z.object({
  page: accountsQuery.shape.page,
  writer: z.string().trim().toLowerCase().max(30).default(''),
});

/** One page of published posts (hidden ones included), newest first, of one writer if `writer` is a username; null for bad input. */
export async function findPosts(query: unknown): Promise<StaffPostsPage | null> {
  const parsed = postsQuery.safeParse(query);
  if (!parsed.success) return null;
  const { page, writer } = parsed.data;
  const empty = { posts: [], page, pageSize: STAFF_PAGE_SIZE, total: 0, writer };
  const user = writer ? await findUserByUsername(writer) : null;
  if (writer && !user) return empty;
  const { rows, total } = await listStaffPosts((page - 1) * STAFF_PAGE_SIZE, STAFF_PAGE_SIZE, user?._id);
  const posts = rows.map((r) => ({
    id: r._id.toString(), title: r.title, slug: r.slug, username: r.username, hidden: r.hidden, firstPublishedAt: r.firstPublishedAt.toISOString(),
  }));
  return { ...empty, posts, total };
}

/** Hides or unhides a published post; false if there is no published, not-trashed post with that id. */
export const setHidden = setPostHidden;

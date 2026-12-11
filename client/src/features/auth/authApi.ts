// Account calls to the API. The API client keeps the CSRF token each response carries.
import { api, setCsrfToken } from '../../lib/api.ts';

export interface SessionUser {
  id: string;
  username: string;
  role: 'writer' | 'admin';
}

interface SessionResponse {
  user: SessionUser | null;
  csrfToken: string;
}

export const getSession = async () => (await api<SessionResponse>('/auth/session')).user;

export const signUp = async (input: { username: string; email: string; password: string }) =>
  (await api<SessionResponse>('/auth/signup', { method: 'POST', body: input })).user;

export const logIn = async (input: { email: string; password: string }) =>
  (await api<SessionResponse>('/auth/login', { method: 'POST', body: input })).user;

export async function logOut(): Promise<void> {
  await api<void>('/auth/logout', { method: 'POST' });
  // The session and its token are gone; the next change request fetches a fresh one.
  setCsrfToken(null);
}

export async function requestPasswordReset(email: string): Promise<void> {
  await api<unknown>('/auth/forgot-password', { method: 'POST', body: { email } });
}

export const resetPassword = async (input: { token: string; password: string }) =>
  (await api<SessionResponse>('/auth/reset-password', { method: 'POST', body: input })).user;

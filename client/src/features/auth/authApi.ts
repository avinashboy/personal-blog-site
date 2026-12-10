// Account calls to the API. The API client keeps the CSRF token each response carries.
import { api } from '../../lib/api.ts';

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

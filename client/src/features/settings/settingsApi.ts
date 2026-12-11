// Settings calls to the API: the account, changing the password, deleting the account.
import { api, setCsrfToken } from '../../lib/api.ts';

export interface Account {
  username: string;
  email: string;
  posts: { total: number; trashed: number };
}

export const getAccount = async () => (await api<{ account: Account }>('/settings')).account;

export async function changePassword(input: { currentPassword: string; newPassword: string }): Promise<void> {
  await api<unknown>('/settings/password', { method: 'POST', body: input });
}

export async function deleteAccount(password: string): Promise<void> {
  await api<void>('/settings/delete-account', { method: 'POST', body: { password } });
  setCsrfToken(null);
}

/** The delete dialog's sentence: what goes with the account. */
export function deleteSummary({ username, posts: { total, trashed } }: Account): string {
  const end = 'Nobody can bring them back, not even staff.';
  if (total === 0) return `${username} is deleted now. Nobody can bring it back, not even staff.`;
  const posts = total === 1 ? 'its 1 post' : `all ${total} posts`;
  const trash = trashed === 0 ? '' : `, including the ${trashed} in the trash,`;
  return `${username} and ${posts}${trash} are deleted now. ${end}`;
}

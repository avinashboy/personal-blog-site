// Staff accounts table: username, email, role, published posts, joined date, status, and Suspend / Unsuspend account.
import { Link } from 'react-router';
import { Button } from '../../components/Button.tsx';
import { dateWithYear } from '../../lib/dates.ts';
import { writerPath } from '../../lib/handle.ts';
import type { Account } from './adminApi.ts';
import { AccountStatus } from './AccountStatus.tsx';

interface Props {
  accounts: Account[];
  /** The account whose change is under way; its button waits. */
  busyId: string | null;
  onSuspend: (account: Account) => void;
  onUnsuspend: (account: Account) => void;
}

export function AccountsTable({ accounts, busyId, onSuspend, onUnsuspend }: Props) {
  return (
    <table className="table">
      <caption className="sr-only">Accounts, newest first</caption>
      <thead>
        <tr>
          <th scope="col">Username</th>
          <th scope="col">Email</th>
          <th scope="col">Role</th>
          <th scope="col" className="num">Posts</th>
          <th scope="col">Joined</th>
          <th scope="col">Status</th>
          <th scope="col" className="actions"><span className="sr-only">Action</span></th>
        </tr>
      </thead>
      <tbody>
        {accounts.map((a) => (
          <tr key={a.id}>
            <td><Link className="link" to={writerPath(a.username)}>{a.username}</Link></td>
            <td className="wrap">{a.email}</td>
            <td>{a.role === 'admin' ? 'Admin' : 'Writer'}</td>
            <td className="num">{a.posts} {a.posts === 1 ? 'post' : 'posts'}</td>
            <td><time dateTime={a.createdAt}>{dateWithYear(a.createdAt)}</time></td>
            <td><AccountStatus suspended={a.suspended} /></td>
            <td className="actions">
              {a.role === 'admin' ? (
                <span className="muted">Admins can&apos;t be suspended</span>
              ) : a.suspended ? (
                <Button disabled={busyId === a.id} onClick={() => onUnsuspend(a)} aria-label={`Unsuspend account ${a.username}`}>Unsuspend account</Button>
              ) : (
                <Button disabled={busyId === a.id} onClick={() => onSuspend(a)} aria-label={`Suspend account ${a.username}`}>Suspend account</Button>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// The settings sections for a loaded account, with the loading and error states while it loads.
import { Alert } from '../../components/Alert.tsx';
import { Button } from '../../components/Button.tsx';
import { Loading } from '../../components/Loading.tsx';
import type { Loaded } from '../../lib/useLoad.ts';
import { ChangePasswordForm } from './ChangePasswordForm.tsx';
import { DeleteAccountSection } from './DeleteAccountSection.tsx';
import type { Account } from './settingsApi.ts';

export function AccountSettings({ account }: { account: Loaded<Account> & { reload: () => void } }) {
  if (account.status === 'loading') return <Loading label="Loading your account" />;
  if (account.status !== 'ready') {
    return <Alert action={<Button onClick={account.reload}>Try again</Button>}>Couldn&apos;t load your account. Check your connection and try again.</Alert>;
  }
  const { username, email } = account.data;
  return (
    <>
      <section className="section" aria-labelledby="acc-h">
        <h2 id="acc-h">Account</h2>
        <p>Changing your username or email isn&apos;t possible yet.</p>
        <div className="form">
          <div className="field"><span className="label">Username</span><span>{username} <span className="muted">· {window.location.host}/@{username}</span></span></div>
          <div className="field"><span className="label">Email</span><span>{email}</span></div>
        </div>
      </section>
      <ChangePasswordForm />
      <DeleteAccountSection account={account.data} />
    </>
  );
}

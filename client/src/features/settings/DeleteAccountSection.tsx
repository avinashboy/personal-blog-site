// Delete account: the password in the section, then a final dialog saying it is permanent and how many posts go with it.
import { useRef, useState, type FormEvent } from 'react';
import { FormField } from '../../components/FormField.tsx';
import { Alert } from '../../components/Alert.tsx';
import { Button } from '../../components/Button.tsx';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { ApiError, GENERIC_ERROR } from '../../lib/api.ts';
import { deleteAccount, deleteSummary, type Account } from './settingsApi.ts';

const binIcon = (
  <svg className="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>
);

export function DeleteAccountSection({ account }: { account: Account }) {
  const password = useRef('');
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [error, setError] = useState('');

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    password.current = String(new FormData(e.currentTarget).get('deletePassword') ?? '');
    setAsking(true);
  }

  async function onConfirm() {
    setBusy(true);
    try {
      await deleteAccount(password.current);
      // A full page load clears everything the app held for this writer.
      window.location.assign('/');
    } catch (err) {
      const field = err instanceof ApiError ? err.fields.password : undefined;
      setFieldError(field);
      setError(field ? '' : err instanceof ApiError ? err.message : GENERIC_ERROR);
      setAsking(false);
      setBusy(false);
    }
  }

  return (
    <section className="section" aria-labelledby="del-h">
      <h2 id="del-h">Delete account</h2>
      <p>This removes your account and all your posts, drafts and trash included, for good. Your username becomes free for someone else. It can&apos;t be undone.</p>
      <form className="form" onSubmit={onSubmit} noValidate>
        {error && <Alert>{error}</Alert>}
        <FormField id="deletePassword" label="Your password" type="password" autoComplete="current-password" error={fieldError} />
        <div><Button variant="danger" type="submit">{binIcon}Delete my account</Button></div>
      </form>
      <ConfirmDialog open={asking} title="Delete your account for good?" confirmLabel="Delete my account" busy={busy}
        onConfirm={onConfirm} onCancel={() => setAsking(false)}>
        {deleteSummary(account)}
      </ConfirmDialog>
    </section>
  );
}

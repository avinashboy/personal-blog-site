// Change password: the current and a new password; other browsers are logged out, this one stays.
import { useState, type FormEvent } from 'react';
import { FormField } from '../../components/FormField.tsx';
import { Alert, Notice } from '../../components/Alert.tsx';
import { Button } from '../../components/Button.tsx';
import { ApiError, GENERIC_ERROR, type FieldErrors } from '../../lib/api.ts';
import { changePassword } from './settingsApi.ts';

const checkIcon = (
  <svg className="icon" viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8.5 3 3 7-7" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
);

export function ChangePasswordForm() {
  const [fields, setFields] = useState<FieldErrors>({});
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setDone(false);
    try {
      await changePassword({ currentPassword: String(data.get('currentPassword') ?? ''), newPassword: String(data.get('newPassword') ?? '') });
      form.reset();
      setFields({});
      setError('');
      setDone(true);
    } catch (err) {
      const f = err instanceof ApiError ? err.fields : {};
      setFields(f);
      setError(Object.keys(f).length ? '' : err instanceof ApiError ? err.message : GENERIC_ERROR);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="section" aria-labelledby="pw-h">
      <h2 id="pw-h">Change password</h2>
      <p>You&apos;ll stay logged in here; other browsers are logged out.</p>
      <form className="form" onSubmit={onSubmit} noValidate>
        {done && <Notice icon={checkIcon}><span className="msg-title">Password changed.</span> Other browsers are logged out; you&apos;re still logged in here.</Notice>}
        {error && <Alert>{error}</Alert>}
        <FormField id="currentPassword" label="Current password" type="password" autoComplete="current-password" error={fields.currentPassword} />
        <FormField id="newPassword" label="New password" type="password" autoComplete="new-password" hint="8 to 72 characters" error={fields.newPassword} />
        <div><Button variant="primary" type="submit" disabled={busy}>Change password</Button></div>
      </form>
    </section>
  );
}

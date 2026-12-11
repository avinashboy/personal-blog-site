// Forgot password /forgot-password: one email field; afterwards the same notice whether or not the email has an account.
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { FormField } from '../../components/FormField.tsx';
import { Alert, Notice } from '../../components/Alert.tsx';
import { Button } from '../../components/Button.tsx';
import { ApiError, GENERIC_ERROR } from '../../lib/api.ts';
import { requestPasswordReset } from './authApi.ts';

function MailIcon() {
  return (
    <svg className="icon" viewBox="0 0 16 16" aria-hidden="true">
      <rect x="1.5" y="3.5" width="13" height="9" rx="1" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="m2 4.5 6 4.5 6-4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get('email') ?? '');
    setBusy(true);
    try {
      await requestPasswordReset(email);
      setSent(true);
    } catch (err) {
      const field = err instanceof ApiError ? err.fields.email : undefined;
      setFieldError(field);
      setError(field ? '' : err instanceof ApiError ? err.message : GENERIC_ERROR);
      setBusy(false);
    }
  }

  return (
    <main className="site-main is-form">
      <h1 className="page-title">Reset your password</h1>
      {sent ? (
        <>
          <Notice icon={<MailIcon />}>If an account uses that email, we've sent a reset link. It works once and expires in 1 hour.</Notice>
          <p><Link className="link" to="/login">Back to log in</Link></p>
        </>
      ) : (
        <>
          <p className="page-lede">Enter the email you signed up with and we'll send you a link to set a new password.</p>
          <form className="form" onSubmit={onSubmit} noValidate>
            {error && <Alert>{error}</Alert>}
            <FormField id="email" label="Email" type="email" autoComplete="email" error={fieldError} />
            <Button variant="primary" block type="submit" disabled={busy}>Send reset link</Button>
            <div className="muted"><Link className="link" to="/login">Back to log in</Link></div>
          </form>
        </>
      )}
    </main>
  );
}

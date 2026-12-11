// Reset password /reset-password?token=: a new password logs this browser in; a used or expired link offers a new one.
import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { FormField } from '../../components/FormField.tsx';
import { Alert } from '../../components/Alert.tsx';
import { Button, ButtonLink } from '../../components/Button.tsx';
import { ApiError, GENERIC_ERROR } from '../../lib/api.ts';
import { resetPassword } from './authApi.ts';
import { useAuth } from './AuthContext.tsx';

const EXPIRED = 410;

export function ResetPasswordPage() {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const token = useSearchParams()[0].get('token') ?? '';
  const [expired, setExpired] = useState(!token);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get('password') ?? '');
    setBusy(true);
    try {
      setUser(await resetPassword({ token, password }));
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setExpired(err instanceof ApiError && err.status === EXPIRED);
      const field = err instanceof ApiError ? err.fields.password : undefined;
      setFieldError(field);
      setError(field ? '' : err instanceof ApiError ? err.message : GENERIC_ERROR);
      setBusy(false);
    }
  }

  return (
    <main className="site-main is-form">
      <h1 className="page-title">Set a new password</h1>
      {expired ? (
        <Alert action={<ButtonLink to="/forgot-password">Send a new link</ButtonLink>}>
          This link has expired. Reset links work once and expire after 1 hour.
        </Alert>
      ) : (
        <form className="form" onSubmit={onSubmit} noValidate>
          {error && <Alert>{error}</Alert>}
          <FormField id="password" label="New password" type="password" autoComplete="new-password"
            hint="8 to 72 characters" error={fieldError} />
          <Button variant="primary" block type="submit" disabled={busy}>Set new password</Button>
        </form>
      )}
    </main>
  );
}

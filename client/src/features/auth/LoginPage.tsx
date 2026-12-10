// Log in /login: email and password. Refusals show one Alert; success returns to ?next (same-site only) or My posts.
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { FormField } from '../../components/FormField.tsx';
import { Alert } from '../../components/Alert.tsx';
import { Button } from '../../components/Button.tsx';
import { ApiError, GENERIC_ERROR } from '../../lib/api.ts';
import { logIn } from './authApi.ts';
import { useAuth } from './AuthContext.tsx';
import { safeNext } from './next.ts';

const LOCKED = 429;

export function LoginPage() {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [error, setError] = useState<{ status: number; message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    try {
      const user = await logIn({ email: String(form.get('email') ?? ''), password: String(form.get('password') ?? '') });
      setUser(user);
      navigate(safeNext(params.get('next')), { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? { status: err.status, message: err.message } : { status: 0, message: GENERIC_ERROR });
      setBusy(false);
    }
  }

  return (
    <main className="site-main is-form">
      <h1 className="page-title">Log in</h1>
      <p className="page-lede">Welcome back. Your drafts are where you left them.</p>
      <form className="form" onSubmit={onSubmit} noValidate>
        {error && (
          <Alert>
            {error.status === LOCKED ? (
              <>Too many wrong passwords. Try again in 15 minutes, or <Link className="link" to="/forgot-password">reset your password</Link>.</>
            ) : (
              error.message
            )}
          </Alert>
        )}
        <FormField id="email" label="Email" type="email" autoComplete="email" />
        <FormField id="password" label="Password" type="password" autoComplete="current-password"
          labelAside={<Link className="link" to="/forgot-password">Forgot password?</Link>} />
        <Button variant="primary" block type="submit" disabled={busy}>Log in</Button>
        <div className="muted">New here? <Link className="link" to="/signup">Sign up</Link></div>
      </form>
    </main>
  );
}

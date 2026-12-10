// Sign up /signup: username, email, password. Field errors come from the server; success logs in and opens My posts.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { FormField } from '../../components/FormField.tsx';
import { Alert } from '../../components/Alert.tsx';
import { Button } from '../../components/Button.tsx';
import { ApiError, GENERIC_ERROR, type FieldErrors } from '../../lib/api.ts';
import { signUp } from './authApi.ts';
import { useAuth } from './AuthContext.tsx';

export function SignupPage() {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const formRef = useRef<HTMLFormElement>(null);
  const [fields, setFields] = useState<FieldErrors>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Move keyboard focus to the first field that needs fixing.
  useEffect(() => {
    formRef.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
  }, [fields]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const value = (name: string) => String(form.get(name) ?? '');
    setBusy(true);
    try {
      const user = await signUp({ username: value('username'), email: value('email'), password: value('password') });
      setUser(user);
      navigate('/dashboard');
    } catch (err) {
      const hasFields = err instanceof ApiError && Object.keys(err.fields).length > 0;
      setFields(hasFields ? err.fields : {});
      setError(hasFields ? '' : err instanceof ApiError ? err.message : GENERIC_ERROR);
      setBusy(false);
    }
  }

  return (
    <main className="site-main is-form">
      <h1 className="page-title">Sign up</h1>
      <p className="page-lede">Write in Markdown, publish to a page anyone can read.</p>
      <form className="form" ref={formRef} onSubmit={onSubmit} noValidate>
        {error && <Alert>{error}</Alert>}
        <FormField id="username" label="Username" autoComplete="username" autoCapitalize="none" spellCheck={false}
          hint="3–30 characters: lowercase letters, numbers, - and _" error={fields.username} />
        <FormField id="email" label="Email" type="email" autoComplete="email" error={fields.email} />
        <FormField id="password" label="Password" type="password" autoComplete="new-password"
          hint="8 to 72 characters" error={fields.password} />
        <Button variant="primary" block type="submit" disabled={busy}>Create account</Button>
        <div className="muted">Already have an account? <Link className="link" to="/login">Log in</Link></div>
      </form>
    </main>
  );
}

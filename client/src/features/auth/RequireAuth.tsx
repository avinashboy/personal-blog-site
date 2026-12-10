// Wraps screens for logged-in writers: visitors go to /login?next=<this page>. The API checks again on every request.
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useAuth } from './AuthContext.tsx';
import { loginPath } from './next.ts';
import { Alert } from '../../components/Alert.tsx';
import { Button } from '../../components/Button.tsx';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, user, retry } = useAuth();
  const location = useLocation();
  if (status === 'loading') {
    return (
      <div className="site-main" role="status" aria-label="Loading">
        <span className="skeleton" />
        <span className="skeleton" />
        <span className="skeleton" />
      </div>
    );
  }
  if (status === 'error') {
    return (
      <main className="site-main">
        <Alert action={<Button onClick={retry}>Try again</Button>}>
          Couldn&apos;t reach Plainpost. Check your connection and try again.
        </Alert>
      </main>
    );
  }
  if (!user) return <Navigate to={loginPath(location.pathname + location.search)} replace />;
  return children;
}

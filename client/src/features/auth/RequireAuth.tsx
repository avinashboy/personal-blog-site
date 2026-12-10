// Wraps screens for logged-in writers: visitors go to /login?next=<this page>. The API checks again on every request.
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useAuth } from './AuthContext.tsx';
import { loginPath } from './next.ts';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <p className="site-main muted" role="status">Loading…</p>;
  if (!user) return <Navigate to={loginPath(location.pathname + location.search)} replace />;
  return children;
}

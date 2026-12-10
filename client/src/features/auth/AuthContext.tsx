// Who is logged in, shared with every screen. Loaded once from the API when the app starts.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getSession, type SessionUser } from './authApi.ts';

interface Auth {
  /** 'loading' until the API has said whether someone is logged in. */
  status: 'loading' | 'ready';
  user: SessionUser | null;
  setUser: (user: SessionUser | null) => void;
}

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Auth['status']>('loading');
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    let live = true;
    getSession()
      .then((u) => live && setUser(u))
      // Treated as logged out; the next change request fetches a fresh session and shows its own error.
      .catch(() => live && setUser(null))
      .finally(() => live && setStatus('ready'));
    return () => {
      live = false;
    };
  }, []);

  const value = useMemo(() => ({ status, user, setUser }), [status, user]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside AuthProvider');
  return auth;
}

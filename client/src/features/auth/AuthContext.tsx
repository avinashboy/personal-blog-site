// Who is logged in, shared with every screen. Loaded once from the API when the app starts.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { getSession, type SessionUser } from './authApi.ts';

interface Auth {
  /** 'loading' until the API has said whether someone is logged in; 'error' when it could not be asked. */
  status: 'loading' | 'ready' | 'error';
  user: SessionUser | null;
  setUser: (user: SessionUser | null) => void;
  /** Asks the API again after a failed session check. */
  retry: () => void;
}

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Auth['status']>('loading');
  const [user, setUser] = useState<SessionUser | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    getSession()
      .then((u) => {
        if (!live) return;
        setUser(u);
        setStatus('ready');
      })
      // Not the same as logged out: protected screens show an error with Try again instead of sending to /login.
      .catch(() => live && setStatus('error'));
    return () => {
      live = false;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setStatus('loading');
    setAttempt((n) => n + 1);
  }, []);

  const value = useMemo(() => ({ status, user, setUser, retry }), [status, user, retry]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside AuthProvider');
  return auth;
}

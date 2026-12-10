// Log out from a workspace screen, with the error to show if it fails.
import { useState } from 'react';
import { logOut } from './authApi.ts';
import { ApiError, GENERIC_ERROR } from '../../lib/api.ts';

export function useLogOut() {
  const [error, setError] = useState('');
  async function onLogOut() {
    try {
      await logOut();
      // A full page load clears everything the app held for this writer (and avoids the guard sending us to /login).
      window.location.assign('/');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : GENERIC_ERROR);
    }
  }
  return { onLogOut, error };
}

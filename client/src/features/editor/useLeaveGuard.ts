// Asks before leaving the editor with unsaved changes: other pages in the app, reloads and closing the tab.
import { useEffect } from 'react';
import { useBlocker } from 'react-router';

export const LEAVE_QUESTION = 'Leave without saving? Your changes will be lost.';

/** Navigations whose state has `saved: true` (moving to /write/:id after the first save) are never blocked. */
export function useLeaveGuard(dirty: boolean) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && currentLocation.pathname !== nextLocation.pathname && !(nextLocation.state as { saved?: boolean } | null)?.saved,
  );

  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (window.confirm(LEAVE_QUESTION)) blocker.proceed();
    else blocker.reset();
  }, [blocker]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
}

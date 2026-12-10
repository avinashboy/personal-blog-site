// Loads the writer's own posts for the rail, with loading and error states and a way to load again.
import { useCallback, useEffect, useState } from 'react';
import { listMyPosts, type PostSummary } from './postsApi.ts';

export type MyPosts = { status: 'loading' } | { status: 'error' } | { status: 'ready'; posts: PostSummary[] };

export function useMyPosts(): MyPosts & { reload: () => void } {
  const [state, setState] = useState<MyPosts>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    listMyPosts()
      .then((posts) => live && setState({ status: 'ready', posts }))
      .catch(() => live && setState({ status: 'error' }));
    return () => {
      live = false;
    };
  }, [attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, reload };
}

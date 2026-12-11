// Loads one page of the writer's own posts (rail and My posts), with loading and error states and a way to load again.
import { useCallback, useEffect, useState } from 'react';
import { listMyPosts, type OwnPage } from './postsApi.ts';

export type MyPosts = { status: 'loading' } | { status: 'error' } | ({ status: 'ready' } & OwnPage);

export function useMyPosts(page = 1): MyPosts & { reload: () => void } {
  const [state, setState] = useState<MyPosts>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    listMyPosts(page)
      .then((data) => live && setState({ status: 'ready', ...data }))
      .catch(() => live && setState({ status: 'error' }));
    return () => {
      live = false;
    };
  }, [attempt, page]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...state, reload };
}

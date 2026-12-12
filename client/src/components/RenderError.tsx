// The page shown when a screen fails while drawing: a plain message and a way home. The detail goes to the console only.
import { useEffect } from 'react';
import { useRouteError } from 'react-router';
import { ButtonLink } from './Button.tsx';

export function RenderErrorPage() {
  const error = useRouteError();
  useEffect(() => {
    // eslint-disable-next-line no-console -- the task asks for the detail in the developer console, never on the page
    console.error('A screen failed while drawing', error);
  }, [error]);
  return (
    <main className="site-main">
      <h1 className="page-title">Something went wrong</h1>
      <p className="page-lede">This page could not be shown. Please try again later.</p>
      <ButtonLink variant="primary" to="/">Go to the home page</ButtonLink>
    </main>
  );
}

// Browser entry: loads fonts and styles, mounts the app.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource-variable/source-serif-4/wght.css';
import '@fontsource-variable/source-serif-4/wght-italic.css';
import './styles/app.css';
import { App } from './App.tsx';
import { AuthProvider } from './features/auth/AuthContext.tsx';
import { RenderErrorPage } from './components/RenderError.tsx';

// A data router (one catch-all route; App holds the real routes) so the editor can block leaving with unsaved changes.
// Its error element covers every screen, so a drawing error never shows React Router's page with the stack.
const router = createBrowserRouter([
  {
    path: '*',
    element: (
      <AuthProvider>
        <App />
      </AuthProvider>
    ),
    errorElement: <RenderErrorPage />,
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);

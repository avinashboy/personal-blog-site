// The app's routes. Each screen sits inside one of the two shared frames.
import { Route, Routes } from 'react-router';
import { SiteLayout } from './layouts/SiteLayout.tsx';
import { HomePage } from './features/home/HomePage.tsx';

export function App() {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route index element={<HomePage />} />
      </Route>
    </Routes>
  );
}

// The app's routes. Each screen sits inside one of the two shared frames.
import { Route, Routes } from 'react-router';
import { SiteLayout } from './layouts/SiteLayout.tsx';
import { HomePage } from './features/home/HomePage.tsx';
import { SignupPage } from './features/auth/SignupPage.tsx';
import { DashboardPage } from './features/dashboard/DashboardPage.tsx';
import { useAuth } from './features/auth/AuthContext.tsx';

export function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route element={<SiteLayout user={user} />}>
        <Route index element={<HomePage />} />
        <Route path="signup" element={<SignupPage />} />
      </Route>
      <Route path="dashboard" element={<DashboardPage />} />
    </Routes>
  );
}

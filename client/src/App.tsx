// The app's routes. Each screen sits inside one of the two shared frames.
import { Route, Routes } from 'react-router';
import { SiteLayout } from './layouts/SiteLayout.tsx';
import { HomePage } from './features/home/HomePage.tsx';
import { SignupPage } from './features/auth/SignupPage.tsx';
import { LoginPage } from './features/auth/LoginPage.tsx';
import { ForgotPasswordPage } from './features/auth/ForgotPasswordPage.tsx';
import { ResetPasswordPage } from './features/auth/ResetPasswordPage.tsx';
import { RequireAuth } from './features/auth/RequireAuth.tsx';
import { DashboardPage } from './features/dashboard/DashboardPage.tsx';
import { TrashPage } from './features/dashboard/TrashPage.tsx';
import { EditorPage } from './features/editor/EditorPage.tsx';
import { SettingsPage } from './features/settings/SettingsPage.tsx';
import { useAuth } from './features/auth/AuthContext.tsx';
import { PostPage } from './features/reading/PostPage.tsx';
import { WriterPage } from './features/reading/WriterPage.tsx';
import { NotFoundPage } from './components/NotFound.tsx';
import { AdminPage } from './features/admin/AdminPage.tsx';

export function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route element={<SiteLayout user={user} />}>
        <Route index element={<HomePage />} />
        <Route path="signup" element={<SignupPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route path="admin" element={<AdminPage tab="accounts" />} />
        <Route path="admin/posts" element={<AdminPage tab="posts" />} />
        <Route path=":handle" element={<WriterPage />} />
        <Route path=":handle/:slug" element={<PostPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route path="dashboard" element={<RequireAuth><DashboardPage /></RequireAuth>} />
      <Route path="dashboard/trash" element={<RequireAuth><TrashPage /></RequireAuth>} />
      <Route path="settings" element={<RequireAuth><SettingsPage /></RequireAuth>} />
      {/* One route for /write/new and /write/:id, so the editor stays put when the first save moves the address. */}
      <Route path="write/:id" element={<RequireAuth><EditorPage /></RequireAuth>} />
    </Routes>
  );
}

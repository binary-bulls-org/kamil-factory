import { Navigate, Route, Routes } from "react-router-dom";

import { useAuth } from "@/auth/AuthProvider";
import Layout from "@/components/Layout";
import { ErrorState, Loading } from "@/components/States";
import BrewPage from "@/pages/BrewPage";
import HomePage from "@/pages/HomePage";
import JournalPage from "@/pages/JournalPage";
import LoginPage from "@/pages/LoginPage";
import NotFoundPage from "@/pages/NotFoundPage";
import SessionFormPage from "@/pages/SessionFormPage";
import SessionPage from "@/pages/SessionPage";
import ShelfPage from "@/pages/ShelfPage";
import TeaFormPage from "@/pages/TeaFormPage";
import TeaPage from "@/pages/TeaPage";

export default function App() {
  const { status, error, refresh } = useAuth();

  if (status === "loading") {
    return (
      <div className="fullscreen">
        <Loading />
      </div>
    );
  }
  if (status === "error") {
    return (
      <div className="fullscreen">
        <ErrorState error={error} onRetry={refresh} />
      </div>
    );
  }
  if (status === "signedOut") {
    return (
      <Routes>
        <Route path="*" element={<LoginPage />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="brew" element={<BrewPage />} />
        <Route path="teas" element={<ShelfPage />} />
        <Route path="teas/new" element={<TeaFormPage />} />
        <Route path="teas/:id" element={<TeaPage />} />
        <Route path="teas/:id/edit" element={<TeaFormPage />} />
        <Route path="sessions" element={<JournalPage />} />
        <Route path="sessions/new" element={<SessionFormPage />} />
        <Route path="sessions/:id" element={<SessionPage />} />
        <Route path="sessions/:id/edit" element={<SessionFormPage />} />
        <Route path="login" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

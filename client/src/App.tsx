import { Route, Routes } from "react-router-dom";
import { RequireGuest } from "@/components/auth/RequireGuest";
import PublicLayout from "@/components/layout/PublicLayout";
import DashboardPage from "@/pages/DashboardPage";
import DocumentsPage from "@/pages/DocumentsPage";
import GenerateQuizPage from "@/pages/GenerateQuizPage";
import HomePage from "@/pages/HomePage";
import Placeholder from "@/pages/Placeholder";
import StartPage from "@/pages/StartPage";
import DesignKit from "@/pages/DesignKit";
import QuizzesPage from "@/pages/QuizzesPage";
import QuizAttemptPage from "@/pages/QuizAttemptPage";
import AnalyticsPage from "@/pages/AnalyticsPage";
import AdminLoginPage from "@/pages/AdminLoginPage";
import AdminDashboardPage from "@/pages/AdminDashboardPage";

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<HomePage />} />
        <Route path="start" element={<StartPage />} />
        {import.meta.env.DEV && <Route path="ui-kit" element={<DesignKit />} />}
      </Route>
      <Route
        path="app"
        element={
          <RequireGuest>
            <DashboardPage />
          </RequireGuest>
        }
      />
      <Route
        path="app/documents"
        element={
          <RequireGuest>
            <DocumentsPage />
          </RequireGuest>
        }
      />
      <Route
        path="app/generate"
        element={
          <RequireGuest>
            <GenerateQuizPage />
          </RequireGuest>
        }
      />
      <Route
        path="app/quizzes"
        element={
          <RequireGuest>
            <QuizzesPage />
          </RequireGuest>
        }
      />
      <Route
        path="app/quizzes/:quizId"
        element={
          <RequireGuest>
            <QuizAttemptPage />
          </RequireGuest>
        }
      />
      <Route
        path="app/analytics"
        element={
          <RequireGuest>
            <AnalyticsPage />
          </RequireGuest>
        }
      />
      <Route path="admin/login" element={<AdminLoginPage />} />
      <Route path="admin" element={<AdminDashboardPage />} />
      <Route path="*" element={<Placeholder title="Page not found" phase={1} />} />
    </Routes>
  );
}

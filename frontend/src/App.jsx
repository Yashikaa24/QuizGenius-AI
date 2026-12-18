import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { PageLoader } from './components/common/Spinner';

const LandingPage = lazy(() =>
  import('./pages/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const DocumentsPage = lazy(() =>
  import('./pages/DocumentsPage').then((m) => ({ default: m.DocumentsPage }))
);
const GenerateQuestionsPage = lazy(() =>
  import('./pages/GenerateQuestionsPage').then((m) => ({ default: m.GenerateQuestionsPage }))
);
const QuizConfigPage = lazy(() =>
  import('./pages/QuizConfigPage').then((m) => ({ default: m.QuizConfigPage }))
);
const TakeQuizPage = lazy(() =>
  import('./pages/TakeQuizPage').then((m) => ({ default: m.TakeQuizPage }))
);
const ResultsAnalyticsPage = lazy(() =>
  import('./pages/ResultsAnalyticsPage').then((m) => ({ default: m.ResultsAnalyticsPage }))
);
const HistoryPage = lazy(() =>
  import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage }))
);
const ProfileSettingsPage = lazy(() =>
  import('./pages/ProfileSettingsPage').then((m) => ({ default: m.ProfileSettingsPage }))
);

function RouteFallback() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <PageLoader message="Loading page..." />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                {/* Public Routes */}
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                {/* Protected App Routes */}
                <Route element={<ProtectedRoute />}>
                  <Route element={<AppLayout />}>
                    <Route path="/dashboard" element={<DashboardPage />} />
                    <Route path="/documents" element={<DocumentsPage />} />
                    <Route path="/generate" element={<GenerateQuestionsPage />} />
                    <Route path="/quiz/new" element={<QuizConfigPage />} />
                    <Route path="/quiz/:attemptId" element={<TakeQuizPage />} />
                    <Route path="/results/:attemptId" element={<ResultsAnalyticsPage />} />
                    <Route path="/analytics" element={<ResultsAnalyticsPage />} />
                    <Route path="/history" element={<HistoryPage />} />
                    <Route path="/profile" element={<ProfileSettingsPage />} />
                  </Route>
                </Route>

                {/* Fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </MotionConfig>
  );
}

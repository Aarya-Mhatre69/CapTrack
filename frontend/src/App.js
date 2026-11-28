import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import LoginPage from './pages/LoginPage';
import AboutPage from './pages/AboutPage';

// Each role downloads only its own dashboard (the charts load for coordinators alone).
const DASHBOARDS = {
  STUDENT: ['/student', lazy(() => import('./pages/StudentDashboard'))],
  MENTOR: ['/mentor', lazy(() => import('./pages/MentorDashboard'))],
  COORDINATOR: ['/coordinator', lazy(() => import('./pages/CoordinatorDashboard'))],
};

const Spinner = () => (
  <div className="flex h-screen items-center justify-center" role="status">
    <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-100 border-t-brand-600" />
    <span className="sr-only">Loading</span>
  </div>
);

function PrivateRoute({ role }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to="/" replace />;
  const Dashboard = DASHBOARDS[role][1];
  return <Suspense fallback={<Spinner />}><Dashboard /></Suspense>;
}

function RoleRedirect() {
  const { user } = useAuth();
  return <Navigate to={DASHBOARDS[user?.role]?.[0] || '/login'} replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/about" element={<AboutPage />} />
            {Object.entries(DASHBOARDS).map(([role, [path]]) => <Route key={role} path={`${path}/*`} element={<PrivateRoute role={role} />} />)}
            <Route path="*" element={<RoleRedirect />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}

import { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { SystemProvider } from './hooks/useSystem';
import { AppLayout } from './layouts/AppLayout';
import { AboutPage } from './pages/AboutPage';
import { AlertsPage } from './pages/AlertsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { DashboardPage } from './pages/DashboardPage';
import { FlowMonitoringPage } from './pages/FlowMonitoringPage';
import { LeakageDetectionPage } from './pages/LeakageDetectionPage';
import { LoginPage } from './pages/LoginPage';
import { MotorControlPage } from './pages/MotorControlPage';
import { SettingsPage } from './pages/SettingsPage';
import { TankMonitoringPage } from './pages/TankMonitoringPage';
import { DigitalTwinPage } from './pages/DigitalTwinPage';

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f3f6fb]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-4 border-aqua-200 border-t-aqua-600 animate-spin" />
          <p className="text-sm font-medium text-navy-800">Initializing AquaSentinel...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function PublicLoginRoute() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/" replace />;
  return <LoginPage />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SystemProvider>
          <Routes>
            <Route path="/login" element={<PublicLoginRoute />} />
            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/" element={<DashboardPage />} />
              <Route path="/tank" element={<TankMonitoringPage />} />
              <Route path="/flow" element={<FlowMonitoringPage />} />
              <Route path="/leakage" element={<LeakageDetectionPage />} />
              <Route path="/motor" element={<MotorControlPage />} />
              <Route path="/twin" element={<DigitalTwinPage />} />
              <Route path="/alerts" element={<AlertsPage />} />
              <Route path="/analytics" element={<AnalyticsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/about" element={<AboutPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </SystemProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

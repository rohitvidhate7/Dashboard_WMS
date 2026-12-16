import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LiveDataProvider } from './context/LiveDataContext';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { LoginPage } from './pages/LoginPage';
import { OverviewDashboardPage } from './pages/OverviewDashboardPage';
import { LiveMonitoringPage } from './pages/LiveMonitoringPage';
import { IndustryManagementPage } from './pages/IndustryManagementPage';
import { TankMonitoringPage } from './pages/TankMonitoringPage';
import { PipelineMonitoringPage } from './pages/PipelineMonitoringPage';
import { WaterCalculationPage } from './pages/WaterCalculationPage';
import { WaterRecordsPage } from './pages/WaterRecordsPage';
import { FillingSessionsPage } from './pages/FillingSessionsPage';
import { SensorMonitoringPage } from './pages/SensorMonitoringPage';
import { PumpControlPage } from './pages/PumpControlPage';
import { ValveControlPage } from './pages/ValveControlPage';
import { SchedulingPage } from './pages/SchedulingPage';
import { AlertsPage } from './pages/AlertsPage';
import { AnalyticsPredictionPage } from './pages/AnalyticsPredictionPage';
import { ReportsExportsPage } from './pages/ReportsExportsPage';
import { DeviceHealthPage } from './pages/DeviceHealthPage';
import { MaintenancePage } from './pages/MaintenancePage';
import { CommandHistoryPage } from './pages/CommandHistoryPage';
import { UserManagementPage } from './pages/UserManagementPage';
import { ActivityLogsPage } from './pages/ActivityLogsPage';
import { SettingsPage } from './pages/SettingsPage';

function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-[#0B1220] flex items-center justify-center text-xs text-slate-400">
        Verifying session...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <LiveDataProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<OverviewDashboardPage />} />
              <Route path="live" element={<LiveMonitoringPage />} />
              <Route path="industries" element={<IndustryManagementPage />} />
              <Route path="tanks" element={<TankMonitoringPage />} />
              <Route path="pipelines" element={<PipelineMonitoringPage />} />
              <Route path="water-calculation" element={<WaterCalculationPage />} />
              <Route path="water-records" element={<WaterRecordsPage />} />
              <Route path="sessions" element={<FillingSessionsPage />} />
              <Route path="sensors" element={<SensorMonitoringPage />} />
              <Route path="pump-control" element={<PumpControlPage />} />
              <Route path="valve-control" element={<ValveControlPage />} />
              <Route path="scheduling" element={<SchedulingPage />} />
              <Route path="alerts" element={<AlertsPage />} />
              <Route path="analytics" element={<AnalyticsPredictionPage />} />
              <Route path="reports" element={<ReportsExportsPage />} />
              <Route path="device-health" element={<DeviceHealthPage />} />
              <Route path="maintenance" element={<MaintenancePage />} />
              <Route path="commands" element={<CommandHistoryPage />} />
              <Route
                path="users"
                element={
                  <ProtectedRoute roles={['admin']}>
                    <UserManagementPage />
                  </ProtectedRoute>
                }
              />
              <Route path="activity-logs" element={<ActivityLogsPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </LiveDataProvider>
    </AuthProvider>
  );
}

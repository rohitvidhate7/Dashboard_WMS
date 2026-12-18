import React, { useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { AlertTriangle, UserCheck, WifiOff } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { useAuth } from '../../context/AuthContext';
import { useLiveData } from '../../context/LiveDataContext';

export function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user } = useAuth();
  const { latestData, socketStatus, fetchError, pendingLoginRequests } = useLiveData();

  const hardwareOnline = latestData?.connectivity?.online === true;

  return (
    <div className="min-h-screen flex bg-transparent text-[#E2E8F0] relative overflow-x-hidden">
      {/* Subtle hydro-grid & drifting caustic aurora overlay over the custom background photo */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute inset-0 bg-hydro-grid opacity-80" />
        <div className="bg-aurora-pulse absolute -top-28 left-56 w-[30rem] h-[30rem] rounded-full bg-[#06B6D4]/12 blur-[130px]" />
        <div className="bg-aurora-pulse absolute -bottom-20 right-10 w-[32rem] h-[32rem] rounded-full bg-[#2563EB]/14 blur-[150px]" />
      </div>

      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        <Topbar onMenuClick={() => setSidebarOpen(true)} />

        {/* Truthful Hardware & Real-Time Connection Banners */}
        {!hardwareOnline && latestData && (
          <div className="bg-[#EF4444]/12 backdrop-blur-md border-b border-[#EF4444]/35 px-4 py-2 flex items-center gap-2 text-xs text-[#FCA5A5]">
            <WifiOff className="w-4 h-4 text-[#EF4444] shrink-0" />
            <span className="font-semibold">DEVICE OFFLINE – REAL HARDWARE DATA UNAVAILABLE.</span>
            <span className="hidden sm:inline text-slate-300">
              No recent valid heartbeat from STM32/ESP8266. Live commands are disabled.
            </span>
          </div>
        )}

        {socketStatus === 'DISCONNECTED' && (
          <div className="bg-[#F59E0B]/12 backdrop-blur-md border-b border-[#F59E0B]/35 px-4 py-1.5 flex items-center gap-2 text-xs text-[#FCD34D]">
            <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0" />
            <span>Socket.IO disconnected – real-time push updates are currently unavailable.</span>
          </div>
        )}

        {user?.role === 'admin' && pendingLoginRequests.length > 0 && (
          <div className="bg-[#F59E0B]/12 backdrop-blur-md border-b border-[#F59E0B]/35 px-3 sm:px-4 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#FCD34D]">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#F59E0B] shrink-0" />
              <span>
                <strong>{pendingLoginRequests[0].name}</strong> ({pendingLoginRequests[0].email}) is waiting for login/access approval
                {pendingLoginRequests.length > 1 ? ` (+${pendingLoginRequests.length - 1} more)` : ''}.
              </span>
            </div>
            <Link
              to="/users"
              className="px-3 py-1 rounded-lg bg-[#F59E0B] text-[#0B1220] font-bold hover:bg-amber-400 shrink-0 shadow-sm"
            >
              Review &amp; Approve/Reject
            </Link>
          </div>
        )}

        {fetchError && (
          <div className="bg-[#EF4444]/15 backdrop-blur-md border-b border-[#EF4444]/40 px-4 py-1.5 text-xs text-[#FCA5A5]">
            Backend error: {fetchError}
          </div>
        )}

        <main className="flex-1 p-3 sm:p-4 lg:p-6 2xl:p-8 overflow-y-auto overflow-x-hidden">
          <div className="max-w-[2400px] mx-auto w-full">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

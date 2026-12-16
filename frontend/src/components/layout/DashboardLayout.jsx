import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { AlertTriangle, WifiOff } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { useLiveData } from '../../context/LiveDataContext';

export function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { latestData, socketStatus, fetchError } = useLiveData();

  const hardwareOnline = latestData?.connectivity?.online === true;

  return (
    <div className="min-h-screen flex bg-[#0B1220] text-[#E2E8F0]">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0">
        <Topbar onMenuClick={() => setSidebarOpen(true)} />

        {/* Truthful Hardware & Real-Time Connection Banners */}
        {!hardwareOnline && latestData && (
          <div className="bg-[#EF4444]/15 border-b border-[#EF4444]/40 px-4 py-2 flex items-center gap-2 text-xs text-[#FCA5A5]">
            <WifiOff className="w-4 h-4 text-[#EF4444] shrink-0" />
            <span className="font-semibold">DEVICE OFFLINE – REAL HARDWARE DATA UNAVAILABLE.</span>
            <span className="hidden sm:inline text-slate-300">
              No recent valid heartbeat from STM32/ESP8266. Live commands are disabled.
            </span>
          </div>
        )}

        {socketStatus === 'DISCONNECTED' && (
          <div className="bg-[#F59E0B]/15 border-b border-[#F59E0B]/40 px-4 py-1.5 flex items-center gap-2 text-xs text-[#FCD34D]">
            <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0" />
            <span>Socket.IO disconnected – real-time push updates are currently unavailable.</span>
          </div>
        )}

        {fetchError && (
          <div className="bg-[#EF4444]/15 border-b border-[#EF4444]/40 px-4 py-1.5 text-xs text-[#FCA5A5]">
            Backend error: {fetchError}
          </div>
        )}

        <main className="flex-1 p-4 lg:p-6 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

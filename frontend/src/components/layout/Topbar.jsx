import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Clock, Cpu, LogOut, Menu, RefreshCw, UserCheck, Wifi, WifiOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLiveData } from '../../context/LiveDataContext';
import { IST_TIMEZONE } from '../../utils/formatters';

function formatHeaderIst(date) {
  return `${new Intl.DateTimeFormat('en-GB', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).format(date)} (IST)`;
}

export function Topbar({ onMenuClick }) {
  const { user, logout } = useAuth();
  const { socketStatus, latestData, recentAlerts, pendingLoginRequests, refreshAll } = useLiveData();
  const [istClock, setIstClock] = useState(() => formatHeaderIst(new Date()));

  useEffect(() => {
    const t = setInterval(() => setIstClock(formatHeaderIst(new Date())), 1000);
    return () => clearInterval(t);
  }, []);

  const hardwareOnline = latestData?.connectivity?.online === true;
  const activeAlertCount = latestData?.activeAlertsCount ?? recentAlerts.length;

  return (
    <header className="sticky top-0 z-20 min-h-16 py-2 bg-[#0B1220]/75 backdrop-blur-xl border-b border-white/10 px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-3 shrink-0">
      <div className="flex items-center gap-1.5 sm:gap-2.5 flex-wrap">
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded-xl glass-pill text-slate-300 hover:text-white"
          aria-label="Open navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Live Hardware Mode Pill */}
        <span className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-semibold border border-[#22C55E]/35 bg-[#22C55E]/10 backdrop-blur-md text-[#4ADE80] shadow-[0_0_16px_rgba(34,197,94,0.12)]">
          <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-pulse" />
          <span className="hidden sm:inline">LIVE HARDWARE MODE</span>
          <span className="sm:hidden">LIVE</span>
        </span>

        {/* Actual Hardware Connectivity Pill */}
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border backdrop-blur-md ${
            hardwareOnline
              ? 'border-[#06B6D4]/40 bg-[#06B6D4]/10 text-[#38BDF8]'
              : 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5]'
          }`}
        >
          {hardwareOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
          {hardwareOnline ? 'Connected' : 'Device Offline'}
        </span>

        {/* Controller Pill */}
        <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium glass-pill text-slate-200">
          <Cpu className="w-3.5 h-3.5 text-[#06B6D4]" />
          STM32 • ESP8266
        </span>

        {/* Socket indicator */}
        {socketStatus !== 'CONNECTED' && (
          <span className="hidden xl:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#FCD34D]">
            Socket: {socketStatus}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2.5">
        <span className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-pill text-xs font-mono text-slate-300">
          <Clock className="w-3.5 h-3.5 text-[#06B6D4]" />
          {istClock}
        </span>

        <button
          onClick={refreshAll}
          title="Refresh telemetry"
          className="p-2 rounded-xl glass-pill text-slate-300 hover:text-white hover:border-[#06B6D4]/50 transition-all"
        >
          <RefreshCw className="w-4 h-4" />
        </button>

        {user?.role === 'admin' && pendingLoginRequests.length > 0 && (
          <Link
            to="/users"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F59E0B]/15 backdrop-blur-md border border-[#F59E0B]/45 text-[#FCD34D] text-xs font-semibold hover:bg-[#F59E0B]/25 animate-pulse"
            title="Pending Login Approvals"
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>{pendingLoginRequests.length} Approval(s)</span>
          </Link>
        )}

        <Link
          to="/alerts"
          className="relative p-2 rounded-xl glass-pill text-slate-300 hover:text-white hover:border-[#06B6D4]/50 transition-all"
          title="Active Alerts"
        >
          <Bell className="w-4 h-4" />
          {activeAlertCount > 0 && (
            <span className="absolute -top-1 -right-1 px-1.5 rounded-full bg-[#EF4444] text-white text-[10px] font-bold shadow">
              {activeAlertCount}
            </span>
          )}
        </Link>

        <div className="flex items-center gap-2 pl-2.5 border-l border-white/10">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#2563EB] to-[#06B6D4] flex items-center justify-center text-xs font-bold text-white ring-1 ring-white/25 shadow">
            {(user?.name || 'U').charAt(0).toUpperCase()}
          </div>
          <div className="hidden sm:block text-left">
            <p className="text-xs font-semibold text-[#E2E8F0] leading-tight">{user?.name}</p>
            <p className="text-[10px] uppercase text-[#38BDF8]">{user?.role}</p>
          </div>
          <button
            onClick={logout}
            title="Sign out"
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#EF4444] hover:bg-white/5 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}

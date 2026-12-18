import React from 'react';
import { NavLink } from 'react-router-dom';
import { X } from 'lucide-react';
import { NAV_GROUPS } from './navigation';
import { useAuth } from '../../context/AuthContext';

export function Sidebar({ open, onClose }) {
  const { user } = useAuth();
  const allItems = NAV_GROUPS.flatMap((g) =>
    g.items.filter((item) => !item.roles || item.roles.includes(user?.role))
  );

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 bg-black/65 backdrop-blur-xs z-30 lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-64 lg:w-60 2xl:w-64 3xl:w-72 bg-[#0E1929]/85 backdrop-blur-xl border-r border-white/10 flex flex-col transition-transform duration-200 ${
          open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-white p-0.5 flex items-center justify-center overflow-hidden shadow-[0_0_16px_rgba(6,182,212,0.4)] ring-1 ring-[#06B6D4]/50 shrink-0">
              <img src="/logo.jpg" alt="AquaMonitor Logo" className="w-full h-full object-contain rounded-full" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-wide text-[#E2E8F0]">AquaMonitor</h1>
              <p className="text-[10px] text-[#38BDF8] tracking-tight">Smart Industrial Water</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-lg"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5">
          {allItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                onClick={onClose}
                className={({ isActive }) =>
                  `group relative flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-[#2563EB]/90 to-[#06B6D4]/75 text-white shadow-[0_6px_18px_rgba(37,99,235,0.35)] ring-1 ring-white/20'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0 transition-transform group-hover:scale-105" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="relative overflow-hidden p-4 border-t border-white/10 bg-gradient-to-t from-[#061A33]/90 to-transparent">
          <svg
            viewBox="0 0 240 48"
            className="absolute bottom-0 left-0 w-full h-12 opacity-30 pointer-events-none"
            preserveAspectRatio="none"
          >
            <path
              d="M0 24 Q 40 8, 80 24 T 160 24 T 240 24 V 48 H 0 Z"
              fill="#06B6D4"
            />
          </svg>
          <p className="relative text-xs font-semibold text-[#38BDF8] italic">Save Water...</p>
          <p className="relative text-[11px] text-slate-300 italic">Secure Tomorrow</p>
        </div>
      </aside>
    </>
  );
}

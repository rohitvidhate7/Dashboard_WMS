import React from 'react';
import { NavLink } from 'react-router-dom';
import { Droplets, X } from 'lucide-react';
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
          className="fixed inset-0 bg-black/60 z-30 lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-60 bg-gradient-to-b from-[#0E1929] via-[#111D2A] to-[#0B1422] border-r border-[#1E334D] flex flex-col transition-transform duration-200 ${
          open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#1E334D]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#06B6D4] to-[#2563EB] flex items-center justify-center text-white shadow-[0_0_16px_rgba(6,182,212,0.4)]">
              <Droplets className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-wide text-[#E2E8F0]">AquaMonitor</h1>
              <p className="text-[10px] text-[#06B6D4] tracking-tight">Smart Industrial Water Management</p>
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
                  `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white shadow-[0_0_14px_rgba(37,99,235,0.45)]'
                      : 'text-slate-300 hover:bg-[#172536]/80 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="relative overflow-hidden p-4 border-t border-[#1E334D] bg-gradient-to-t from-[#07182E] to-[#0D1A2B]">
          <div className="absolute -bottom-3 -right-3 w-24 h-24 rounded-full bg-[#06B6D4]/10 blur-xl pointer-events-none" />
          <p className="text-xs font-semibold text-[#38BDF8] italic">Save Water...</p>
          <p className="text-[11px] text-slate-300 italic">Secure Tomorrow</p>
        </div>
      </aside>
    </>
  );
}

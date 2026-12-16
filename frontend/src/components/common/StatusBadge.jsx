import React from 'react';

const STATE_STYLES = {
  ONLINE: 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/40',
  CONNECTED: 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/40',
  EXECUTED: 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/40',
  RESOLVED: 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/40',
  COMPLETED: 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/40',
  OFFLINE: 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/40',
  DISCONNECTED: 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/40',
  SENSOR_ERROR: 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/40',
  CRITICAL: 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/40',
  REJECTED: 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/40',
  ABORTED: 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/40',
  FAILED: 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/40',
  STALE: 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40',
  HIGH: 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40',
  WARNING: 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40',
  PENDING: 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40',
  QUEUED: 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40',
  EXPIRED: 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40',
  CONNECTING: 'bg-[#06B6D4]/15 text-[#06B6D4] border-[#06B6D4]/40',
  SENT: 'bg-[#06B6D4]/15 text-[#06B6D4] border-[#06B6D4]/40',
  ACKNOWLEDGED: 'bg-[#06B6D4]/15 text-[#06B6D4] border-[#06B6D4]/40',
  ACTIVE: 'bg-[#2563EB]/15 text-[#60A5FA] border-[#2563EB]/40',
  MEDIUM: 'bg-[#06B6D4]/15 text-[#06B6D4] border-[#06B6D4]/40',
  NO_DATA: 'bg-slate-700/40 text-slate-300 border-slate-600/50',
  UNKNOWN: 'bg-slate-700/40 text-slate-300 border-slate-600/50',
  LOW: 'bg-slate-700/40 text-slate-300 border-slate-600/50'
};

export function StatusBadge({ state = 'UNKNOWN', label, pulse = false }) {
  const normalized = String(state || 'UNKNOWN').toUpperCase();
  const cls = STATE_STYLES[normalized] || STATE_STYLES.UNKNOWN;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border tracking-wide ${cls}`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full bg-current ${pulse ? 'animate-pulse' : ''}`}
      />
      {label || normalized.replace(/_/g, ' ')}
    </span>
  );
}

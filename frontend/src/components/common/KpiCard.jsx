import React from 'react';
import { StatusBadge } from './StatusBadge';
import { formatIstDateTime } from '../../utils/formatters';

export function KpiCard({
  title,
  value,
  unit = '',
  sensorId,
  status = 'NO_DATA',
  lastUpdated,
  subtitle,
  icon: Icon
}) {
  const hasValue = value !== null && value !== undefined && value !== '';

  return (
    <div className="glass-card rounded-2xl p-4 flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">{title}</p>
          {sensorId && <p className="text-[11px] text-[#38BDF8] font-mono mt-0.5">{sensorId}</p>}
        </div>
        {Icon && (
          <div className="p-2 rounded-xl glass-panel text-[#38BDF8]">
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>

      <div className="my-3">
        {hasValue ? (
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-[#E2E8F0] tracking-tight">{value}</span>
            {unit && <span className="text-xs font-semibold text-slate-400">{unit}</span>}
          </div>
        ) : (
          <p className="text-sm font-semibold text-slate-400">NO DATA AVAILABLE</p>
        )}
        {subtitle && <p className="text-xs text-slate-400 mt-1">{subtitle}</p>}
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
        <StatusBadge state={status} />
        <span className="text-[10px] text-slate-400 truncate" title={formatIstDateTime(lastUpdated)}>
          {lastUpdated ? formatIstDateTime(lastUpdated) : 'No timestamp'}
        </span>
      </div>
    </div>
  );
}

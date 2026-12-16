import React from 'react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';
import { Droplet } from 'lucide-react';
import { formatIstDateTime, formatNumber } from '../../utils/formatters';

export function PipelineCard({
  pipelineId,
  industryLabel,
  valveId,
  sensorId,
  valveOpen,
  valveVerified,
  flowReading,
  sensorState,
  todaySuppliedLitres,
  sparklineData = [],
  lastUpdated
}) {
  const uiState = sensorState?.uiState || 'NO_DATA';
  const flowLpm =
    flowReading?.valid && flowReading?.flowRateLpm !== null ? flowReading.flowRateLpm : null;
  const isActive = uiState === 'ONLINE' && flowLpm !== null && flowLpm > 0.05;

  const badgeText =
    uiState === 'OFFLINE'
      ? 'Offline'
      : uiState === 'SENSOR_ERROR'
      ? 'Sensor Fault'
      : isActive
      ? 'Active'
      : 'Standby';

  const badgeCls =
    uiState === 'OFFLINE' || uiState === 'SENSOR_ERROR'
      ? 'bg-[#EF4444]/15 text-[#FCA5A5] border-[#EF4444]/40'
      : isActive
      ? 'bg-[#22C55E]/20 text-[#4ADE80] border-[#22C55E]/40'
      : 'bg-slate-700/50 text-slate-300 border-slate-600/50';

  return (
    <div className="bg-gradient-to-b from-[#172536] to-[#111D2D] border border-[#223B58] rounded-xl p-4 flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Droplet className="w-4 h-4 text-[#06B6D4] fill-[#06B6D4]/40 shrink-0" />
          <h3 className="text-xs font-semibold text-[#E2E8F0] truncate">
            {pipelineId} – {industryLabel}
          </h3>
        </div>
        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badgeCls}`}>
          {badgeText}
        </span>
      </div>

      {/* Pipe & Flow Sparkline row */}
      <div className="flex items-end justify-between gap-2 mt-1">
        <div className="space-y-2">
          <div>
            <p className="text-[11px] text-slate-400">Flow Rate ({sensorId})</p>
            <p className="text-lg font-bold text-[#E2E8F0]">
              {flowLpm !== null ? `${formatNumber(flowLpm, 2)} L/min` : 'NO DATA'}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-400">Total Supplied Today</p>
            <p className="text-sm font-bold text-[#38BDF8]">
              {todaySuppliedLitres !== null && todaySuppliedLitres !== undefined
                ? `${formatNumber(todaySuppliedLitres, 2)} L`
                : 'NO DATA'}
            </p>
          </div>
        </div>

        <div className="w-28 h-16">
          {sparklineData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={sparklineData}>
                <Area
                  type="monotone"
                  dataKey="val"
                  stroke={isActive ? '#22C55E' : '#64748B'}
                  fill={isActive ? '#22C55E' : '#64748B'}
                  fillOpacity={0.25}
                  strokeWidth={2}
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-end justify-end">
              <span className="text-[10px] text-slate-500">No trend</span>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between pt-2 mt-2 border-t border-[#22344A]/80 text-[10px] text-slate-400">
        <span>
          {valveId}:{' '}
          <strong className={valveOpen ? 'text-[#4ADE80]' : 'text-slate-300'}>
            {valveOpen === true ? 'OPEN' : valveOpen === false ? 'CLOSED' : 'UNKNOWN'}
          </strong>
          {valveOpen !== null && !valveVerified ? ' (Unverified)' : ''}
        </span>
        <span className="truncate">{lastUpdated ? formatIstDateTime(lastUpdated) : 'No reading'}</span>
      </div>
    </div>
  );
}

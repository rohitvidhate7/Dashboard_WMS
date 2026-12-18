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
      ? 'bg-[#22C55E]/20 text-[#4ADE80] border-[#22C55E]/40 shadow-[0_0_12px_rgba(34,197,94,0.2)]'
      : 'bg-white/5 text-slate-300 border-white/15';

  return (
    <div className="glass-card rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden">
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-lg glass-panel flex items-center justify-center shrink-0">
            <Droplet className="w-3.5 h-3.5 text-[#38BDF8] fill-[#06B6D4]/40" />
          </div>
          <h3 className="text-xs font-semibold text-[#E2E8F0] truncate">
            {pipelineId} – {industryLabel}
          </h3>
        </div>
        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badgeCls}`}>
          {badgeText}
        </span>
      </div>

      {/* Animated pipe flow indicator */}
      <svg viewBox="0 0 220 16" className="w-full h-3 my-1">
        <rect x="0" y="5" width="220" height="6" rx="3" fill="#0B1220" stroke="#22344A" strokeWidth="1" />
        <line
          x1="4"
          y1="8"
          x2="216"
          y2="8"
          stroke={isActive ? '#06B6D4' : '#334155'}
          strokeWidth="2.5"
          strokeDasharray="6 6"
          className={isActive ? 'animate-flow-dash' : ''}
        />
      </svg>

      {/* Metrics & Sparkline */}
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

      <div className="flex items-center justify-between pt-2 mt-2 border-t border-white/10 text-[10px] text-slate-400">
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

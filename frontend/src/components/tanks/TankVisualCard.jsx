import React from 'react';
import { AlertTriangle, CheckCircle2, Droplet, WifiOff } from 'lucide-react';
import { formatIstDateTime, formatNumber } from '../../utils/formatters';

export function TankVisualCard({ tank, reading, sensorState, lastUpdated }) {
  const uiState = sensorState?.uiState || 'NO_DATA';
  const isValid = reading?.valid === true && reading?.levelPct !== null && uiState === 'ONLINE';
  const pct =
    reading?.levelPct !== null && reading?.levelPct !== undefined
      ? Math.min(100, Math.max(0, reading.levelPct))
      : null;

  const isLow = pct !== null && pct <= (tank?.lowLevelThresholdPct ?? 20);
  const isOverflow = pct !== null && pct >= (tank?.overflowThresholdPct ?? 98);

  let accent = '#06B6D4';
  if (isOverflow) accent = '#EF4444';
  else if (isLow) accent = '#F59E0B';
  else if (tank?.role === 'source') accent = '#2563EB';

  const waterHeightPx = pct !== null ? (pct / 100) * 92 : 0;
  const waterTopY = 120 - waterHeightPx;

  let badgeLabel = 'Normal';
  let badgeCls = 'bg-[#22C55E]/15 text-[#4ADE80] border-[#22C55E]/40';
  let BadgeIcon = CheckCircle2;

  if (uiState === 'OFFLINE') {
    badgeLabel = 'Device Offline';
    badgeCls = 'bg-[#EF4444]/15 text-[#FCA5A5] border-[#EF4444]/40';
    BadgeIcon = WifiOff;
  } else if (uiState === 'SENSOR_ERROR') {
    badgeLabel = 'Sensor Offline';
    badgeCls = 'bg-[#EF4444]/15 text-[#FCA5A5] border-[#EF4444]/40';
    BadgeIcon = AlertTriangle;
  } else if (uiState === 'NO_DATA') {
    badgeLabel = 'No Data';
    badgeCls = 'bg-slate-700/40 text-slate-300 border-slate-600/50';
    BadgeIcon = AlertTriangle;
  } else if (uiState === 'STALE') {
    badgeLabel = 'Stale Data';
    badgeCls = 'bg-[#F59E0B]/15 text-[#FCD34D] border-[#F59E0B]/40';
    BadgeIcon = AlertTriangle;
  } else if (isOverflow) {
    badgeLabel = 'Overflow';
    badgeCls = 'bg-[#EF4444]/15 text-[#FCA5A5] border-[#EF4444]/40';
    BadgeIcon = AlertTriangle;
  } else if (isLow) {
    badgeLabel = 'Low Level';
    badgeCls = 'bg-[#F59E0B]/15 text-[#FCD34D] border-[#F59E0B]/40';
    BadgeIcon = AlertTriangle;
  }

  return (
    <div className="bg-gradient-to-b from-[#172536] to-[#111D2D] border border-[#223B58] rounded-xl p-4 flex flex-col justify-between shadow-lg">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <Droplet className="w-4 h-4 text-[#06B6D4] fill-[#06B6D4]/40" />
          <h3 className="text-sm font-semibold text-[#E2E8F0]">
            {tank?.name || `Tank ${tank?.tankId}`} – {tank?.tankId}
          </h3>
        </div>
        <span className="text-[10px] font-mono text-slate-400">{tank?.sensorId}</span>
      </div>

      <div className="flex items-center gap-4">
        {/* 3D Cylindrical Glass Tank SVG */}
        <div className="w-24 h-32 shrink-0">
          <svg viewBox="0 0 110 140" className="w-full h-full drop-shadow-[0_0_10px_rgba(6,182,212,0.2)]">
            <defs>
              <linearGradient id={`glass-${tank?.tankId}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#94A3B8" stopOpacity="0.35" />
                <stop offset="30%" stopColor="#E2E8F0" stopOpacity="0.1" />
                <stop offset="80%" stopColor="#1E293B" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#94A3B8" stopOpacity="0.3" />
              </linearGradient>
              <linearGradient id={`liq-${tank?.tankId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38BDF8" />
                <stop offset="100%" stopColor={accent} />
              </linearGradient>
              <clipPath id={`tank-body-${tank?.tankId}`}>
                <rect x="18" y="24" width="74" height="98" rx="10" />
              </clipPath>
            </defs>

            {/* Cap & Flange */}
            <rect x="42" y="10" width="26" height="8" rx="2" fill="#475569" />
            <ellipse cx="55" cy="24" rx="37" ry="7" fill="#1E293B" stroke="#64748B" strokeWidth="1.5" />

            {/* Tank dark interior */}
            <rect
              x="18"
              y="24"
              width="74"
              height="98"
              rx="10"
              fill="#08101C"
              stroke={uiState === 'OFFLINE' || uiState === 'SENSOR_ERROR' ? '#EF4444' : '#475569'}
              strokeWidth="1.8"
            />

            {/* Real Water Level Fill */}
            {pct !== null && (
              <g clipPath={`url(#tank-body-${tank?.tankId})`}>
                <rect
                  x="18"
                  y={waterTopY}
                  width="74"
                  height={waterHeightPx + 6}
                  fill={`url(#liq-${tank?.tankId})`}
                  fillOpacity={isValid ? '0.88' : '0.35'}
                  className="transition-all duration-700"
                />
                <ellipse
                  cx="55"
                  cy={waterTopY}
                  rx="37"
                  ry="5"
                  fill="#7DD3FC"
                  fillOpacity={isValid ? '0.7' : '0.25'}
                />
              </g>
            )}

            {/* Glass reflection overlay */}
            <rect x="18" y="24" width="74" height="98" rx="10" fill={`url(#glass-${tank?.tankId})`} />
            <ellipse cx="55" cy="122" rx="37" ry="6" fill="none" stroke="#64748B" strokeWidth="1.5" />
          </svg>
        </div>

        {/* Right Side Metrics */}
        <div className="flex-1 min-w-0 space-y-2">
          <div>
            <p className="text-3xl font-bold text-[#E2E8F0] leading-none">
              {pct !== null ? `${formatNumber(pct, 0)}%` : '--%'}
            </p>
            <p className="text-xs text-slate-300 mt-1">
              {reading?.volumeLitres !== null && reading?.volumeLitres !== undefined
                ? `(${formatNumber(reading.volumeLitres, 0)} / ${tank?.capacityLitres ?? '?'} L)`
                : tank?.geometryConfigured
                ? `(No valid volume / ${tank?.capacityLitres} L)`
                : 'Capacity/Geometry unconfigured'}
            </p>
          </div>

          {/* Progress Bar */}
          <div className="w-full h-2 rounded-full bg-[#0B1220] border border-[#22344A] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${pct !== null ? pct : 0}%`,
                backgroundColor: accent
              }}
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badgeCls}`}
            >
              <BadgeIcon className="w-3 h-3" />
              {badgeLabel}
            </span>
          </div>
          <p className="text-[10px] text-slate-400 truncate" title={formatIstDateTime(lastUpdated)}>
            {lastUpdated ? formatIstDateTime(lastUpdated) : 'NO DATA AVAILABLE'}
          </p>
        </div>
      </div>
    </div>
  );
}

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
    <div className="glass-card rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden">
      <div className="absolute -top-10 -right-10 w-28 h-28 rounded-full bg-[#06B6D4]/8 blur-2xl pointer-events-none" />

      <div className="flex items-center justify-between gap-2 mb-3 relative">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg glass-panel flex items-center justify-center shrink-0">
            <Droplet className="w-3.5 h-3.5 text-[#38BDF8] fill-[#06B6D4]/40" />
          </div>
          <h3 className="text-sm font-semibold text-[#E2E8F0] truncate">
            {tank?.name || `Tank ${tank?.tankId}`} – {tank?.tankId}
          </h3>
        </div>
        <span className="px-2 py-0.5 rounded-md glass-panel text-[10px] font-mono text-[#38BDF8] shrink-0">
          {tank?.sensorId}
        </span>
      </div>

      <div className="flex items-center gap-4 relative">
        {/* 3D Cylindrical Glass Tank SVG */}
        <div className="w-24 h-32 shrink-0">
          <svg viewBox="0 0 110 140" className="w-full h-full drop-shadow-[0_0_14px_rgba(6,182,212,0.2)]">
            <defs>
              <linearGradient id={`glass-${tank?.tankId}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#E2E8F0" stopOpacity="0.28" />
                <stop offset="22%" stopColor="#E2E8F0" stopOpacity="0.08" />
                <stop offset="78%" stopColor="#0F172A" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#94A3B8" stopOpacity="0.25" />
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
            <ellipse cx="55" cy="24" rx="37" ry="7" fill="#1E293B" stroke="#64748B" strokeWidth="1.4" />

            {/* Tank dark interior */}
            <rect
              x="18"
              y="24"
              width="74"
              height="98"
              rx="10"
              fill="#070E1A"
              stroke={uiState === 'OFFLINE' || uiState === 'SENSOR_ERROR' ? '#EF4444' : '#475569'}
              strokeWidth="1.6"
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
                <path
                  d={`M 10 ${waterTopY} Q 35 ${waterTopY - 4}, 55 ${waterTopY} T 105 ${waterTopY} V 130 H 10 Z`}
                  fill="#7DD3FC"
                  fillOpacity={isValid ? '0.38' : '0.15'}
                  className={isValid ? 'animate-wave' : ''}
                />
                <ellipse
                  cx="55"
                  cy={waterTopY}
                  rx="37"
                  ry="4.5"
                  fill="#BAE6FD"
                  fillOpacity={isValid ? '0.55' : '0.2'}
                />
              </g>
            )}

            {/* Glass reflection overlay & gauge ticks */}
            <rect x="18" y="24" width="74" height="98" rx="10" fill={`url(#glass-${tank?.tankId})`} />
            {[25, 50, 75].map((m) => {
              const ty = 120 - (m / 100) * 92;
              return <line key={m} x1="20" y1={ty} x2="28" y2={ty} stroke="#94A3B8" strokeOpacity="0.45" strokeWidth="1" />;
            })}
            <ellipse cx="55" cy="122" rx="37" ry="6" fill="none" stroke="#64748B" strokeWidth="1.4" />
          </svg>
        </div>

        {/* Right Side Metrics */}
        <div className="flex-1 min-w-0 space-y-2">
          <div>
            <p className="text-3xl font-bold text-[#E2E8F0] leading-none tracking-tight">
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
          <div className="w-full h-2 rounded-full bg-[#08101C]/90 border border-white/10 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${pct !== null ? pct : 0}%`,
                backgroundColor: accent,
                boxShadow: pct !== null ? `0 0 10px ${accent}` : 'none'
              }}
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border backdrop-blur-sm ${badgeCls}`}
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

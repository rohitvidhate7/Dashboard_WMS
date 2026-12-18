import React from 'react';
import { Zap } from 'lucide-react';
import { formatNumber } from '../../utils/formatters';

export function PumpCurrentGauge({ currentReading, sensorDoc, connectivityOnline }) {
  const cal = sensorDoc?.calibration || {};
  const maxAmps = cal.overcurrentThresholdA ? Math.max(cal.overcurrentThresholdA * 1.25, 5) : 5;
  const isValid = connectivityOnline && currentReading?.valid && currentReading?.currentAmps !== null;
  const amps = isValid ? currentReading.currentAmps : null;

  const pct = amps !== null ? Math.min(1, Math.max(0, amps / maxAmps)) : 0;
  const angleDeg = -90 + pct * 180;

  let statusText = 'NO DATA AVAILABLE';
  let statusColor = 'text-slate-400';
  if (!connectivityOnline) {
    statusText = 'DEVICE OFFLINE';
    statusColor = 'text-[#EF4444]';
  } else if (amps !== null) {
    if (cal.overcurrentThresholdA && amps > cal.overcurrentThresholdA) {
      statusText = 'OVERCURRENT';
      statusColor = 'text-[#EF4444]';
    } else if (cal.dryRunCurrentThresholdA && amps < cal.dryRunCurrentThresholdA) {
      statusText = 'LOW / DRY-RUN';
      statusColor = 'text-[#F59E0B]';
    } else {
      statusText = 'Normal Range';
      statusColor = 'text-[#4ADE80]';
    }
  } else if (currentReading?.errorCode === 'UNCALIBRATED_CURRENT_SENSOR') {
    statusText = 'UNCALIBRATED';
    statusColor = 'text-[#F59E0B]';
  }

  return (
    <div className="glass-card rounded-2xl p-4 flex flex-col justify-between items-center h-full">
      <div className="w-full flex items-center justify-between mb-1">
        <div className="flex items-center gap-1.5">
          <div className="w-6 h-6 rounded-lg glass-panel flex items-center justify-center">
            <Zap className="w-3.5 h-3.5 text-[#F59E0B]" />
          </div>
          <h3 className="text-xs font-semibold text-[#E2E8F0]">Pump Current</h3>
        </div>
        <span className="px-2 py-0.5 rounded glass-panel text-[10px] font-mono text-[#06B6D4]">CS-01</span>
      </div>

      <div className="relative w-40 h-24 flex items-end justify-center">
        <svg viewBox="0 0 180 100" className="w-full h-full drop-shadow-[0_0_8px_rgba(34,197,94,0.18)]">
          <defs>
            <linearGradient id="gauge-grad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#22C55E" />
              <stop offset="55%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#EF4444" />
            </linearGradient>
          </defs>
          <path
            d="M 20 88 A 70 70 0 0 1 160 88"
            fill="none"
            stroke="#08101C"
            strokeWidth="14"
            strokeLinecap="round"
          />
          <path
            d="M 20 88 A 70 70 0 0 1 160 88"
            fill="none"
            stroke="url(#gauge-grad)"
            strokeWidth="11"
            strokeLinecap="round"
            strokeOpacity="0.9"
          />
          {amps !== null && (
            <g transform={`translate(90, 88) rotate(${angleDeg})`}>
              <line x1="0" y1="0" x2="0" y2="-56" stroke="#E2E8F0" strokeWidth="2.5" strokeLinecap="round" />
              <circle cx="0" cy="0" r="4.5" fill="#38BDF8" stroke="#E2E8F0" strokeWidth="1.5" />
            </g>
          )}
        </svg>
        <div className="absolute bottom-1 text-center">
          <p className="text-xl font-bold text-[#E2E8F0] leading-none">
            {amps !== null ? `${formatNumber(amps, 2)} A` : '-- A'}
          </p>
        </div>
      </div>

      <div className="text-center mt-1">
        <p className={`text-xs font-semibold ${statusColor}`}>{statusText}</p>
        <p className="text-[10px] text-slate-400">
          {cal.overcurrentThresholdA ? `0 – ${cal.overcurrentThresholdA} A limit` : 'Threshold uncalibrated'}
        </p>
      </div>
    </div>
  );
}

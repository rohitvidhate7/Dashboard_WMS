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
    <div className="bg-gradient-to-b from-[#172536] to-[#111D2D] border border-[#223B58] rounded-xl p-4 flex flex-col justify-between items-center">
      <div className="w-full flex items-center justify-between mb-1">
        <div className="flex items-center gap-1.5">
          <Zap className="w-4 h-4 text-[#F59E0B]" />
          <h3 className="text-xs font-semibold text-[#E2E8F0]">Pump Current</h3>
        </div>
        <span className="text-[10px] font-mono text-slate-400">CS-01</span>
      </div>

      <div className="relative w-40 h-24 flex items-end justify-center">
        <svg viewBox="0 0 180 100" className="w-full h-full">
          <defs>
            <linearGradient id="gauge-grad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#22C55E" />
              <stop offset="55%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#EF4444" />
            </linearGradient>
          </defs>
          {/* Background track */}
          <path
            d="M 20 88 A 70 70 0 0 1 160 88"
            fill="none"
            stroke="#0B1220"
            strokeWidth="14"
            strokeLinecap="round"
          />
          {/* Colored arc */}
          <path
            d="M 20 88 A 70 70 0 0 1 160 88"
            fill="none"
            stroke="url(#gauge-grad)"
            strokeWidth="12"
            strokeLinecap="round"
          />
          {/* Needle only when valid amps exist */}
          {amps !== null && (
            <g transform={`translate(90, 88) rotate(${angleDeg})`}>
              <line x1="0" y1="0" x2="0" y2="-56" stroke="#E2E8F0" strokeWidth="2.5" strokeLinecap="round" />
              <circle cx="0" cy="0" r="4" fill="#E2E8F0" />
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

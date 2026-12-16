import React from 'react';
import { WifiOff, AlertTriangle, Database } from 'lucide-react';

export function EmptyDataState({
  title = 'NO DATA AVAILABLE',
  description = 'Waiting for validated telemetry from STM32F103C8T6 via ESP8266.',
  variant = 'nodata'
}) {
  const Icon = variant === 'offline' ? WifiOff : variant === 'error' ? AlertTriangle : Database;
  const borderCls =
    variant === 'offline'
      ? 'border-[#EF4444]/40 bg-[#EF4444]/5'
      : variant === 'stale'
      ? 'border-[#F59E0B]/40 bg-[#F59E0B]/5'
      : 'border-[#22344A] bg-[#172536]/60';

  const iconCls =
    variant === 'offline'
      ? 'text-[#EF4444]'
      : variant === 'stale'
      ? 'text-[#F59E0B]'
      : 'text-[#06B6D4]';

  return (
    <div className={`rounded-xl border p-6 flex flex-col items-center justify-center text-center ${borderCls}`}>
      <Icon className={`w-8 h-8 mb-2 ${iconCls}`} />
      <p className="text-sm font-semibold text-[#E2E8F0]">{title}</p>
      <p className="text-xs text-slate-400 mt-1 max-w-md">{description}</p>
    </div>
  );
}

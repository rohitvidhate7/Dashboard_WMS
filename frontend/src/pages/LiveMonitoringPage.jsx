import React, { useEffect, useState } from 'react';
import { Line, LineChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api/client';
import { useLiveData } from '../context/LiveDataContext';
import { StatusBadge } from '../components/common/StatusBadge';
import { EmptyDataState } from '../components/common/EmptyDataState';
import { formatIstDateTime, formatIstTimeOnly, formatNumber } from '../utils/formatters';

export function LiveMonitoringPage() {
  const { latestData } = useLiveData();
  const [history, setHistory] = useState([]);

  useEffect(() => {
    let active = true;
    api
      .get('/telemetry/history?limit=60')
      .then((res) => {
        if (active) setHistory(res.data.readings || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [latestData?.latestReading?._id]);

  const connectivity = latestData?.connectivity || { status: 'OFFLINE', online: false };
  const reading = latestData?.latestReading || null;

  const chartData = history.map((r) => ({
    time: formatIstTimeOnly(r.receivedAt),
    flow1: r.flows?.FS01?.valid ? r.flows.FS01.flowRateLpm : null,
    flow2: r.flows?.FS02?.valid ? r.flows.FS02.flowRateLpm : null,
    current: r.current?.valid ? r.current.currentAmps : null
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-[#E2E8F0]">Live Hardware Telemetry Stream</h2>
          <p className="text-xs text-slate-400">
            Direct Socket.IO + MongoDB stream • Sequence #{reading?.sequenceId ?? 'N/A'}
          </p>
        </div>
        <StatusBadge state={connectivity.status} label={`Hardware: ${connectivity.status}`} pulse={connectivity.online} />
      </div>

      {/* Live Physical Path Diagram */}
      <div className="bg-[#172536] border border-[#22344A] rounded-xl p-5">
        <h3 className="text-sm font-semibold text-[#E2E8F0] mb-4">Sequential Water Distribution Path</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 items-center text-center text-xs">
          <div className="p-3 rounded-lg bg-[#0B1220] border border-[#22344A]">
            <p className="text-[#06B6D4] font-mono">T1 (LS-01)</p>
            <p className="text-base font-bold mt-1">
              {connectivity.online && reading?.tanks?.T1?.valid
                ? `${formatNumber(reading.tanks.T1.levelPct, 1)}%`
                : 'NO DATA'}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-[#0B1220] border border-[#22344A]">
            <p className="text-[#F59E0B] font-mono">PUMP-01 (CS-01)</p>
            <p className="text-base font-bold mt-1">
              {!connectivity.online
                ? 'OFFLINE'
                : reading?.actuators?.pumpRunning === true
                ? 'ON'
                : reading?.actuators?.pumpRunning === false
                ? 'OFF'
                : 'UNKNOWN'}
            </p>
            <p className="text-[11px] text-slate-400">
              {connectivity.online && reading?.current?.valid
                ? `${formatNumber(reading.current.currentAmps, 2)} A`
                : 'No current data'}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-[#0B1220] border border-[#22344A]">
            <p className="text-slate-300 font-semibold">Valves (Sequential)</p>
            <p className="mt-1">
              V-01:{' '}
              <span className="font-bold text-[#06B6D4]">
                {connectivity.online ? (reading?.actuators?.valve1Open ? 'OPEN' : 'CLOSED') : 'OFFLINE'}
              </span>
            </p>
            <p>
              V-02:{' '}
              <span className="font-bold text-[#2563EB]">
                {connectivity.online ? (reading?.actuators?.valve2Open ? 'OPEN' : 'CLOSED') : 'OFFLINE'}
              </span>
            </p>
          </div>
          <div className="p-3 rounded-lg bg-[#0B1220] border border-[#22344A]">
            <p className="text-slate-300 font-semibold">Flow (YF-S201)</p>
            <p className="mt-1">
              FS-01:{' '}
              {connectivity.online && reading?.flows?.FS01?.valid
                ? `${formatNumber(reading.flows.FS01.flowRateLpm, 2)} L/m`
                : 'N/A'}
            </p>
            <p>
              FS-02:{' '}
              {connectivity.online && reading?.flows?.FS02?.valid
                ? `${formatNumber(reading.flows.FS02.flowRateLpm, 2)} L/m`
                : 'N/A'}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-[#0B1220] border border-[#22344A]">
            <p className="text-slate-300 font-semibold">Destination Tanks</p>
            <p className="mt-1">
              T2:{' '}
              {connectivity.online && reading?.tanks?.T2?.valid
                ? `${formatNumber(reading.tanks.T2.levelPct, 1)}%`
                : 'NO DATA'}
            </p>
            <p>
              T3:{' '}
              {connectivity.online && reading?.tanks?.T3?.valid
                ? `${formatNumber(reading.tanks.T3.levelPct, 1)}%`
                : 'NO DATA'}
            </p>
          </div>
        </div>
      </div>

      {/* Live Flow & Current Waveform */}
      <div className="bg-[#172536] border border-[#22344A] rounded-xl p-5">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-sm font-semibold text-[#E2E8F0]">Flow Rate (L/min) & Pump Current (A)</h3>
            <p className="text-xs text-slate-400">
              Last packet received: {reading?.receivedAt ? formatIstDateTime(reading.receivedAt) : 'Never'}
            </p>
          </div>
        </div>

        {chartData.length === 0 ? (
          <EmptyDataState
            title={connectivity.online ? 'NO DATA AVAILABLE' : 'DEVICE OFFLINE – REAL HARDWARE DATA UNAVAILABLE'}
            variant={connectivity.online ? 'nodata' : 'offline'}
          />
        ) : (
          <div className="h-64 sm:h-80 2xl:h-96">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#22344A" />
                <XAxis dataKey="time" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#111D2A', borderColor: '#22344A' }} />
                <Legend />
                <Line type="monotone" dataKey="flow1" name="FS-01 Flow (L/min)" stroke="#06B6D4" dot={false} connectNulls={false} />
                <Line type="monotone" dataKey="flow2" name="FS-02 Flow (L/min)" stroke="#2563EB" dot={false} connectNulls={false} />
                <Line type="monotone" dataKey="current" name="CS-01 Current (A)" stroke="#F59E0B" dot={false} connectNulls={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}

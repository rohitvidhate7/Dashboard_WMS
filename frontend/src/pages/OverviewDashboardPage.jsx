import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Droplet,
  HeartPulse,
  Play,
  Power,
  ShieldAlert,
  Square,
  Wifi,
  WifiOff
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { api, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLiveData } from '../context/LiveDataContext';
import { TankVisualCard } from '../components/tanks/TankVisualCard';
import { PipelineCard } from '../components/pipelines/PipelineCard';
import { PumpCurrentGauge } from '../components/common/PumpCurrentGauge';
import { StatusBadge } from '../components/common/StatusBadge';
import { EmptyDataState } from '../components/common/EmptyDataState';
import { formatDuration, formatIstTimeOnly, formatNumber } from '../utils/formatters';

export function OverviewDashboardPage() {
  const { user } = useAuth();
  const { latestData, liveWater, recentAlerts, refreshAll } = useLiveData();
  const [historyReadings, setHistoryReadings] = useState([]);
  const [cmdFeedback, setCmdFeedback] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get('/telemetry/history?limit=30')
      .then((res) => {
        if (active) setHistoryReadings(res.data.readings || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [latestData?.latestReading?._id]);

  const connectivity = latestData?.connectivity || { status: 'OFFLINE', online: false, secondsSinceHeartbeat: null };
  const tanks = latestData?.tanks || [];
  const sensors = latestData?.sensors || [];
  const reading = latestData?.latestReading || null;
  const sensorStates = latestData?.sensorStates || {};
  const device = latestData?.device || null;

  const tankMap = Object.fromEntries(tanks.map((t) => [t.tankId, t]));
  const currentSensorDoc = sensors.find((s) => s.sensorId === 'CS-01');

  const ind1Today = liveWater?.today?.['IND-1']?.suppliedLitres ?? null;
  const ind2Today = liveWater?.today?.['IND-2']?.suppliedLitres ?? null;
  const totalToday =
    ind1Today !== null || ind2Today !== null ? (ind1Today || 0) + (ind2Today || 0) : null;
  const ind1SharePct = totalToday && totalToday > 0 && ind1Today !== null ? Math.round((ind1Today / totalToday) * 100) : null;
  const ind2SharePct = totalToday && totalToday > 0 && ind2Today !== null ? 100 - (ind1SharePct || 0) : null;

  const pumpRunning = connectivity.online ? device?.reportedState?.pumpRunning : null;
  const v1Open = connectivity.online ? device?.reportedState?.valve1Open : null;
  const v2Open = connectivity.online ? device?.reportedState?.valve2Open : null;
  const canControl = ['admin', 'operator'].includes(user?.role) && connectivity.online;

  const validSensorsCount = Object.values(sensorStates).filter((s) => s.uiState === 'ONLINE').length;
  const healthPct = connectivity.online ? Math.round((validSensorsCount / 6) * 100) : null;

  const spark1 = historyReadings
    .filter((r) => r.flows?.FS01?.valid && r.flows.FS01.flowRateLpm !== null)
    .map((r) => ({ val: r.flows.FS01.flowRateLpm }));
  const spark2 = historyReadings
    .filter((r) => r.flows?.FS02?.valid && r.flows.FS02.flowRateLpm !== null)
    .map((r) => ({ val: r.flows.FS02.flowRateLpm }));

  const flowTrendData = historyReadings.map((r) => ({
    time: formatIstTimeOnly(r.receivedAt),
    Pipeline1: r.flows?.FS01?.valid ? r.flows.FS01.flowRateLpm : null,
    Pipeline2: r.flows?.FS02?.valid ? r.flows.FS02.flowRateLpm : null
  }));

  const levelTrendData = historyReadings.map((r) => ({
    time: formatIstTimeOnly(r.receivedAt),
    T1: r.tanks?.T1?.valid ? r.tanks.T1.levelPct : null,
    T2: r.tanks?.T2?.valid ? r.tanks.T2.levelPct : null,
    T3: r.tanks?.T3?.valid ? r.tanks.T3.levelPct : null
  }));

  async function sendQuickCommand(endpoint, body) {
    setCmdFeedback('');
    try {
      const { data } = await api.post(endpoint, body);
      setCmdFeedback(`${data.message} (Cmd #${data.command?._id?.slice(-6)})`);
      refreshAll();
    } catch (err) {
      setCmdFeedback(getApiErrorMessage(err));
    }
  }

  const activeAlertsCount = latestData?.activeAlertsCount ?? recentAlerts.length;
  const systemHealthy = connectivity.online && activeAlertsCount === 0;

  return (
    <div className="space-y-4">
      {/* Top Welcome Hero Banner matching reference layout */}
      <div className="relative overflow-hidden rounded-xl border border-[#223B58] bg-gradient-to-r from-[#10223A] via-[#132945] to-[#0B1728] p-4 lg:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 z-10">
          <div className="w-10 h-10 rounded-full bg-[#06B6D4]/20 border border-[#06B6D4]/40 flex items-center justify-center text-[#38BDF8]">
            <Droplet className="w-5 h-5 fill-[#06B6D4]/40" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#E2E8F0]">Welcome, {user?.name || 'Operator'}!</h2>
            <p className="text-xs text-slate-300">
              Real-Time Industrial Water Management Dashboard • T1 → Common Pump → Pipeline 1 &amp; 2
            </p>
          </div>
        </div>

        <div className="z-10 flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold border ${
              !connectivity.online
                ? 'bg-[#EF4444]/15 text-[#FCA5A5] border-[#EF4444]/40'
                : systemHealthy
                ? 'bg-[#22C55E]/15 text-[#4ADE80] border-[#22C55E]/40'
                : 'bg-[#F59E0B]/15 text-[#FCD34D] border-[#F59E0B]/40'
            }`}
          >
            {connectivity.online ? (
              systemHealthy ? (
                <>
                  <CheckCircle2 className="w-4 h-4" /> System Healthy
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4" /> {activeAlertsCount} Active Alert(s)
                </>
              )
            ) : (
              <>
                <WifiOff className="w-4 h-4" /> Hardware Offline
              </>
            )}
          </span>
        </div>
      </div>

      {cmdFeedback && (
        <div className="px-4 py-2 rounded-lg bg-[#172536] border border-[#06B6D4]/40 text-xs text-[#E2E8F0]">
          {cmdFeedback}
        </div>
      )}

      {/* Row 1: Three Tanks (T1, T2, T3) + Total Water Supply Today */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {['T1', 'T2', 'T3'].map((id) => (
          <TankVisualCard
            key={id}
            tank={
              tankMap[id] || {
                tankId: id,
                name: id === 'T1' ? 'Source Tank' : id === 'T2' ? 'Industry 1 Tank' : 'Industry 2 Tank',
                sensorId: id === 'T1' ? 'LS-01' : id === 'T2' ? 'LS-02' : 'LS-03'
              }
            }
            reading={reading?.tanks?.[id] || null}
            sensorState={sensorStates[id === 'T1' ? 'LS-01' : id === 'T2' ? 'LS-02' : 'LS-03']}
            lastUpdated={reading?.receivedAt}
          />
        ))}

        {/* Total Water Supply Today Card */}
        <div className="bg-gradient-to-b from-[#172536] to-[#111D2D] border border-[#223B58] rounded-xl p-4 flex flex-col justify-between shadow-lg">
          <div className="flex items-center gap-2">
            <Droplet className="w-4 h-4 text-[#06B6D4] fill-[#06B6D4]/40" />
            <h3 className="text-sm font-semibold text-[#E2E8F0]">Total Water Supply Today</h3>
          </div>

          <div className="flex items-center justify-between my-3">
            <div>
              <p className="text-3xl font-bold text-[#E2E8F0]">
                {totalToday !== null ? `${formatNumber(totalToday, 1)} L` : 'NO DATA'}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                {totalToday !== null ? 'Calibrated FS-01 + FS-02 sum' : 'Awaiting calibrated flow records'}
              </p>
            </div>
            <div className="w-16 h-16 rounded-full border-2 border-[#06B6D4]/50 bg-[#0B1220] flex items-center justify-center shadow-[0_0_20px_rgba(6,182,212,0.25)]">
              <Droplet className="w-7 h-7 text-[#38BDF8] fill-[#06B6D4]/40" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#22344A]/80 text-xs">
            <div>
              <p className="text-slate-400 text-[11px]">Industry 1</p>
              <p className="font-bold text-[#E2E8F0]">
                {ind1Today !== null ? `${formatNumber(ind1Today, 1)} L` : '--'}
                {ind1SharePct !== null ? ` (${ind1SharePct}%)` : ''}
              </p>
            </div>
            <div className="text-right">
              <p className="text-slate-400 text-[11px]">Industry 2</p>
              <p className="font-bold text-[#E2E8F0]">
                {ind2Today !== null ? `${formatNumber(ind2Today, 1)} L` : '--'}
                {ind2SharePct !== null ? ` (${ind2SharePct}%)` : ''}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Pipeline 1, Pipeline 2, Pump Status, Valve 1 & 2, Pump Current Gauge */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-3">
          <PipelineCard
            pipelineId="Pipeline 1"
            industryLabel="Industry 1"
            valveId="V-01"
            sensorId="FS-01"
            valveOpen={v1Open}
            valveVerified={Boolean(device?.reportedState?.valve1FeedbackVerified)}
            flowReading={reading?.flows?.FS01 || null}
            sensorState={sensorStates['FS-01']}
            todaySuppliedLitres={ind1Today}
            sparklineData={spark1}
            lastUpdated={reading?.receivedAt}
          />
        </div>

        <div className="xl:col-span-3">
          <PipelineCard
            pipelineId="Pipeline 2"
            industryLabel="Industry 2"
            valveId="V-02"
            sensorId="FS-02"
            valveOpen={v2Open}
            valveVerified={Boolean(device?.reportedState?.valve2FeedbackVerified)}
            flowReading={reading?.flows?.FS02 || null}
            sensorState={sensorStates['FS-02']}
            todaySuppliedLitres={ind2Today}
            sparklineData={spark2}
            lastUpdated={reading?.receivedAt}
          />
        </div>

        {/* Pump Status Card */}
        <div className="xl:col-span-2 bg-gradient-to-b from-[#172536] to-[#111D2D] border border-[#223B58] rounded-xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-[#E2E8F0]">Pump Status</h3>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                !connectivity.online
                  ? 'bg-[#EF4444]/15 text-[#FCA5A5]'
                  : pumpRunning
                  ? 'bg-[#22C55E] text-white'
                  : 'bg-slate-700 text-slate-300'
              }`}
            >
              <Power className="w-3 h-3" />
              {!connectivity.online ? 'OFFLINE' : pumpRunning === true ? 'ON' : pumpRunning === false ? 'OFF' : 'N/A'}
            </span>
          </div>

          <div className="my-2 flex items-center justify-center">
            <svg viewBox="0 0 120 64" className="w-28 h-16">
              <rect x="14" y="18" width="52" height="32" rx="6" fill="#2563EB" stroke="#60A5FA" strokeWidth="1.5" />
              <line x1="24" y1="22" x2="24" y2="46" stroke="#93C5FD" strokeWidth="2" />
              <line x1="34" y1="22" x2="34" y2="46" stroke="#93C5FD" strokeWidth="2" />
              <line x1="44" y1="22" x2="44" y2="46" stroke="#93C5FD" strokeWidth="2" />
              <rect x="66" y="27" width="16" height="14" fill="#64748B" />
              <circle cx="90" cy="34" r="14" fill="#1D4ED8" stroke="#38BDF8" strokeWidth="2" />
              <rect x="85" y="10" width="10" height="12" fill="#94A3B8" />
            </svg>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs border-t border-[#22344A]/80 pt-2">
            <div>
              <p className="text-[10px] text-slate-400">Current</p>
              <p className="font-bold text-[#E2E8F0]">
                {connectivity.online && reading?.current?.valid
                  ? `${formatNumber(reading.current.currentAmps, 2)} A`
                  : 'NO DATA'}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] text-slate-400">Mode</p>
              <p className="font-bold text-[#06B6D4]">
                {connectivity.online ? device?.reportedState?.pumpMode || 'UNKNOWN' : 'OFFLINE'}
              </p>
            </div>
          </div>
        </div>

        {/* Valve 1 & Valve 2 Mini Cards */}
        <div className="xl:col-span-2 grid grid-cols-2 gap-3">
          {[
            { id: 'V-01', title: 'Valve 1', sub: 'Pipeline 1', isOpen: v1Open },
            { id: 'V-02', title: 'Valve 2', sub: 'Pipeline 2', isOpen: v2Open }
          ].map((v) => (
            <div
              key={v.id}
              className="bg-gradient-to-b from-[#172536] to-[#111D2D] border border-[#223B58] rounded-xl p-3 flex flex-col items-center justify-between text-center"
            >
              <div>
                <p className="text-xs font-semibold text-[#E2E8F0]">{v.title}</p>
                <p className="text-[10px] text-slate-400">({v.sub})</p>
              </div>
              <svg viewBox="0 0 60 60" className="w-12 h-12 my-1">
                <rect x="16" y="8" width="28" height="6" rx="2" fill={v.isOpen ? '#22C55E' : '#64748B'} />
                <rect x="27" y="14" width="6" height="14" fill="#94A3B8" />
                <circle cx="30" cy="36" r="11" fill="#1E293B" stroke="#94A3B8" strokeWidth="2" />
                <rect x="8" y="32" width="44" height="8" rx="2" fill="#475569" fillOpacity="0.6" />
              </svg>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                  !connectivity.online
                    ? 'bg-[#EF4444]/10 text-[#FCA5A5] border-[#EF4444]/30'
                    : v.isOpen === true
                    ? 'bg-[#22C55E]/20 text-[#4ADE80] border-[#22C55E]/50'
                    : v.isOpen === false
                    ? 'bg-slate-700/60 text-slate-300 border-slate-600'
                    : 'bg-slate-800 text-slate-400 border-slate-700'
                }`}
              >
                {!connectivity.online ? 'OFFLINE' : v.isOpen === true ? 'OPEN' : v.isOpen === false ? 'CLOSED' : 'UNKNOWN'}
              </span>
            </div>
          ))}
        </div>

        {/* Pump Current Gauge */}
        <div className="xl:col-span-2">
          <PumpCurrentGauge
            currentReading={reading?.current || null}
            sensorDoc={currentSensorDoc}
            connectivityOnline={connectivity.online}
          />
        </div>
      </div>

      {/* Row 3: Water Flow Trend + Tank Level Trend + Quick Controls */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-4 bg-gradient-to-b from-[#172536] to-[#111D2D] border border-[#223B58] rounded-xl p-4">
          <h3 className="text-sm font-semibold text-[#E2E8F0] mb-3">Water Flow Trend (L/min)</h3>
          {flowTrendData.length === 0 ? (
            <EmptyDataState title="NO DATA AVAILABLE" description="No flow readings recorded yet." />
          ) : (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={flowTrendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#22344A" />
                  <XAxis dataKey="time" stroke="#94A3B8" fontSize={10} />
                  <YAxis stroke="#94A3B8" fontSize={10} />
                  <Tooltip contentStyle={{ backgroundColor: '#111D2A', borderColor: '#22344A' }} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Line type="monotone" dataKey="Pipeline1" name="Pipeline 1" stroke="#06B6D4" strokeWidth={2} dot={false} connectNulls={false} />
                  <Line type="monotone" dataKey="Pipeline2" name="Pipeline 2" stroke="#F59E0B" strokeWidth={2} dot={false} connectNulls={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="xl:col-span-5 bg-gradient-to-b from-[#172536] to-[#111D2D] border border-[#223B58] rounded-xl p-4">
          <h3 className="text-sm font-semibold text-[#E2E8F0] mb-3">Tank Level Trend (%)</h3>
          {levelTrendData.length === 0 ? (
            <EmptyDataState title="NO DATA AVAILABLE" description="No level readings recorded yet." />
          ) : (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={levelTrendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#22344A" />
                  <XAxis dataKey="time" stroke="#94A3B8" fontSize={10} />
                  <YAxis domain={[0, 100]} stroke="#94A3B8" fontSize={10} />
                  <Tooltip contentStyle={{ backgroundColor: '#111D2A', borderColor: '#22344A' }} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Line type="monotone" dataKey="T1" stroke="#06B6D4" strokeWidth={2} dot={false} connectNulls={false} />
                  <Line type="monotone" dataKey="T2" stroke="#22C55E" strokeWidth={2} dot={false} connectNulls={false} />
                  <Line type="monotone" dataKey="T3" stroke="#F59E0B" strokeWidth={2} dot={false} connectNulls={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="xl:col-span-3 bg-gradient-to-b from-[#172536] to-[#111D2D] border border-[#223B58] rounded-xl p-4 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[#E2E8F0]">Quick Controls</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {connectivity.online
                ? 'Commands require hardware acknowledgement'
                : 'Disabled: DEVICE OFFLINE'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 my-3">
            <button
              disabled={!canControl}
              onClick={() => sendQuickCommand('/control/pump', { action: 'PUMP_ON' })}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#2563EB] hover:bg-blue-600 disabled:opacity-40 text-xs font-semibold text-white"
            >
              <Play className="w-3.5 h-3.5" /> Pump ON
            </button>
            <button
              disabled={!canControl}
              onClick={() => sendQuickCommand('/control/pump', { action: 'PUMP_OFF' })}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#991B1B] hover:bg-red-700 disabled:opacity-40 text-xs font-semibold text-white"
            >
              <Square className="w-3.5 h-3.5" /> Pump OFF
            </button>
            <button
              disabled={!canControl}
              onClick={() =>
                sendQuickCommand('/control/valve', {
                  valveId: 'V-01',
                  action: v1Open ? 'VALVE_CLOSE' : 'VALVE_OPEN'
                })
              }
              className="py-2.5 px-2 rounded-lg bg-[#15803D] hover:bg-green-700 disabled:opacity-40 text-xs font-semibold text-white"
            >
              Valve 1 {v1Open ? 'Close' : 'Open'}
            </button>
            <button
              disabled={!canControl}
              onClick={() =>
                sendQuickCommand('/control/valve', {
                  valveId: 'V-02',
                  action: v2Open ? 'VALVE_CLOSE' : 'VALVE_OPEN'
                })
              }
              className="py-2.5 px-2 rounded-lg bg-[#334155] hover:bg-slate-600 disabled:opacity-40 text-xs font-semibold text-white"
            >
              Valve 2 {v2Open ? 'Close' : 'Open'}
            </button>
          </div>

          <button
            disabled={!canControl}
            onClick={() => sendQuickCommand('/control/pump', { action: 'EMERGENCY_STOP' })}
            className="w-full py-2.5 rounded-lg bg-gradient-to-r from-[#EF4444] to-[#B91C1C] hover:opacity-90 disabled:opacity-40 text-xs font-bold text-white flex items-center justify-center gap-2 shadow-lg"
          >
            <ShieldAlert className="w-4 h-4" /> Emergency Stop
          </button>
        </div>
      </div>

      {/* Row 4: Recent Alerts + Device Health / Network / Last Update */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7 bg-gradient-to-b from-[#172536] to-[#111D2D] border border-[#223B58] rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#F59E0B]" />
              <h3 className="text-sm font-semibold text-[#E2E8F0]">Recent Alerts</h3>
              <span className="px-2 py-0.5 rounded-full bg-[#EF4444] text-white text-[10px] font-bold">
                {activeAlertsCount}
              </span>
            </div>
            <Link to="/alerts" className="text-xs text-[#38BDF8] hover:underline">
              View All →
            </Link>
          </div>

          {recentAlerts.length === 0 ? (
            <p className="text-xs text-slate-400">No active alerts.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {recentAlerts.slice(0, 3).map((a) => (
                <div
                  key={a._id}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0B1220]/80 border border-[#22344A] text-xs"
                >
                  <StatusBadge state={a.severity} />
                  <span className="text-slate-200 truncate max-w-xs">{a.message}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="xl:col-span-5 grid grid-cols-3 gap-3">
          <div className="bg-gradient-to-b from-[#172536] to-[#111D2D] border border-[#223B58] rounded-xl p-3 flex items-center gap-2.5">
            <HeartPulse className="w-6 h-6 text-[#22C55E] shrink-0" />
            <div>
              <p className="text-[11px] text-slate-400">Sensor Health</p>
              <p className="text-sm font-bold text-[#E2E8F0]">
                {healthPct !== null ? `${healthPct}% (${validSensorsCount}/6)` : 'OFFLINE'}
              </p>
            </div>
          </div>

          <div className="bg-gradient-to-b from-[#172536] to-[#111D2D] border border-[#223B58] rounded-xl p-3 flex items-center gap-2.5">
            {connectivity.online ? (
              <Wifi className="w-6 h-6 text-[#22C55E] shrink-0" />
            ) : (
              <WifiOff className="w-6 h-6 text-[#EF4444] shrink-0" />
            )}
            <div>
              <p className="text-[11px] text-slate-400">Network</p>
              <p className={`text-sm font-bold ${connectivity.online ? 'text-[#4ADE80]' : 'text-[#FCA5A5]'}`}>
                {connectivity.online ? 'Online' : 'Offline'}
              </p>
            </div>
          </div>

          <div className="bg-gradient-to-b from-[#172536] to-[#111D2D] border border-[#223B58] rounded-xl p-3 flex items-center gap-2.5">
            <Clock className="w-6 h-6 text-[#06B6D4] shrink-0" />
            <div>
              <p className="text-[11px] text-slate-400">Last Update</p>
              <p className="text-sm font-bold text-[#E2E8F0]">
                {connectivity.secondsSinceHeartbeat !== null
                  ? formatDuration(connectivity.secondsSinceHeartbeat)
                  : 'Never'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

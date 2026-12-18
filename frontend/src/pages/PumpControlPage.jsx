import React, { useEffect, useState } from 'react';
import { Power, ShieldAlert } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLiveData } from '../context/LiveDataContext';
import { StatusBadge } from '../components/common/StatusBadge';
import { EmptyDataState } from '../components/common/EmptyDataState';
import { formatIstDateTime, formatNumber } from '../utils/formatters';

export function PumpControlPage() {
  const { user } = useAuth();
  const { latestData, refreshAll } = useLiveData();
  const [pumpLogs, setPumpLogs] = useState([]);
  const [feedback, setFeedback] = useState('');

  const connectivity = latestData?.connectivity || { online: false };
  const device = latestData?.device || null;
  const reading = latestData?.latestReading || null;
  const canOperate = ['admin', 'operator'].includes(user?.role) && connectivity.online;

  useEffect(() => {
    api
      .get('/control/pump-logs?limit=50')
      .then((res) => setPumpLogs(res.data.logs || []))
      .catch(() => {});
  }, [latestData?.latestReading?._id]);

  async function issuePumpCommand(action, mode) {
    setFeedback('');
    try {
      const { data } = await api.post('/control/pump', { action, mode });
      setFeedback(`${data.message} Status: ${data.command.status}`);
      refreshAll();
    } catch (err) {
      setFeedback(getApiErrorMessage(err));
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#E2E8F0]">Common Pump Control (PUMP-01)</h2>
        <p className="text-xs text-slate-400">
          Commands enter PENDING → SENT → ACKNOWLEDGED → EXECUTED only upon physical STM32 confirmation.
        </p>
      </div>

      {feedback && (
        <div className="p-3 rounded-lg bg-[#172536] border border-[#06B6D4]/40 text-xs">{feedback}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-[#172536] border border-[#22344A] rounded-xl p-5 space-y-3">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-semibold">Hardware Feedback State</h3>
            <StatusBadge state={connectivity.online ? 'ONLINE' : 'OFFLINE'} />
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">Pump State:</span>
              <span className="font-bold">
                {!connectivity.online
                  ? 'DEVICE OFFLINE'
                  : device?.reportedState?.pumpRunning === true
                  ? 'RUNNING'
                  : device?.reportedState?.pumpRunning === false
                  ? 'STOPPED'
                  : 'UNKNOWN'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Feedback Verified:</span>
              <span>{device?.reportedState?.pumpFeedbackVerified ? 'Hardware Verified' : 'Unverified'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Operating Mode:</span>
              <span className="text-[#06B6D4] font-semibold">
                {connectivity.online ? device?.reportedState?.pumpMode || 'UNKNOWN' : 'OFFLINE'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">ACS712 Current (CS-01):</span>
              <span className="font-mono">
                {connectivity.online && reading?.current?.valid
                  ? `${formatNumber(reading.current.currentAmps, 2)} A`
                  : 'NO VALID READING'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Safety Trip:</span>
              <span className={device?.reportedState?.hardwareSafetyTripped ? 'text-[#EF4444] font-bold' : 'text-[#4ADE80]'}>
                {device?.reportedState?.hardwareSafetyTripped ? device.reportedState.safetyReason || 'TRIPPED' : 'Clear'}
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 bg-[#172536] border border-[#22344A] rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold">Remote Pump & Mode Controls</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <button
              disabled={!canOperate}
              onClick={() => issuePumpCommand('PUMP_ON')}
              className="py-3 px-4 rounded-lg bg-[#2563EB] hover:bg-blue-600 disabled:opacity-40 text-xs font-bold text-white flex items-center justify-center gap-2"
            >
              <Power className="w-4 h-4" /> Start Pump
            </button>
            <button
              disabled={!canOperate}
              onClick={() => issuePumpCommand('PUMP_OFF')}
              className="py-3 px-4 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-40 text-xs font-bold text-white"
            >
              Stop Pump
            </button>
            <button
              disabled={!canOperate}
              onClick={() => issuePumpCommand('SET_MODE', 'MANUAL')}
              className="py-3 px-4 rounded-lg bg-[#0B1220] border border-[#22344A] hover:border-[#06B6D4] disabled:opacity-40 text-xs font-semibold"
            >
              Manual Mode
            </button>
            <button
              disabled={!canOperate}
              onClick={() => issuePumpCommand('SET_MODE', 'AUTO')}
              className="py-3 px-4 rounded-lg bg-[#0B1220] border border-[#22344A] hover:border-[#06B6D4] disabled:opacity-40 text-xs font-semibold"
            >
              Auto Mode
            </button>
          </div>

          <button
            disabled={!canOperate}
            onClick={() => issuePumpCommand('EMERGENCY_STOP')}
            className="w-full py-3 rounded-lg bg-[#EF4444] hover:bg-red-600 disabled:opacity-40 text-xs font-bold text-white flex items-center justify-center gap-2"
          >
            <ShieldAlert className="w-4 h-4" /> EMERGENCY STOP (PUMP-01 + CLOSE VALVES)
          </button>

          <p className="text-[11px] text-slate-400">
            Safety interlocks: Pump cannot start if Source Tank T1 is below threshold, if both valves V-01 &amp; V-02 are closed, or if device is offline.
          </p>
        </div>
      </div>

      <div className="bg-[#172536] border border-[#22344A] rounded-xl p-5">
        <h3 className="text-sm font-semibold mb-3">Pump Operation &amp; Fault History</h3>
        {pumpLogs.length === 0 ? (
          <EmptyDataState title="NO PUMP LOGS AVAILABLE" description="No pump state changes or acknowledgements recorded yet." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-xs text-left">
              <thead className="text-slate-400 border-b border-[#22344A]">
                <tr>
                  <th className="py-2 pr-3">Time (IST)</th>
                  <th className="py-2 pr-3">Event</th>
                  <th className="py-2 pr-3">Mode</th>
                  <th className="py-2 pr-3">Current (A)</th>
                  <th className="py-2 pr-3">Source</th>
                  <th className="py-2">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#22344A]/60">
                {pumpLogs.map((log) => (
                  <tr key={log._id}>
                    <td className="py-2 pr-3 font-mono">{formatIstDateTime(log.occurredAt)}</td>
                    <td className="py-2 pr-3 font-semibold text-[#06B6D4]">{log.eventType}</td>
                    <td className="py-2 pr-3">{log.mode}</td>
                    <td className="py-2 pr-3 font-mono">{log.currentAmps ?? '--'}</td>
                    <td className="py-2 pr-3">{log.source}</td>
                    <td className="py-2 text-slate-300">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

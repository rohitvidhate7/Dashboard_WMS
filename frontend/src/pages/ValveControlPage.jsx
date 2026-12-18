import React, { useEffect, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLiveData } from '../context/LiveDataContext';
import { EmptyDataState } from '../components/common/EmptyDataState';
import { formatIstDateTime } from '../utils/formatters';

export function ValveControlPage() {
  const { user } = useAuth();
  const { latestData, refreshAll } = useLiveData();
  const [valveLogs, setValveLogs] = useState([]);
  const [notice, setNotice] = useState('');

  const connectivity = latestData?.connectivity || { online: false };
  const device = latestData?.device || null;
  const canOperate = ['admin', 'operator'].includes(user?.role) && connectivity.online;

  async function loadLogs() {
    const { data } = await api.get('/control/valve-logs?limit=50');
    setValveLogs(data.logs || []);
  }

  useEffect(() => {
    loadLogs();
  }, [latestData?.latestReading?._id]);

  async function sendValveCommand(valveId, action) {
    setNotice('');
    try {
      const { data } = await api.post('/control/valve', { valveId, action });
      setNotice(`${data.message} (${valveId} ${action})`);
      refreshAll();
      loadLogs();
    } catch (err) {
      setNotice(getApiErrorMessage(err));
    }
  }

  const valves = [
    {
      valveId: 'V-01',
      name: 'Valve 1 – Industry 1 (Pipeline 1)',
      isOpen: connectivity.online ? device?.reportedState?.valve1Open : null,
      verified: Boolean(device?.reportedState?.valve1FeedbackVerified)
    },
    {
      valveId: 'V-02',
      name: 'Valve 2 – Industry 2 (Pipeline 2)',
      isOpen: connectivity.online ? device?.reportedState?.valve2Open : null,
      verified: Boolean(device?.reportedState?.valve2FeedbackVerified)
    }
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#E2E8F0]">Solenoid Valve Control</h2>
        <p className="text-xs text-slate-400">
          Sequential interlock prevents opening V-01 and V-02 simultaneously on the single-pump prototype.
        </p>
      </div>

      {notice && <div className="p-3 rounded-lg bg-[#172536] border border-[#06B6D4]/40 text-xs">{notice}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {valves.map((v) => (
          <div key={v.valveId} className="bg-[#172536] border border-[#22344A] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#06B6D4]" />
                <h3 className="text-sm font-semibold text-[#E2E8F0]">{v.name}</h3>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                  !connectivity.online
                    ? 'bg-[#EF4444]/15 text-[#FCA5A5]'
                    : v.isOpen === true
                    ? 'bg-[#22C55E]/20 text-[#4ADE80]'
                    : v.isOpen === false
                    ? 'bg-slate-700 text-slate-300'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {!connectivity.online ? 'OFFLINE' : v.isOpen === true ? 'OPEN' : v.isOpen === false ? 'CLOSED' : 'UNKNOWN'}
              </span>
            </div>

            <p className="text-xs text-slate-400">
              Hardware Feedback: {v.verified ? 'Physical limit/feedback verified' : 'Acknowledged command only (no switch verified)'}
            </p>

            <div className="grid grid-cols-2 gap-3">
              <button
                disabled={!canOperate}
                onClick={() => sendValveCommand(v.valveId, 'VALVE_OPEN')}
                className="py-2.5 rounded-lg bg-[#15803D] hover:bg-green-700 disabled:opacity-40 text-xs font-semibold text-white"
              >
                Open {v.valveId}
              </button>
              <button
                disabled={!canOperate}
                onClick={() => sendValveCommand(v.valveId, 'VALVE_CLOSE')}
                className="py-2.5 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-40 text-xs font-semibold text-white"
              >
                Close {v.valveId}
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-[#172536] border border-[#22344A] rounded-xl p-5">
        <h3 className="text-sm font-semibold mb-3">Valve Operation History</h3>
        {valveLogs.length === 0 ? (
          <EmptyDataState title="NO VALVE LOGS AVAILABLE" description="No valve commands or transitions recorded yet." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-xs text-left">
              <thead className="text-slate-400 border-b border-[#22344A]">
                <tr>
                  <th className="py-2 pr-3">Time (IST)</th>
                  <th className="py-2 pr-3">Valve</th>
                  <th className="py-2 pr-3">Event</th>
                  <th className="py-2 pr-3">Feedback</th>
                  <th className="py-2">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#22344A]/60">
                {valveLogs.map((l) => (
                  <tr key={l._id}>
                    <td className="py-2 pr-3 font-mono">{formatIstDateTime(l.occurredAt)}</td>
                    <td className="py-2 pr-3 font-mono text-[#06B6D4]">{l.valveId}</td>
                    <td className="py-2 pr-3 font-semibold">{l.eventType}</td>
                    <td className="py-2 pr-3">{l.feedbackVerified ? 'Verified' : 'Command Ack'}</td>
                    <td className="py-2 text-slate-300">{l.details}</td>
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

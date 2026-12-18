import React, { useEffect, useState } from 'react';
import { PlayCircle, StopCircle } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLiveData } from '../context/LiveDataContext';
import { StatusBadge } from '../components/common/StatusBadge';
import { EmptyDataState } from '../components/common/EmptyDataState';
import { formatDuration, formatIstDateTime, formatNumber } from '../utils/formatters';

export function FillingSessionsPage() {
  const { user } = useAuth();
  const { latestData } = useLiveData();
  const [sessions, setSessions] = useState([]);
  const [industryCode, setIndustryCode] = useState('IND-1');
  const [targetLevelPct, setTargetLevelPct] = useState(85);
  const [maxRuntimeSec, setMaxRuntimeSec] = useState(600);
  const [priority, setPriority] = useState(3);
  const [notice, setNotice] = useState('');

  const canOperate = ['admin', 'operator'].includes(user?.role);
  const hardwareOnline = latestData?.connectivity?.online === true;

  async function load() {
    const { data } = await api.get('/control/sessions');
    setSessions(data.sessions || []);
  }

  useEffect(() => {
    load();
  }, [latestData?.latestReading?._id]);

  async function startSession(e) {
    e.preventDefault();
    setNotice('');
    try {
      const { data } = await api.post('/control/sessions', {
        industryCode,
        targetLevelPct: Number(targetLevelPct),
        maxRuntimeSec: Number(maxRuntimeSec),
        priority: Number(priority)
      });
      setNotice(`Session ${data.session.sessionCode} status: ${data.session.status}`);
      await load();
    } catch (err) {
      setNotice(getApiErrorMessage(err));
    }
  }

  async function abortSession(id) {
    setNotice('');
    try {
      await api.post(`/control/sessions/${id}/abort`);
      setNotice('Session abort/stop requested.');
      await load();
    } catch (err) {
      setNotice(getApiErrorMessage(err));
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#E2E8F0]">Filling Session Management (Sequential Queue)</h2>
        <p className="text-xs text-slate-400">
          Single common pump enforces sequential execution: only one pipeline fills at a time.
        </p>
      </div>

      {notice && <div className="p-3 rounded-lg bg-[#172536] border border-[#06B6D4]/40 text-xs">{notice}</div>}

      {canOperate && (
        <form
          onSubmit={startSession}
          className="bg-[#172536] border border-[#22344A] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end text-xs"
        >
          <div>
            <label className="text-slate-400 block mb-1">Industry Target</label>
            <select
              value={industryCode}
              onChange={(e) => setIndustryCode(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A]"
            >
              <option value="IND-1">Industry 1 (T2 / V-01)</option>
              <option value="IND-2">Industry 2 (T3 / V-02)</option>
            </select>
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Target Level (%)</label>
            <input
              type="number"
              min="10"
              max="98"
              value={targetLevelPct}
              onChange={(e) => setTargetLevelPct(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A]"
            />
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Max Runtime (sec)</label>
            <input
              type="number"
              min="30"
              max="3600"
              value={maxRuntimeSec}
              onChange={(e) => setMaxRuntimeSec(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A]"
            />
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Queue Priority (1-10)</label>
            <input
              type="number"
              min="1"
              max="10"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A]"
            />
          </div>
          <button
            type="submit"
            disabled={!hardwareOnline}
            className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#2563EB] hover:bg-blue-600 disabled:opacity-40 text-white font-semibold"
          >
            <PlayCircle className="w-4 h-4" /> Queue Session
          </button>
        </form>
      )}

      {sessions.length === 0 ? (
        <EmptyDataState
          title="NO FILLING SESSIONS RECORDED"
          description="Queue a filling session when hardware is online to track supplied volume, duration, and average flow."
        />
      ) : (
        <div className="bg-[#172536] border border-[#22344A] rounded-xl p-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-xs text-left">
            <thead className="text-slate-400 border-b border-[#22344A]">
              <tr>
                <th className="py-2 pr-3">Session Code</th>
                <th className="py-2 pr-3">Target</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Supplied (L)</th>
                <th className="py-2 pr-3">Avg / Max Flow</th>
                <th className="py-2 pr-3">Duration</th>
                <th className="py-2 pr-3">Queued (IST)</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#22344A]/60">
              {sessions.map((s) => (
                <tr key={s._id}>
                  <td className="py-2.5 pr-3 font-mono text-[#06B6D4]">{s.sessionCode}</td>
                  <td className="py-2.5 pr-3">
                    {s.industryCode} ({s.tankId} / {s.valveId})
                  </td>
                  <td className="py-2.5 pr-3">
                    <StatusBadge state={s.status} />
                  </td>
                  <td className="py-2.5 pr-3 font-bold">{formatNumber(s.totalSuppliedLitres, 2)} L</td>
                  <td className="py-2.5 pr-3">
                    {s.avgFlowRateLpm !== null ? `${formatNumber(s.avgFlowRateLpm, 2)}` : '--'} /{' '}
                    {s.maxFlowRateLpm !== null ? `${formatNumber(s.maxFlowRateLpm, 2)} L/m` : '--'}
                  </td>
                  <td className="py-2.5 pr-3">{s.durationSec !== null ? formatDuration(s.durationSec) : '--'}</td>
                  <td className="py-2.5 pr-3 font-mono">{formatIstDateTime(s.queuedAt)}</td>
                  <td className="py-2.5">
                    {canOperate && ['QUEUED', 'STARTING', 'ACTIVE'].includes(s.status) && (
                      <button
                        onClick={() => abortSession(s._id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#EF4444]/20 text-[#FCA5A5] border border-[#EF4444]/40 hover:bg-[#EF4444]/30"
                      >
                        <StopCircle className="w-3.5 h-3.5" /> Abort
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

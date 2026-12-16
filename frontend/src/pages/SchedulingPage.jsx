import React, { useEffect, useState } from 'react';
import { CalendarClock, Plus, Trash2 } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/common/StatusBadge';
import { EmptyDataState } from '../components/common/EmptyDataState';
import { formatIstDateTime } from '../utils/formatters';

export function SchedulingPage() {
  const { user } = useAuth();
  const [schedules, setSchedules] = useState([]);
  const [form, setForm] = useState({
    name: '',
    industryCode: 'IND-1',
    frequency: 'DAILY',
    startTimeIst: '06:00',
    dayOfMonth: 1,
    targetLevelPct: 85,
    maxRuntimeSec: 600,
    priority: 1
  });
  const [notice, setNotice] = useState('');

  const canOperate = ['admin', 'operator'].includes(user?.role);

  async function load() {
    const { data } = await api.get('/schedules');
    setSchedules(data.schedules || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function createSchedule(e) {
    e.preventDefault();
    setNotice('');
    try {
      await api.post('/schedules', {
        ...form,
        dayOfMonth: form.frequency === 'MONTHLY' ? Number(form.dayOfMonth) : null,
        targetLevelPct: Number(form.targetLevelPct),
        maxRuntimeSec: Number(form.maxRuntimeSec),
        priority: Number(form.priority)
      });
      setForm({ ...form, name: '' });
      setNotice('Schedule created.');
      load();
    } catch (err) {
      setNotice(getApiErrorMessage(err));
    }
  }

  async function toggleSchedule(s) {
    await api.patch(`/schedules/${s._id}`, { enabled: !s.enabled });
    load();
  }

  async function deleteSchedule(id) {
    await api.delete(`/schedules/${id}`);
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#E2E8F0]">Automatic Sequential Scheduling</h2>
        <p className="text-xs text-slate-400">
          Daily and monthly industry schedules executed sequentially by priority in Asia/Kolkata (IST).
        </p>
      </div>

      {notice && <div className="p-3 rounded-lg bg-[#172536] border border-[#06B6D4]/40 text-xs">{notice}</div>}

      {canOperate && (
        <form
          onSubmit={createSchedule}
          className="bg-[#172536] border border-[#22344A] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs"
        >
          <div>
            <label className="text-slate-400 block mb-1">Schedule Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Morning Industry 1 Fill"
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A]"
            />
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Industry</label>
            <select
              value={form.industryCode}
              onChange={(e) => setForm({ ...form, industryCode: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A]"
            >
              <option value="IND-1">Industry 1 (T2 / V-01)</option>
              <option value="IND-2">Industry 2 (T3 / V-02)</option>
            </select>
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Frequency</label>
            <select
              value={form.frequency}
              onChange={(e) => setForm({ ...form, frequency: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A]"
            >
              <option value="DAILY">Daily</option>
              <option value="MONTHLY">Monthly</option>
            </select>
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Start Time (IST)</label>
            <input
              type="time"
              required
              value={form.startTimeIst}
              onChange={(e) => setForm({ ...form, startTimeIst: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A]"
            />
          </div>
          {form.frequency === 'MONTHLY' && (
            <div>
              <label className="text-slate-400 block mb-1">Day of Month (1-31)</label>
              <input
                type="number"
                min="1"
                max="31"
                value={form.dayOfMonth}
                onChange={(e) => setForm({ ...form, dayOfMonth: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A]"
              />
            </div>
          )}
          <div>
            <label className="text-slate-400 block mb-1">Target Level (%)</label>
            <input
              type="number"
              min="10"
              max="100"
              value={form.targetLevelPct}
              onChange={(e) => setForm({ ...form, targetLevelPct: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A]"
            />
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Max Runtime (sec)</label>
            <input
              type="number"
              min="30"
              max="7200"
              value={form.maxRuntimeSec}
              onChange={(e) => setForm({ ...form, maxRuntimeSec: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A]"
            />
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Priority (1-10)</label>
            <input
              type="number"
              min="1"
              max="10"
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A]"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-lg bg-[#2563EB] hover:bg-blue-600 text-white font-semibold"
            >
              <Plus className="w-4 h-4" /> Add Schedule
            </button>
          </div>
        </form>
      )}

      {schedules.length === 0 ? (
        <EmptyDataState title="NO SCHEDULES CONFIGURED" description="Create a daily or monthly schedule above." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {schedules.map((s) => (
            <div key={s._id} className="bg-[#172536] border border-[#22344A] rounded-xl p-4 space-y-3 text-xs">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-[#06B6D4]" />
                  <div>
                    <h3 className="text-sm font-bold text-[#E2E8F0]">{s.name}</h3>
                    <p className="text-slate-400">
                      {s.industryCode} ({s.valveId}) • {s.frequency} at {s.startTimeIst} IST
                      {s.frequency === 'MONTHLY' ? ` (Day ${s.dayOfMonth})` : ''}
                    </p>
                  </div>
                </div>
                <StatusBadge state={s.enabled ? 'ONLINE' : 'NO_DATA'} label={s.enabled ? 'ENABLED' : 'DISABLED'} />
              </div>

              <div className="flex flex-wrap gap-4 text-slate-300">
                <span>Target: {s.targetLevelPct}%</span>
                <span>Max Runtime: {s.maxRuntimeSec}s</span>
                <span>Priority: #{s.priority}</span>
                <span>Missed: {s.missedCount || 0}</span>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#22344A]">
                <span className="text-slate-400">
                  Last run: {s.lastRunAt ? formatIstDateTime(s.lastRunAt) : 'Never'} ({s.lastStatus})
                </span>
                {canOperate && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => toggleSchedule(s)}
                      className="px-2.5 py-1 rounded bg-[#0B1220] border border-[#22344A] hover:border-[#2563EB]"
                    >
                      {s.enabled ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      onClick={() => deleteSchedule(s._id)}
                      className="p-1.5 rounded text-slate-400 hover:text-[#EF4444]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

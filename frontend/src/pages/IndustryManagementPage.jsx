import React, { useEffect, useState } from 'react';
import { Factory, Save } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLiveData } from '../context/LiveDataContext';
import { formatNumber } from '../utils/formatters';

export function IndustryManagementPage() {
  const { user } = useAuth();
  const { liveWater } = useLiveData();
  const [industries, setIndustries] = useState([]);
  const [edits, setEdits] = useState({});
  const [message, setMessage] = useState('');

  const canEdit = ['admin', 'operator'].includes(user?.role);

  async function load() {
    const { data } = await api.get('/industries');
    setIndustries(data.industries || []);
    const map = {};
    for (const ind of data.industries || []) {
      map[ind.industryCode] = {
        name: ind.name,
        dailyQuotaLitres: ind.dailyQuotaLitres ?? '',
        priority: ind.priority,
        contactPerson: ind.contactPerson || '',
        contactEmail: ind.contactEmail || ''
      };
    }
    setEdits(map);
  }

  useEffect(() => {
    load();
  }, []);

  async function saveIndustry(code) {
    setMessage('');
    try {
      const payload = {
        ...edits[code],
        dailyQuotaLitres: edits[code].dailyQuotaLitres === '' ? null : Number(edits[code].dailyQuotaLitres),
        priority: Number(edits[code].priority)
      };
      await api.patch(`/industries/${code}`, payload);
      setMessage(`Updated ${code} configuration.`);
      await load();
    } catch (err) {
      setMessage(getApiErrorMessage(err));
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#E2E8F0]">Industry Management</h2>
        <p className="text-xs text-slate-400">Manage connected industrial consumers, quotas, and priority</p>
      </div>

      {message && (
        <div className="p-3 rounded-lg bg-[#172536] border border-[#06B6D4]/40 text-xs text-[#E2E8F0]">{message}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {industries.map((ind) => {
          const form = edits[ind.industryCode] || {};
          const todaySupplied = liveWater?.today?.[ind.industryCode]?.suppliedLitres ?? null;

          return (
            <div key={ind.industryCode} className="bg-[#172536] border border-[#22344A] rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Factory className="w-5 h-5 text-[#06B6D4]" />
                  <div>
                    <h3 className="text-base font-bold text-[#E2E8F0]">{ind.name}</h3>
                    <p className="text-xs text-slate-400">
                      {ind.industryCode} • Tank {ind.tankId} • {ind.pipelineId} • Valve {ind.valveId} • {ind.flowSensorId}
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded bg-[#0B1220] border border-[#22344A] text-xs font-mono">
                  Priority #{ind.priority}
                </span>
              </div>

              <div className="p-3 rounded-lg bg-[#0B1220]/70 border border-[#22344A] flex justify-between text-xs">
                <span className="text-slate-400">Supplied Today (Actual):</span>
                <span className="font-bold text-[#06B6D4]">
                  {todaySupplied !== null ? `${formatNumber(todaySupplied, 2)} L` : 'NO DATA AVAILABLE'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-slate-400 block mb-1">Industry Name</label>
                  <input
                    disabled={!canEdit}
                    value={form.name || ''}
                    onChange={(e) =>
                      setEdits({ ...edits, [ind.industryCode]: { ...form, name: e.target.value } })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A] text-[#E2E8F0]"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Daily Quota (Litres)</label>
                  <input
                    type="number"
                    disabled={!canEdit}
                    value={form.dailyQuotaLitres ?? ''}
                    placeholder="Unconfigured"
                    onChange={(e) =>
                      setEdits({ ...edits, [ind.industryCode]: { ...form, dailyQuotaLitres: e.target.value } })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A] text-[#E2E8F0]"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Priority (1 = Highest)</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    disabled={!canEdit}
                    value={form.priority ?? 1}
                    onChange={(e) =>
                      setEdits({ ...edits, [ind.industryCode]: { ...form, priority: e.target.value } })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A] text-[#E2E8F0]"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Contact Email</label>
                  <input
                    disabled={!canEdit}
                    value={form.contactEmail || ''}
                    onChange={(e) =>
                      setEdits({ ...edits, [ind.industryCode]: { ...form, contactEmail: e.target.value } })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A] text-[#E2E8F0]"
                  />
                </div>
              </div>

              {canEdit && (
                <button
                  onClick={() => saveIndustry(ind.industryCode)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-600 text-xs font-semibold text-white"
                >
                  <Save className="w-3.5 h-3.5" /> Save Changes
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

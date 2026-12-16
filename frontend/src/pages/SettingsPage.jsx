import React, { useEffect, useState } from 'react';
import { Download, Save } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';

export function SettingsPage() {
  const { user } = useAuth();
  const [settings, setSettings] = useState([]);
  const [values, setValues] = useState({});
  const [notice, setNotice] = useState('');

  const isAdmin = user?.role === 'admin';

  async function load() {
    const { data } = await api.get('/settings');
    setSettings(data.settings || []);
    const map = {};
    for (const s of data.settings || []) {
      map[s.key] = Array.isArray(s.value) ? s.value.join(', ') : String(s.value);
    }
    setValues(map);
  }

  useEffect(() => {
    load();
  }, []);

  async function saveSetting(s) {
    setNotice('');
    try {
      let parsedValue = values[s.key];
      if (typeof s.value === 'boolean') {
        parsedValue = parsedValue === 'true';
      } else if (typeof s.value === 'number') {
        parsedValue = Number(parsedValue);
      } else if (Array.isArray(s.value)) {
        parsedValue = parsedValue
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean);
      }
      await api.put('/settings', { key: s.key, value: parsedValue });
      setNotice(`Saved setting ${s.key}.`);
      load();
    } catch (err) {
      setNotice(getApiErrorMessage(err));
    }
  }

  async function downloadBackup() {
    const { data } = await api.get('/backup/export');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aquamonitor_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#E2E8F0]">System Settings &amp; Database Backup</h2>
          <p className="text-xs text-slate-400">
            Configure hardware freshness thresholds, safety interlocks, and export MongoDB backup snapshots
          </p>
        </div>

        {isAdmin && (
          <button
            onClick={downloadBackup}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-600 text-xs font-semibold text-white"
          >
            <Download className="w-4 h-4" /> Export JSON Backup
          </button>
        )}
      </div>

      {notice && <div className="p-3 rounded-lg bg-[#172536] border border-[#06B6D4]/40 text-xs">{notice}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {settings.map((s) => (
          <div key={s.key} className="bg-[#172536] border border-[#22344A] rounded-xl p-4 space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <span className="font-mono font-bold text-[#06B6D4]">{s.key}</span>
              <span className="text-[10px] uppercase text-slate-400">{s.category}</span>
            </div>
            <p className="text-slate-400">{s.description}</p>
            <div className="flex gap-2 pt-1">
              <input
                disabled={!isAdmin}
                value={values[s.key] ?? ''}
                onChange={(e) => setValues({ ...values, [s.key]: e.target.value })}
                className="flex-1 px-3 py-1.5 rounded-lg bg-[#0B1220] border border-[#22344A]"
              />
              {isAdmin && (
                <button
                  onClick={() => saveSetting(s)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-600 text-white font-semibold"
                >
                  <Save className="w-3.5 h-3.5" /> Save
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

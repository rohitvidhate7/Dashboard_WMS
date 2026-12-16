import React, { useEffect, useState } from 'react';
import { Plus, Wrench } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/common/StatusBadge';
import { EmptyDataState } from '../components/common/EmptyDataState';
import { formatIstDateTime } from '../utils/formatters';

export function MaintenancePage() {
  const { user } = useAuth();
  const [records, setRecords] = useState([]);
  const [form, setForm] = useState({
    assetType: 'PUMP',
    assetId: 'PUMP-01',
    title: '',
    maintenanceType: 'PREVENTIVE',
    scheduledDate: new Date().toISOString().slice(0, 10),
    performedBy: '',
    notes: ''
  });
  const [notice, setNotice] = useState('');

  const canOperate = ['admin', 'operator'].includes(user?.role);

  async function load() {
    const { data } = await api.get('/maintenance');
    setRecords(data.records || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function addRecord(e) {
    e.preventDefault();
    setNotice('');
    try {
      await api.post('/maintenance', form);
      setForm({ ...form, title: '', notes: '' });
      setNotice('Maintenance log saved.');
      load();
    } catch (err) {
      setNotice(getApiErrorMessage(err));
    }
  }

  async function markCompleted(id) {
    await api.patch(`/maintenance/${id}`, { status: 'COMPLETED' });
    load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#E2E8F0]">Maintenance Management</h2>
        <p className="text-xs text-slate-400">
          Track pump, solenoid valve, sensor, controller, and tank calibration/service records
        </p>
      </div>

      {notice && <div className="p-3 rounded-lg bg-[#172536] border border-[#06B6D4]/40 text-xs">{notice}</div>}

      {canOperate && (
        <form
          onSubmit={addRecord}
          className="bg-[#172536] border border-[#22344A] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs"
        >
          <div>
            <label className="text-slate-400 block mb-1">Asset Type</label>
            <select
              value={form.assetType}
              onChange={(e) => setForm({ ...form, assetType: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A]"
            >
              <option value="PUMP">Pump</option>
              <option value="VALVE">Valve</option>
              <option value="SENSOR">Sensor</option>
              <option value="CONTROLLER">Controller</option>
              <option value="TANK">Tank</option>
            </select>
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Asset ID</label>
            <input
              required
              value={form.assetId}
              onChange={(e) => setForm({ ...form, assetId: e.target.value })}
              placeholder="PUMP-01 / V-01 / FS-01"
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A]"
            />
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Maintenance Type</label>
            <select
              value={form.maintenanceType}
              onChange={(e) => setForm({ ...form, maintenanceType: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A]"
            >
              <option value="PREVENTIVE">Preventive</option>
              <option value="CORRECTIVE">Corrective</option>
              <option value="CALIBRATION">Calibration</option>
              <option value="INSPECTION">Inspection</option>
            </select>
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Scheduled Date</label>
            <input
              type="date"
              required
              value={form.scheduledDate}
              onChange={(e) => setForm({ ...form, scheduledDate: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-slate-400 block mb-1">Task Title</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Inspect contactor & clean YF-S201 impeller"
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A]"
            />
          </div>
          <div>
            <label className="text-slate-400 block mb-1">Technician / Performed By</label>
            <input
              value={form.performedBy}
              onChange={(e) => setForm({ ...form, performedBy: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A]"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-lg bg-[#2563EB] hover:bg-blue-600 text-white font-semibold"
            >
              <Plus className="w-4 h-4" /> Log Task
            </button>
          </div>
        </form>
      )}

      {records.length === 0 ? (
        <EmptyDataState title="NO MAINTENANCE RECORDS" description="Log preventive maintenance or calibration tasks above." />
      ) : (
        <div className="space-y-3">
          {records.map((r) => (
            <div
              key={r._id}
              className="bg-[#172536] border border-[#22344A] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-start gap-3">
                <Wrench className="w-4 h-4 text-[#06B6D4] mt-0.5" />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[#06B6D4]">{r.assetId}</span>
                    <span className="font-bold text-[#E2E8F0]">{r.title}</span>
                    <StatusBadge state={r.status === 'COMPLETED' ? 'COMPLETED' : 'PENDING'} label={r.status} />
                  </div>
                  <p className="text-slate-400 mt-1">
                    {r.maintenanceType} • Scheduled: {formatIstDateTime(r.scheduledDate)}
                    {r.performedBy ? ` • By: ${r.performedBy}` : ''}
                  </p>
                </div>
              </div>
              {canOperate && r.status !== 'COMPLETED' && (
                <button
                  onClick={() => markCompleted(r._id)}
                  className="px-3 py-1.5 rounded-lg bg-[#15803D] hover:bg-green-700 text-white font-semibold shrink-0"
                >
                  Mark Completed
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

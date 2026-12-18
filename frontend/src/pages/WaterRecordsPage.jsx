import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { api } from '../api/client';
import { EmptyDataState } from '../components/common/EmptyDataState';
import { formatIstDateTime, formatNumber } from '../utils/formatters';

export function WaterRecordsPage() {
  const [records, setRecords] = useState([]);
  const [industryFilter, setIndustryFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (industryFilter) params.set('industryCode', industryFilter);
      if (dateFilter) params.set('istDate', dateFilter);
      const { data } = await api.get(`/water/records?${params.toString()}`);
      setRecords(data.records || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [industryFilter, dateFilter]);

  function exportCsv() {
    const header = 'IST Date,Recorded At (IST),Industry,Pipeline,Sensor,Pulses,K,Flow (L/min),Supplied (L),Consumed (L),Sequence\n';
    const lines = records.map((r) =>
      [
        r.istDate,
        formatIstDateTime(r.recordedAt),
        r.industryCode,
        r.pipelineId,
        r.sensorId,
        r.pulseCountDelta,
        r.kFactorUsed,
        r.flowRateLpm,
        r.suppliedLitres,
        r.consumedLitres ?? '',
        r.sequenceId
      ].join(',')
    );
    const blob = new Blob([header + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aquamonitor_water_records.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#E2E8F0]">Water Records Ledger</h2>
          <p className="text-xs text-slate-400">
            Duplicate-protected historical records from calibrated YF-S201 sensors (UTC stored, IST displayed)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={industryFilter}
            onChange={(e) => setIndustryFilter(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#172536] border border-[#22344A]"
          >
            <option value="">All Industries</option>
            <option value="IND-1">Industry 1 (FS-01)</option>
            <option value="IND-2">Industry 2 (FS-02)</option>
          </select>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#172536] border border-[#22344A]"
          />
          <button
            disabled={records.length === 0}
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-600 disabled:opacity-40 text-white font-semibold"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-xs text-slate-400">Loading water records...</p>
      ) : records.length === 0 ? (
        <EmptyDataState
          title="No actual records available for this period."
          description="Records appear automatically when calibrated flow sensors report positive pulse counts from STM32."
        />
      ) : (
        <div className="bg-[#172536] border border-[#22344A] rounded-xl p-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-xs text-left">
            <thead className="text-slate-400 border-b border-[#22344A]">
              <tr>
                <th className="py-2 pr-3">Timestamp (IST)</th>
                <th className="py-2 pr-3">Industry</th>
                <th className="py-2 pr-3">Sensor</th>
                <th className="py-2 pr-3">Pulses (N)</th>
                <th className="py-2 pr-3">K Factor</th>
                <th className="py-2 pr-3">Flow (L/min)</th>
                <th className="py-2 pr-3">Supplied (L)</th>
                <th className="py-2 pr-3">Consumed (L)</th>
                <th className="py-2">Seq #</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#22344A]/60">
              {records.map((r) => (
                <tr key={r._id}>
                  <td className="py-2 pr-3 font-mono">{formatIstDateTime(r.recordedAt)}</td>
                  <td className="py-2 pr-3">{r.industryCode}</td>
                  <td className="py-2 pr-3 font-mono text-[#06B6D4]">{r.sensorId}</td>
                  <td className="py-2 pr-3 font-mono">{r.pulseCountDelta}</td>
                  <td className="py-2 pr-3 font-mono">{r.kFactorUsed}</td>
                  <td className="py-2 pr-3 font-semibold">{formatNumber(r.flowRateLpm, 2)}</td>
                  <td className="py-2 pr-3 font-bold text-[#06B6D4]">{formatNumber(r.suppliedLitres, 3)}</td>
                  <td className="py-2 pr-3">
                    {r.consumedLitres !== null ? formatNumber(r.consumedLitres, 3) : 'Tank unconfigured'}
                  </td>
                  <td className="py-2 font-mono text-slate-400">#{r.sequenceId}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { FileDown, FileSpreadsheet } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { api } from '../api/client';
import { EmptyDataState } from '../components/common/EmptyDataState';
import { formatIstDateTime, formatNumber } from '../utils/formatters';

export function ReportsExportsPage() {
  const [from, setFrom] = useState(() => new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10));
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);

  async function fetchSummary() {
    setLoading(true);
    try {
      const { data } = await api.get(
        `/reports/summary?from=${encodeURIComponent(`${from}T00:00:00.000Z`)}&to=${encodeURIComponent(`${to}T23:59:59.999Z`)}`
      );
      setSummary(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchSummary();
  }, []);

  const waterRecords = summary?.waterRecords || [];
  const sessions = summary?.sessions || [];
  const alerts = summary?.alerts || [];
  const hasAnyData = waterRecords.length > 0 || sessions.length > 0 || alerts.length > 0;

  function exportPdf() {
    if (!hasAnyData) return;
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text('AquaMonitor – Real Hardware Water Management Report', 14, 16);
    doc.setFontSize(10);
    doc.text(`Range: ${from} to ${to} | Generated (IST): ${formatIstDateTime(new Date())}`, 14, 23);

    autoTable(doc, {
      startY: 30,
      head: [['IST Time', 'Industry', 'Sensor', 'Flow (L/m)', 'Supplied (L)', 'Consumed (L)']],
      body:
        waterRecords.length > 0
          ? waterRecords.slice(0, 100).map((r) => [
              formatIstDateTime(r.recordedAt),
              r.industryCode,
              r.sensorId,
              formatNumber(r.flowRateLpm, 2),
              formatNumber(r.suppliedLitres, 3),
              r.consumedLitres !== null ? formatNumber(r.consumedLitres, 3) : 'N/A'
            ])
          : [['No actual water records available for this period.', '', '', '', '', '']]
    });

    doc.save(`aquamonitor_report_${from}_to_${to}.pdf`);
  }

  function exportExcel() {
    if (!hasAnyData) return;
    const wb = XLSX.utils.book_new();
    const waterSheet = XLSX.utils.json_to_sheet(
      waterRecords.map((r) => ({
        Timestamp_IST: formatIstDateTime(r.recordedAt),
        Industry: r.industryCode,
        Pipeline: r.pipelineId,
        Sensor: r.sensorId,
        Pulses: r.pulseCountDelta,
        K_Factor: r.kFactorUsed,
        Flow_Lpm: r.flowRateLpm,
        Supplied_L: r.suppliedLitres,
        Consumed_L: r.consumedLitres ?? ''
      }))
    );
    const alertSheet = XLSX.utils.json_to_sheet(
      alerts.map((a) => ({
        Triggered_IST: formatIstDateTime(a.triggeredAt),
        Severity: a.severity,
        Type: a.alertType,
        Source: a.sourceId,
        Status: a.status,
        Message: a.message
      }))
    );
    XLSX.utils.book_append_sheet(wb, waterSheet, 'WaterRecords');
    XLSX.utils.book_append_sheet(wb, alertSheet, 'Alerts');
    XLSX.writeFile(wb, `aquamonitor_report_${from}_to_${to}.xlsx`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#E2E8F0]">Reports &amp; Exports (PDF / Excel)</h2>
          <p className="text-xs text-slate-400">
            Generated strictly from actual saved MongoDB telemetry, sessions, and alert logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#172536] border border-[#22344A]"
          />
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#172536] border border-[#22344A]"
          />
          <button
            onClick={fetchSummary}
            className="px-3 py-2 rounded-lg bg-[#172536] border border-[#22344A] hover:border-[#2563EB] font-semibold"
          >
            Load Period
          </button>
          <button
            disabled={!hasAnyData}
            onClick={exportPdf}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-600 disabled:opacity-40 text-white font-semibold"
          >
            <FileDown className="w-4 h-4" /> PDF
          </button>
          <button
            disabled={!hasAnyData}
            onClick={exportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#15803D] hover:bg-green-700 disabled:opacity-40 text-white font-semibold"
          >
            <FileSpreadsheet className="w-4 h-4" /> Excel
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-xs text-slate-400">Querying database records...</p>
      ) : !hasAnyData ? (
        <EmptyDataState
          title="No actual records available for this period."
          description="AquaMonitor never generates synthetic reports. Connect STM32/ESP8266 and record live water deliveries first."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="bg-[#172536] border border-[#22344A] rounded-xl p-4">
            <p className="text-slate-400">Water Records</p>
            <p className="text-2xl font-bold mt-1">{waterRecords.length}</p>
          </div>
          <div className="bg-[#172536] border border-[#22344A] rounded-xl p-4">
            <p className="text-slate-400">Filling Sessions</p>
            <p className="text-2xl font-bold mt-1">{sessions.length}</p>
          </div>
          <div className="bg-[#172536] border border-[#22344A] rounded-xl p-4">
            <p className="text-slate-400">Alerts Logged</p>
            <p className="text-2xl font-bold mt-1">{alerts.length}</p>
          </div>
        </div>
      )}
    </div>
  );
}

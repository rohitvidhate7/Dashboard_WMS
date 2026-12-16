import React, { useEffect, useState } from 'react';
import { BellRing, Check, CheckCheck } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLiveData } from '../context/LiveDataContext';
import { StatusBadge } from '../components/common/StatusBadge';
import { EmptyDataState } from '../components/common/EmptyDataState';
import { formatIstDateTime } from '../utils/formatters';

export function AlertsPage() {
  const { user } = useAuth();
  const { refreshAll } = useLiveData();
  const [alerts, setAlerts] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');

  const canOperate = ['admin', 'operator'].includes(user?.role);

  async function load() {
    const params = new URLSearchParams();
    if (statusFilter) params.set('status', statusFilter);
    if (severityFilter) params.set('severity', severityFilter);
    const { data } = await api.get(`/alerts?${params.toString()}`);
    setAlerts(data.alerts || []);
  }

  useEffect(() => {
    load();
  }, [statusFilter, severityFilter]);

  async function ackAlert(id) {
    await api.post(`/alerts/${id}/acknowledge`);
    load();
    refreshAll();
  }

  async function resolveAlert(id) {
    await api.post(`/alerts/${id}/resolve`, { resolutionNote: 'Resolved from dashboard' });
    load();
    refreshAll();
  }

  function enableBrowserNotifications() {
    if (typeof Notification !== 'undefined') {
      Notification.requestPermission();
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#E2E8F0]">Alerts &amp; Notifications</h2>
          <p className="text-xs text-slate-400">
            Real-time hardware faults, dry-run/overcurrent, leakage, offline &amp; schedule alerts
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            onClick={enableBrowserNotifications}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#172536] border border-[#22344A] hover:border-[#06B6D4]"
          >
            <BellRing className="w-3.5 h-3.5 text-[#06B6D4]" /> Enable Browser Alerts
          </button>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#172536] border border-[#22344A]"
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="ACKNOWLEDGED">Acknowledged</option>
            <option value="RESOLVED">Resolved</option>
          </select>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#172536] border border-[#22344A]"
          >
            <option value="">All Severities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>
        </div>
      </div>

      {alerts.length === 0 ? (
        <EmptyDataState title="NO ALERTS MATCHING FILTER" description="System alerts appear here when triggered by live telemetry or offline monitors." />
      ) : (
        <div className="space-y-3">
          {alerts.map((a) => (
            <div
              key={a._id}
              className="bg-[#172536] border border-[#22344A] rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <StatusBadge state={a.severity} />
                  <StatusBadge state={a.status} />
                  <span className="text-xs font-mono text-[#06B6D4]">{a.alertType}</span>
                  <span className="text-xs text-slate-400">Source: {a.sourceId}</span>
                </div>
                <p className="text-sm font-semibold text-[#E2E8F0]">{a.message}</p>
                <p className="text-[11px] text-slate-400">
                  Triggered: {formatIstDateTime(a.triggeredAt)}
                  {a.acknowledgedAt ? ` • Ack: ${formatIstDateTime(a.acknowledgedAt)}` : ''}
                  {a.resolvedAt ? ` • Resolved: ${formatIstDateTime(a.resolvedAt)}` : ''}
                </p>
              </div>

              {canOperate && a.status !== 'RESOLVED' && (
                <div className="flex items-center gap-2 shrink-0 text-xs">
                  {a.status === 'ACTIVE' && (
                    <button
                      onClick={() => ackAlert(a._id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B1220] border border-[#22344A] hover:border-[#06B6D4]"
                    >
                      <Check className="w-3.5 h-3.5" /> Acknowledge
                    </button>
                  )}
                  <button
                    onClick={() => resolveAlert(a._id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#15803D] hover:bg-green-700 text-white font-semibold"
                  >
                    <CheckCheck className="w-3.5 h-3.5" /> Resolve
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

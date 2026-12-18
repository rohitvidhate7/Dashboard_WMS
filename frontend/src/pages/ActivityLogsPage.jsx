import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { EmptyDataState } from '../components/common/EmptyDataState';
import { formatIstDateTime } from '../utils/formatters';

export function ActivityLogsPage() {
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    api
      .get('/activity-logs?limit=200')
      .then((res) => setLogs(res.data.logs || []))
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#E2E8F0]">System &amp; User Activity Logs</h2>
        <p className="text-xs text-slate-400">Immutable audit trail of logins, configurations, calibrations, and commands</p>
      </div>

      {logs.length === 0 ? (
        <EmptyDataState title="NO ACTIVITY LOGS" description="User and system actions are recorded here automatically." />
      ) : (
        <div className="bg-[#172536] border border-[#22344A] rounded-xl p-4 overflow-x-auto">
          <table className="w-full min-w-[680px] text-xs text-left">
            <thead className="text-slate-400 border-b border-[#22344A]">
              <tr>
                <th className="py-2 pr-3">Timestamp (IST)</th>
                <th className="py-2 pr-3">Actor</th>
                <th className="py-2 pr-3">Role</th>
                <th className="py-2 pr-3">Action</th>
                <th className="py-2 pr-3">Resource</th>
                <th className="py-2">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#22344A]/60">
              {logs.map((l) => (
                <tr key={l._id}>
                  <td className="py-2 pr-3 font-mono">{formatIstDateTime(l.createdAt)}</td>
                  <td className="py-2 pr-3">{l.actorEmail}</td>
                  <td className="py-2 pr-3 uppercase text-[#06B6D4]">{l.actorRole}</td>
                  <td className="py-2 pr-3 font-semibold">{l.action}</td>
                  <td className="py-2 pr-3 font-mono">
                    {l.resourceType} {l.resourceId ? `#${l.resourceId}` : ''}
                  </td>
                  <td className="py-2 text-slate-400 font-mono truncate max-w-xs">
                    {JSON.stringify(l.details || {})}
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

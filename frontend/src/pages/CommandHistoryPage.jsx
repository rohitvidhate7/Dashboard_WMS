import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { StatusBadge } from '../components/common/StatusBadge';
import { EmptyDataState } from '../components/common/EmptyDataState';
import { formatIstDateTime } from '../utils/formatters';

export function CommandHistoryPage() {
  const [commands, setCommands] = useState([]);

  useEffect(() => {
    api
      .get('/control/commands?limit=150')
      .then((res) => setCommands(res.data.commands || []))
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#E2E8F0]">Hardware Command History &amp; Acknowledgements</h2>
        <p className="text-xs text-slate-400">
          Audit trail of every command lifecycle: PENDING → SENT → ACKNOWLEDGED → EXECUTED (or REJECTED/EXPIRED)
        </p>
      </div>

      {commands.length === 0 ? (
        <EmptyDataState title="NO COMMANDS ISSUED" description="Pump and valve commands appear here once issued to online hardware." />
      ) : (
        <div className="bg-[#172536] border border-[#22344A] rounded-xl p-4 overflow-x-auto">
          <table className="w-full min-w-[700px] text-xs text-left">
            <thead className="text-slate-400 border-b border-[#22344A]">
              <tr>
                <th className="py-2 pr-3">Requested (IST)</th>
                <th className="py-2 pr-3">Command</th>
                <th className="py-2 pr-3">Target</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Feedback</th>
                <th className="py-2 pr-3">Operator</th>
                <th className="py-2">Executed / Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#22344A]/60">
              {commands.map((c) => (
                <tr key={c._id}>
                  <td className="py-2.5 pr-3 font-mono">{formatIstDateTime(c.requestedAt)}</td>
                  <td className="py-2.5 pr-3 font-semibold text-[#06B6D4]">{c.commandType}</td>
                  <td className="py-2.5 pr-3 font-mono">{c.targetId}</td>
                  <td className="py-2.5 pr-3">
                    <StatusBadge state={c.status} />
                  </td>
                  <td className="py-2.5 pr-3">
                    {c.feedbackVerified ? 'Physically Verified' : 'Ack / Unverified'}
                  </td>
                  <td className="py-2.5 pr-3">{c.requestedBy?.email || 'System'}</td>
                  <td className="py-2.5 text-slate-300">
                    {c.executedAt
                      ? formatIstDateTime(c.executedAt)
                      : c.rejectionReason || c.safetyCheckNote}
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

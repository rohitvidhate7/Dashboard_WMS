import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useLiveData } from '../context/LiveDataContext';
import { PipelineCard } from '../components/pipelines/PipelineCard';
import { EmptyDataState } from '../components/common/EmptyDataState';
import { formatIstDateTime } from '../utils/formatters';

export function PipelineMonitoringPage() {
  const { latestData, liveWater } = useLiveData();
  const [valveLogs, setValveLogs] = useState([]);

  useEffect(() => {
    api
      .get('/control/valve-logs?limit=30')
      .then((res) => setValveLogs(res.data.logs || []))
      .catch(() => {});
  }, [latestData?.latestReading?._id]);

  const connectivity = latestData?.connectivity || { online: false };
  const device = latestData?.device || null;
  const reading = latestData?.latestReading || null;
  const sensorStates = latestData?.sensorStates || {};

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#E2E8F0]">Pipeline Monitoring</h2>
        <p className="text-xs text-slate-400">
          Independent pipeline flow diagnostics, valve feedback, and sequential lock monitoring
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <PipelineCard
          pipelineId="PIPELINE-1"
          industryLabel="Industry 1 (T2)"
          valveId="V-01"
          sensorId="FS-01"
          valveOpen={connectivity.online ? device?.reportedState?.valve1Open : null}
          valveVerified={Boolean(device?.reportedState?.valve1FeedbackVerified)}
          flowReading={reading?.flows?.FS01 || null}
          sensorState={sensorStates['FS-01']}
          todaySuppliedLitres={liveWater?.today?.['IND-1']?.suppliedLitres ?? null}
          lastUpdated={reading?.receivedAt}
        />
        <PipelineCard
          pipelineId="PIPELINE-2"
          industryLabel="Industry 2 (T3)"
          valveId="V-02"
          sensorId="FS-02"
          valveOpen={connectivity.online ? device?.reportedState?.valve2Open : null}
          valveVerified={Boolean(device?.reportedState?.valve2FeedbackVerified)}
          flowReading={reading?.flows?.FS02 || null}
          sensorState={sensorStates['FS-02']}
          todaySuppliedLitres={liveWater?.today?.['IND-2']?.suppliedLitres ?? null}
          lastUpdated={reading?.receivedAt}
        />
      </div>

      <div className="bg-[#172536] border border-[#22344A] rounded-xl p-5">
        <h3 className="text-sm font-semibold text-[#E2E8F0] mb-3">Recent Valve & Pipeline Events</h3>
        {valveLogs.length === 0 ? (
          <EmptyDataState title="NO VALVE EVENTS LOGGED" description="No hardware valve state transitions recorded yet." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-xs text-left">
              <thead className="text-slate-400 border-b border-[#22344A]">
                <tr>
                  <th className="py-2 pr-3">Time (IST)</th>
                  <th className="py-2 pr-3">Valve</th>
                  <th className="py-2 pr-3">Pipeline</th>
                  <th className="py-2 pr-3">Event</th>
                  <th className="py-2 pr-3">Feedback</th>
                  <th className="py-2">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#22344A]/60">
                {valveLogs.map((log) => (
                  <tr key={log._id}>
                    <td className="py-2 pr-3 font-mono">{formatIstDateTime(log.occurredAt)}</td>
                    <td className="py-2 pr-3 font-mono text-[#06B6D4]">{log.valveId}</td>
                    <td className="py-2 pr-3">{log.pipelineId}</td>
                    <td className="py-2 pr-3 font-semibold">{log.eventType}</td>
                    <td className="py-2 pr-3">{log.feedbackVerified ? 'Verified' : 'Command Ack'}</td>
                    <td className="py-2 text-slate-400">{log.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

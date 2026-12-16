import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import { api } from '../api/client';
import { EmptyDataState } from '../components/common/EmptyDataState';
import { formatDuration, formatNumber } from '../utils/formatters';

export function AnalyticsPredictionPage() {
  const [analytics, setAnalytics] = useState(null);

  useEffect(() => {
    api
      .get('/water/analytics')
      .then((res) => setAnalytics(res.data))
      .catch(() => {});
  }, []);

  const days = analytics?.historicalDays || [];
  const prediction = analytics?.prediction;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#E2E8F0]">Analytics &amp; Demand Prediction</h2>
        <p className="text-xs text-slate-400">
          Supplied vs. consumed water balance and pump runtime from verified MongoDB records.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#172536] border border-[#22344A] rounded-xl p-4">
          <p className="text-xs text-slate-400">Recorded Historical Days</p>
          <p className="text-2xl font-bold text-[#E2E8F0] mt-1">{days.length}</p>
        </div>
        <div className="bg-[#172536] border border-[#22344A] rounded-xl p-4">
          <p className="text-xs text-slate-400">Verified Pump Runtime (All Time)</p>
          <p className="text-2xl font-bold text-[#06B6D4] mt-1">
            {analytics ? formatDuration(analytics.totalPumpRuntimeSec) : 'NO DATA'}
          </p>
        </div>
        <div className="bg-[#172536] border border-[#22344A] rounded-xl p-4">
          <p className="text-xs text-slate-400">Forecast Status</p>
          <p className="text-sm font-bold text-[#F59E0B] mt-2">
            {prediction?.available ? 'Forecast Unlocked (7+ Days)' : 'Awaiting 7 Days of Valid Data'}
          </p>
        </div>
      </div>

      <div className="bg-[#172536] border border-[#22344A] rounded-xl p-5">
        <h3 className="text-sm font-semibold mb-3">Water Balance: Supplied vs. Consumed (L)</h3>
        {days.length === 0 ? (
          <EmptyDataState
            title="No actual records available for this period."
            description="Historical analytics charts populate strictly from validated WaterRecords."
          />
        ) : (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={days}>
                <CartesianGrid strokeDasharray="3 3" stroke="#22344A" />
                <XAxis dataKey="istDate" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#111D2A', borderColor: '#22344A' }} />
                <Legend />
                <Bar dataKey="ind1Supplied" name="IND-1 Supplied" fill="#06B6D4" />
                <Bar dataKey="ind1Consumed" name="IND-1 Consumed" fill="#0284C7" />
                <Bar dataKey="ind2Supplied" name="IND-2 Supplied" fill="#22C55E" />
                <Bar dataKey="ind2Consumed" name="IND-2 Consumed" fill="#15803D" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="bg-[#172536] border border-[#F59E0B]/40 rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#F59E0B]" />
            <h3 className="text-sm font-semibold text-[#E2E8F0]">Water Demand Forecast</h3>
          </div>
          <span className="px-2.5 py-1 rounded bg-[#F59E0B]/15 border border-[#F59E0B]/40 text-[11px] font-bold text-[#FCD34D]">
            PREDICTED – NOT A REAL SENSOR MEASUREMENT
          </span>
        </div>

        {!prediction?.available ? (
          <p className="text-xs text-slate-300">
            {prediction?.reason || 'Predictions remain disabled until at least 7 distinct days of real hardware records exist.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {prediction.forecastDays.map((f) => (
              <div key={f.istDate} className="p-3 rounded-lg bg-[#0B1220] border border-[#22344A]">
                <p className="font-mono text-[#F59E0B]">{f.istDate} (Forecast)</p>
                <p className="mt-1">IND-1 Predicted: {formatNumber(f.predictedInd1Litres, 2)} L</p>
                <p>IND-2 Predicted: {formatNumber(f.predictedInd2Litres, 2)} L</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

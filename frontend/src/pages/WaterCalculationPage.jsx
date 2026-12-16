import React, { useEffect, useState } from 'react';
import { Calculator, Save } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLiveData } from '../context/LiveDataContext';
import { formatNumber } from '../utils/formatters';

export function WaterCalculationPage() {
  const { user } = useAuth();
  const { liveWater, latestData, refreshAll } = useLiveData();
  const [daily, setDaily] = useState([]);
  const [monthly, setMonthly] = useState([]);
  const [yearly, setYearly] = useState([]);
  const [kFactors, setKFactors] = useState({ 'FS-01': '', 'FS-02': '' });
  const [msg, setMsg] = useState('');

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    const sensors = latestData?.sensors || [];
    const next = { 'FS-01': '', 'FS-02': '' };
    for (const s of sensors) {
      if (s.sensorId === 'FS-01' || s.sensorId === 'FS-02') {
        next[s.sensorId] = s.calibration?.pulsesPerLitre ?? '';
      }
    }
    setKFactors(next);
  }, [latestData?.sensors?.length]);

  useEffect(() => {
    Promise.all([api.get('/water/daily'), api.get('/water/monthly'), api.get('/water/yearly')])
      .then(([d, m, y]) => {
        setDaily(d.data.records || []);
        setMonthly(m.data.records || []);
        setYearly(y.data.records || []);
      })
      .catch(() => {});
  }, [latestData?.latestReading?._id]);

  async function saveCalibration(sensorId) {
    setMsg('');
    try {
      const k = Number(kFactors[sensorId]);
      if (!k || k <= 0) {
        setMsg(`Enter a positive measured K-factor (pulses/L) for ${sensorId}.`);
        return;
      }
      await api.patch(`/sensors/${sensorId}`, {
        calibration: { isCalibrated: true, pulsesPerLitre: k }
      });
      setMsg(`Calibrated ${sensorId} at K = ${k} pulses/litre.`);
      refreshAll();
    } catch (err) {
      setMsg(getApiErrorMessage(err));
    }
  }

  const windows = [
    { key: 'min1', label: '1-Minute Window' },
    { key: 'min5', label: '5-Minute Window' },
    { key: 'min10', label: '10-Minute Window' },
    { key: 'min30', label: '30-Minute Window' },
    { key: 'min60', label: '60-Minute Window' }
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#E2E8F0]">Water Calculation & YF-S201 Calibration</h2>
        <p className="text-xs text-slate-400">
          Formulas: Q = (f / K) × 60 (L/min) and V = N / K (L). Independent K-factor per flow sensor; never assumes 450 without calibration.
        </p>
      </div>

      {msg && <div className="p-3 rounded-lg bg-[#172536] border border-[#06B6D4]/40 text-xs">{msg}</div>}

      {/* Independent Calibration Panel */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {['FS-01', 'FS-02'].map((sensorId) => {
          const sensorDoc = latestData?.sensors?.find((s) => s.sensorId === sensorId);
          return (
            <div key={sensorId} className="bg-[#172536] border border-[#22344A] rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-[#06B6D4]" />
                  <h3 className="text-sm font-semibold">{sensorId} Calibration</h3>
                </div>
                <span
                  className={`text-xs font-semibold ${
                    sensorDoc?.calibration?.isCalibrated ? 'text-[#22C55E]' : 'text-[#F59E0B]'
                  }`}
                >
                  {sensorDoc?.calibration?.isCalibrated ? 'CALIBRATED' : 'UNCALIBRATED'}
                </span>
              </div>
              <div className="flex gap-2 items-center">
                <input
                  type="number"
                  step="0.01"
                  disabled={!isAdmin}
                  value={kFactors[sensorId]}
                  placeholder="Measured pulses/litre (K)"
                  onChange={(e) => setKFactors({ ...kFactors, [sensorId]: e.target.value })}
                  className="flex-1 px-3 py-2 rounded-lg bg-[#0B1220] border border-[#22344A] text-xs"
                />
                {isAdmin && (
                  <button
                    onClick={() => saveCalibration(sensorId)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-600 text-xs font-semibold text-white"
                  >
                    <Save className="w-3.5 h-3.5" /> Calibrate
                  </button>
                )}
              </div>
              {!isAdmin && <p className="text-[11px] text-slate-400">Admin role required to update calibration K.</p>}
            </div>
          );
        })}
      </div>

      {/* Multi-window live totals */}
      <div className="bg-[#172536] border border-[#22344A] rounded-xl p-5">
        <h3 className="text-sm font-semibold mb-3">Rolling Window Calculations (From Calibrated Records)</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {windows.map((w) => {
            const winData = liveWater?.windows?.[w.key] || {};
            const i1 = winData['IND-1']?.suppliedLitres ?? null;
            const i2 = winData['IND-2']?.suppliedLitres ?? null;
            return (
              <div key={w.key} className="bg-[#0B1220]/80 border border-[#22344A] rounded-lg p-3 text-xs space-y-1.5">
                <p className="font-semibold text-[#06B6D4]">{w.label}</p>
                <div className="flex justify-between">
                  <span className="text-slate-400">IND-1:</span>
                  <span className="font-mono">{i1 !== null ? `${formatNumber(i1, 2)} L` : 'No records'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">IND-2:</span>
                  <span className="font-mono">{i2 !== null ? `${formatNumber(i2, 2)} L` : 'No records'}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Daily / Monthly / Yearly Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {[
          { title: 'Daily Totals (IST)', rows: daily },
          { title: 'Monthly Totals (IST)', rows: monthly },
          { title: 'Yearly Totals (IST)', rows: yearly }
        ].map((block) => (
          <div key={block.title} className="bg-[#172536] border border-[#22344A] rounded-xl p-4">
            <h3 className="text-sm font-semibold mb-3">{block.title}</h3>
            {block.rows.length === 0 ? (
              <p className="text-xs text-slate-400">No actual records available for this period.</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto text-xs">
                {block.rows.map((r, idx) => (
                  <div
                    key={`${r.period}-${r.industryCode}-${idx}`}
                    className="p-2.5 rounded bg-[#0B1220]/70 border border-[#22344A] flex justify-between"
                  >
                    <div>
                      <p className="font-mono font-semibold text-[#E2E8F0]">
                        {r.period} • {r.industryCode}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Avg {r.avgFlowRateLpm} L/m • Max {r.maxFlowRateLpm} L/m
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-[#06B6D4]">{formatNumber(r.suppliedLitres, 2)} L</p>
                      <p className="text-[11px] text-slate-400">Consumed: {formatNumber(r.consumedLitres, 2)} L</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

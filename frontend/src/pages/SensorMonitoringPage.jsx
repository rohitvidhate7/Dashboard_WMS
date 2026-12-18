import React, { useState } from 'react';
import { Cpu, Sliders } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLiveData } from '../context/LiveDataContext';
import { StatusBadge } from '../components/common/StatusBadge';
import { formatIstDateTime, formatNumber } from '../utils/formatters';

export function SensorMonitoringPage() {
  const { user } = useAuth();
  const { latestData, refreshAll } = useLiveData();
  const [editingSensor, setEditingSensor] = useState(null);
  const [form, setForm] = useState({});
  const [notice, setNotice] = useState('');

  const isAdmin = user?.role === 'admin';
  const sensors = latestData?.sensors || [];
  const reading = latestData?.latestReading || null;
  const sensorStates = latestData?.sensorStates || {};
  const connectivity = latestData?.connectivity || { online: false };

  function getLiveDisplay(sensorId) {
    if (!connectivity.online || !reading) return { val: 'NO DATA AVAILABLE', sub: '' };
    if (sensorId === 'LS-01') {
      const m = reading.tanks?.T1;
      return m?.valid
        ? { val: `${formatNumber(m.levelPct, 1)} %`, sub: `Distance: ${m.distanceCm ?? 'N/A'} cm` }
        : { val: 'SENSOR OFFLINE – NO VALID READING', sub: m?.errorCode || '' };
    }
    if (sensorId === 'LS-02') {
      const m = reading.tanks?.T2;
      return m?.valid
        ? { val: `${formatNumber(m.levelPct, 1)} %`, sub: `Distance: ${m.distanceCm ?? 'N/A'} cm` }
        : { val: 'SENSOR OFFLINE – NO VALID READING', sub: m?.errorCode || '' };
    }
    if (sensorId === 'LS-03') {
      const m = reading.tanks?.T3;
      return m?.valid
        ? { val: `${formatNumber(m.levelPct, 1)} %`, sub: `Distance: ${m.distanceCm ?? 'N/A'} cm` }
        : { val: 'SENSOR OFFLINE – NO VALID READING', sub: m?.errorCode || '' };
    }
    if (sensorId === 'FS-01') {
      const m = reading.flows?.FS01;
      return m?.valid
        ? { val: `${formatNumber(m.flowRateLpm, 2)} L/min`, sub: `Pulses: ${m.pulseCountDelta} (K=${m.kFactorUsed})` }
        : { val: 'SENSOR OFFLINE – NO VALID READING', sub: m?.errorCode || '' };
    }
    if (sensorId === 'FS-02') {
      const m = reading.flows?.FS02;
      return m?.valid
        ? { val: `${formatNumber(m.flowRateLpm, 2)} L/min`, sub: `Pulses: ${m.pulseCountDelta} (K=${m.kFactorUsed})` }
        : { val: 'SENSOR OFFLINE – NO VALID READING', sub: m?.errorCode || '' };
    }
    if (sensorId === 'CS-01') {
      const m = reading.current;
      return m?.valid
        ? { val: `${formatNumber(m.currentAmps, 2)} A`, sub: `ADC: ${m.adcRaw ?? 'N/A'} • Vout: ${m.measuredVoltageV ?? 'N/A'}V` }
        : { val: 'SENSOR OFFLINE – NO VALID READING', sub: m?.errorCode || '' };
    }
    return { val: 'NO DATA AVAILABLE', sub: '' };
  }

  function openEditor(s) {
    setEditingSensor(s);
    setForm({
      modelName: s.modelName || 'UNCONFIGURED',
      interfaceType: s.interfaceType || 'UNCONFIGURED',
      freshnessThresholdSec: s.freshnessThresholdSec || 20,
      ...(s.calibration || {})
    });
  }

  async function saveSensor(e) {
    e.preventDefault();
    setNotice('');
    try {
      const calibrationPayload = {
        isCalibrated: Boolean(form.isCalibrated),
        notes: form.notes || ''
      };
      if (editingSensor.category === 'level') {
        calibrationPayload.emptyDistanceCm = form.emptyDistanceCm === '' ? null : Number(form.emptyDistanceCm);
        calibrationPayload.fullDistanceCm = form.fullDistanceCm === '' ? null : Number(form.fullDistanceCm);
        calibrationPayload.offsetCm = Number(form.offsetCm || 0);
      } else if (editingSensor.category === 'flow') {
        calibrationPayload.pulsesPerLitre = form.pulsesPerLitre === '' ? null : Number(form.pulsesPerLitre);
      } else if (editingSensor.category === 'current') {
        calibrationPayload.acsModel = form.acsModel || 'UNCONFIGURED';
        calibrationPayload.vZeroVolts = form.vZeroVolts === '' ? null : Number(form.vZeroVolts);
        calibrationPayload.sensitivityVPerA = form.sensitivityVPerA === '' ? null : Number(form.sensitivityVPerA);
        calibrationPayload.voltageDividerRatio =
          form.voltageDividerRatio === '' ? null : Number(form.voltageDividerRatio);
        calibrationPayload.overcurrentThresholdA =
          form.overcurrentThresholdA === '' ? null : Number(form.overcurrentThresholdA);
        calibrationPayload.dryRunCurrentThresholdA =
          form.dryRunCurrentThresholdA === '' ? null : Number(form.dryRunCurrentThresholdA);
      }

      await api.patch(`/sensors/${editingSensor.sensorId}`, {
        modelName: form.modelName,
        interfaceType: form.interfaceType,
        freshnessThresholdSec: Number(form.freshnessThresholdSec),
        calibration: calibrationPayload
      });

      setNotice(`Saved configuration & calibration for ${editingSensor.sensorId}.`);
      setEditingSensor(null);
      refreshAll();
    } catch (err) {
      setNotice(getApiErrorMessage(err));
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#E2E8F0]">Sensor Monitoring & Calibration</h2>
        <p className="text-xs text-slate-400">
          Individual diagnostics for LS-01..03, FS-01..02, and CS-01. Level sensor models & interfaces remain configurable.
        </p>
      </div>

      {notice && <div className="p-3 rounded-lg bg-[#172536] border border-[#06B6D4]/40 text-xs">{notice}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {sensors.map((s) => {
          const uiState = sensorStates[s.sensorId]?.uiState || 'OFFLINE';
          const live = getLiveDisplay(s.sensorId);
          return (
            <div key={s.sensorId} className="bg-[#172536] border border-[#22344A] rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-[#06B6D4]" />
                    <span className="font-mono text-xs font-bold text-[#06B6D4]">{s.sensorId}</span>
                  </div>
                  <h3 className="text-sm font-semibold text-[#E2E8F0] mt-1">{s.name}</h3>
                  <p className="text-xs text-slate-400">{s.location}</p>
                </div>
                <StatusBadge state={uiState} pulse={uiState === 'ONLINE'} />
              </div>

              <div className="p-3 rounded-lg bg-[#0B1220] border border-[#22344A]">
                <p className="text-[11px] text-slate-400">Live Reading ({s.unit})</p>
                <p className="text-base font-bold text-[#E2E8F0] mt-0.5">{live.val}</p>
                {live.sub && <p className="text-[11px] text-slate-400 mt-0.5">{live.sub}</p>}
              </div>

              <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Model / Interface:</span>
                  <span className="font-mono text-slate-200">
                    {s.modelName} ({s.interfaceType})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Calibration:</span>
                  <span className={s.calibration?.isCalibrated ? 'text-[#4ADE80]' : 'text-[#F59E0B]'}>
                    {s.calibration?.isCalibrated ? 'Calibrated' : 'Uncalibrated'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Last Telemetry:</span>
                  <span className="text-slate-300">
                    {reading?.receivedAt ? formatIstDateTime(reading.receivedAt) : 'Never'}
                  </span>
                </div>
              </div>

              {isAdmin && (
                <button
                  onClick={() => openEditor(s)}
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#0B1220] border border-[#22344A] hover:border-[#2563EB] text-xs font-semibold text-[#E2E8F0]"
                >
                  <Sliders className="w-3.5 h-3.5" /> Configure & Calibrate
                </button>
              )}
            </div>
          );
        })}
      </div>

      {editingSensor && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <form
            onSubmit={saveSensor}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto glass-card rounded-2xl p-5 sm:p-6 space-y-4 text-xs"
          >
            <h3 className="text-base font-bold text-[#E2E8F0]">
              Configure {editingSensor.sensorId} ({editingSensor.name})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-slate-400 block mb-1">Sensor Model</label>
                <input
                  value={form.modelName || ''}
                  onChange={(e) => setForm({ ...form, modelName: e.target.value })}
                  className="w-full px-3 py-2 rounded bg-[#0B1220] border border-[#22344A]"
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Interface Type</label>
                <select
                  value={form.interfaceType || 'UNCONFIGURED'}
                  onChange={(e) => setForm({ ...form, interfaceType: e.target.value })}
                  className="w-full px-3 py-2 rounded bg-[#0B1220] border border-[#22344A]"
                >
                  <option value="UNCONFIGURED">UNCONFIGURED</option>
                  <option value="GPIO_ECHO">GPIO_ECHO</option>
                  <option value="ADC">ADC</option>
                  <option value="UART">UART</option>
                  <option value="PULSE_EXTI">PULSE_EXTI</option>
                  <option value="I2C">I2C</option>
                </select>
              </div>

              {editingSensor.category === 'level' && (
                <>
                  <div>
                    <label className="text-slate-400 block mb-1">Empty Distance (cm)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={form.emptyDistanceCm ?? ''}
                      onChange={(e) => setForm({ ...form, emptyDistanceCm: e.target.value })}
                      className="w-full px-3 py-2 rounded bg-[#0B1220] border border-[#22344A]"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Full Distance (cm)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={form.fullDistanceCm ?? ''}
                      onChange={(e) => setForm({ ...form, fullDistanceCm: e.target.value })}
                      className="w-full px-3 py-2 rounded bg-[#0B1220] border border-[#22344A]"
                    />
                  </div>
                </>
              )}

              {editingSensor.category === 'flow' && (
                <div className="col-span-2">
                  <label className="text-slate-400 block mb-1">Calibrated K (pulses/litre)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.pulsesPerLitre ?? ''}
                    onChange={(e) => setForm({ ...form, pulsesPerLitre: e.target.value })}
                    className="w-full px-3 py-2 rounded bg-[#0B1220] border border-[#22344A]"
                  />
                </div>
              )}

              {editingSensor.category === 'current' && (
                <>
                  <div>
                    <label className="text-slate-400 block mb-1">ACS712 Variant (5A/20A/30A)</label>
                    <input
                      value={form.acsModel || ''}
                      onChange={(e) => setForm({ ...form, acsModel: e.target.value })}
                      className="w-full px-3 py-2 rounded bg-[#0B1220] border border-[#22344A]"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Vzero (V at 0 A)</label>
                    <input
                      type="number"
                      step="0.001"
                      value={form.vZeroVolts ?? ''}
                      onChange={(e) => setForm({ ...form, vZeroVolts: e.target.value })}
                      className="w-full px-3 py-2 rounded bg-[#0B1220] border border-[#22344A]"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Sensitivity (V/A)</label>
                    <input
                      type="number"
                      step="0.001"
                      value={form.sensitivityVPerA ?? ''}
                      onChange={(e) => setForm({ ...form, sensitivityVPerA: e.target.value })}
                      className="w-full px-3 py-2 rounded bg-[#0B1220] border border-[#22344A]"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">3.3V ADC Divider Ratio</label>
                    <input
                      type="number"
                      step="0.001"
                      value={form.voltageDividerRatio ?? ''}
                      onChange={(e) => setForm({ ...form, voltageDividerRatio: e.target.value })}
                      className="w-full px-3 py-2 rounded bg-[#0B1220] border border-[#22344A]"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Overcurrent Limit (A)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={form.overcurrentThresholdA ?? ''}
                      onChange={(e) => setForm({ ...form, overcurrentThresholdA: e.target.value })}
                      className="w-full px-3 py-2 rounded bg-[#0B1220] border border-[#22344A]"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Dry-Run Low Current (A)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={form.dryRunCurrentThresholdA ?? ''}
                      onChange={(e) => setForm({ ...form, dryRunCurrentThresholdA: e.target.value })}
                      className="w-full px-3 py-2 rounded bg-[#0B1220] border border-[#22344A]"
                    />
                  </div>
                </>
              )}
            </div>

            <label className="flex items-center gap-2 text-slate-300">
              <input
                type="checkbox"
                checked={Boolean(form.isCalibrated)}
                onChange={(e) => setForm({ ...form, isCalibrated: e.target.checked })}
              />
              Mark sensor calibration as verified
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingSensor(null)}
                className="px-4 py-2 rounded-lg bg-[#0B1220] border border-[#22344A]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-blue-600 text-white font-semibold"
              >
                Save Calibration
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

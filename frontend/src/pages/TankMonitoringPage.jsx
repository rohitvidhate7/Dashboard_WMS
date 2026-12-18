import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLiveData } from '../context/LiveDataContext';
import { TankVisualCard } from '../components/tanks/TankVisualCard';

export function TankMonitoringPage() {
  const { user } = useAuth();
  const { latestData, refreshAll } = useLiveData();
  const [forms, setForms] = useState({});
  const [notice, setNotice] = useState('');

  const canEdit = ['admin', 'operator'].includes(user?.role);
  const tanks = latestData?.tanks || [];
  const reading = latestData?.latestReading || null;
  const sensorStates = latestData?.sensorStates || {};

  useEffect(() => {
    const next = {};
    for (const t of tanks) {
      next[t.tankId] = {
        capacityLitres: t.capacityLitres ?? '',
        heightCm: t.heightCm ?? '',
        crossSectionAreaCm2: t.crossSectionAreaCm2 ?? '',
        geometryType: t.geometryType || 'unconfigured',
        geometryConfigured: Boolean(t.geometryConfigured),
        lowLevelThresholdPct: t.lowLevelThresholdPct ?? 20,
        overflowThresholdPct: t.overflowThresholdPct ?? 98
      };
    }
    setForms(next);
  }, [tanks.length]);

  async function saveTank(tankId) {
    setNotice('');
    try {
      const f = forms[tankId];
      await api.patch(`/tanks/${tankId}`, {
        capacityLitres: f.capacityLitres === '' ? null : Number(f.capacityLitres),
        heightCm: f.heightCm === '' ? null : Number(f.heightCm),
        crossSectionAreaCm2: f.crossSectionAreaCm2 === '' ? null : Number(f.crossSectionAreaCm2),
        geometryType: f.geometryType,
        geometryConfigured: Boolean(f.geometryConfigured),
        lowLevelThresholdPct: Number(f.lowLevelThresholdPct),
        overflowThresholdPct: Number(f.overflowThresholdPct)
      });
      setNotice(`Saved geometry & thresholds for ${tankId}.`);
      refreshAll();
    } catch (err) {
      setNotice(getApiErrorMessage(err));
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#E2E8F0]">Tank Monitoring & Geometry Calibration</h2>
        <p className="text-xs text-slate-400">
          Remaining litres are calculated ONLY when tank capacity and geometry calibration are configured.
        </p>
      </div>

      {notice && (
        <div className="p-3 rounded-lg bg-[#172536] border border-[#06B6D4]/40 text-xs">{notice}</div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {tanks.map((tank) => {
          const sensorId = tank.sensorId;
          const f = forms[tank.tankId] || {};
          return (
            <div key={tank.tankId} className="space-y-3">
              <TankVisualCard
                tank={tank}
                reading={reading?.tanks?.[tank.tankId] || null}
                sensorState={sensorStates[sensorId]}
                lastUpdated={reading?.receivedAt}
              />

              <div className="bg-[#172536] border border-[#22344A] rounded-xl p-4 space-y-3 text-xs">
                <p className="font-semibold text-[#E2E8F0]">Geometry & Threshold Configuration ({tank.tankId})</p>
                <div className="grid grid-cols-1 xs:grid-cols-2 gap-2">
                  <div>
                    <label className="text-slate-400 block mb-1">Geometry Type</label>
                    <select
                      disabled={!canEdit}
                      value={f.geometryType || 'unconfigured'}
                      onChange={(e) =>
                        setForms({ ...forms, [tank.tankId]: { ...f, geometryType: e.target.value } })
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-[#0B1220] border border-[#22344A]"
                    >
                      <option value="unconfigured">Unconfigured</option>
                      <option value="cylindrical">Cylindrical</option>
                      <option value="rectangular">Rectangular</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Capacity (L)</label>
                    <input
                      type="number"
                      disabled={!canEdit}
                      value={f.capacityLitres ?? ''}
                      onChange={(e) =>
                        setForms({ ...forms, [tank.tankId]: { ...f, capacityLitres: e.target.value } })
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-[#0B1220] border border-[#22344A]"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Height (cm)</label>
                    <input
                      type="number"
                      disabled={!canEdit}
                      value={f.heightCm ?? ''}
                      onChange={(e) =>
                        setForms({ ...forms, [tank.tankId]: { ...f, heightCm: e.target.value } })
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-[#0B1220] border border-[#22344A]"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Cross-Section (cm²)</label>
                    <input
                      type="number"
                      disabled={!canEdit}
                      value={f.crossSectionAreaCm2 ?? ''}
                      onChange={(e) =>
                        setForms({ ...forms, [tank.tankId]: { ...f, crossSectionAreaCm2: e.target.value } })
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-[#0B1220] border border-[#22344A]"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Low Alert (%)</label>
                    <input
                      type="number"
                      disabled={!canEdit}
                      value={f.lowLevelThresholdPct ?? 20}
                      onChange={(e) =>
                        setForms({ ...forms, [tank.tankId]: { ...f, lowLevelThresholdPct: e.target.value } })
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-[#0B1220] border border-[#22344A]"
                    />
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Overflow Alert (%)</label>
                    <input
                      type="number"
                      disabled={!canEdit}
                      value={f.overflowThresholdPct ?? 98}
                      onChange={(e) =>
                        setForms({ ...forms, [tank.tankId]: { ...f, overflowThresholdPct: e.target.value } })
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-[#0B1220] border border-[#22344A]"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-slate-300">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={Boolean(f.geometryConfigured)}
                    onChange={(e) =>
                      setForms({ ...forms, [tank.tankId]: { ...f, geometryConfigured: e.target.checked } })
                    }
                  />
                  Mark geometry & capacity as verified/configured
                </label>
                {canEdit && (
                  <button
                    onClick={() => saveTank(tank.tankId)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-600 text-white font-semibold"
                  >
                    <Save className="w-3.5 h-3.5" /> Save {tank.tankId} Config
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

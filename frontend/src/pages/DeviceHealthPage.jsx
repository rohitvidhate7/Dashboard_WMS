import React, { useEffect, useState } from 'react';
import { HeartPulse, KeyRound } from 'lucide-react';
import { api, getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/common/StatusBadge';
import { formatDuration, formatIstDateTime } from '../utils/formatters';

export function DeviceHealthPage() {
  const { user } = useAuth();
  const [devices, setDevices] = useState([]);
  const [rotatedKey, setRotatedKey] = useState(null);
  const [error, setError] = useState('');

  const isAdmin = user?.role === 'admin';

  async function load() {
    const { data } = await api.get('/hardware/status');
    setDevices(data.devices || []);
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, []);

  async function rotateKey(deviceId) {
    setError('');
    setRotatedKey(null);
    try {
      const { data } = await api.post(`/hardware/devices/${deviceId}/rotate-key`);
      setRotatedKey(data);
      load();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#E2E8F0]">Device Health &amp; Connectivity Monitoring</h2>
        <p className="text-xs text-slate-400">
          Online state depends strictly on valid hardware heartbeat packets from STM32F103C8T6 + ESP8266 ESP-01.
        </p>
      </div>

      {error && <div className="p-3 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs">{error}</div>}

      {rotatedKey && (
        <div className="p-4 rounded-xl bg-[#0B1220] border border-[#06B6D4]/50 text-xs space-y-1">
          <p className="font-bold text-[#06B6D4]">New API Key for {rotatedKey.deviceId} (Copy once for ESP8266):</p>
          <p className="font-mono text-sm text-[#4ADE80] select-all">{rotatedKey.rawKey}</p>
          <p className="text-slate-400">{rotatedKey.notice}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {devices.map((d) => (
          <div key={d.deviceId} className="bg-[#172536] border border-[#22344A] rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <HeartPulse className="w-5 h-5 text-[#06B6D4]" />
                <div>
                  <h3 className="text-sm font-bold text-[#E2E8F0]">{d.name}</h3>
                  <p className="text-xs text-slate-400">
                    ID: {d.deviceId} • {d.mcuModel} + {d.wifiModule}
                  </p>
                </div>
              </div>
              <StatusBadge state={d.connectivity?.status || 'OFFLINE'} pulse={d.connectivity?.online} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-[#0B1220]/70 border border-[#22344A]">
                <p className="text-slate-400">Last Heartbeat (IST)</p>
                <p className="font-mono mt-1">
                  {d.lastHeartbeatAt ? formatIstDateTime(d.lastHeartbeatAt) : 'Never received'}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-[#0B1220]/70 border border-[#22344A]">
                <p className="text-slate-400">Last Telemetry (IST)</p>
                <p className="font-mono mt-1">
                  {d.lastTelemetryAt ? formatIstDateTime(d.lastTelemetryAt) : 'Never received'}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-[#0B1220]/70 border border-[#22344A]">
                <p className="text-slate-400">Wi-Fi Signal (RSSI)</p>
                <p className="font-mono mt-1">{d.wifiRssiDbm !== null ? `${d.wifiRssiDbm} dBm` : 'N/A'}</p>
              </div>
              <div className="p-3 rounded-lg bg-[#0B1220]/70 border border-[#22344A]">
                <p className="text-slate-400">MCU Uptime</p>
                <p className="font-mono mt-1">{d.uptimeSec !== null ? formatDuration(d.uptimeSec) : 'N/A'}</p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#22344A] text-xs">
              <span className="text-slate-400">
                API Key Prefix: <span className="font-mono text-slate-200">{d.apiKeyPrefix}...</span> • Firmware:{' '}
                {d.firmwareVersion}
              </span>
              {isAdmin && (
                <button
                  onClick={() => rotateKey(d.deviceId)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1220] border border-[#22344A] hover:border-[#F59E0B] text-xs"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#F59E0B]" /> Rotate Key
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

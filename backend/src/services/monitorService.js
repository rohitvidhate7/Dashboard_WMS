import { Device } from '../models/Device.js';
import { ALERT_SEVERITIES } from '../config/constants.js';
import { evaluateDeviceConnectivity, getFreshnessSettings } from './deviceStatusService.js';
import { expireStaleCommands } from './safetyService.js';
import { evaluateSchedules } from './scheduleService.js';
import { raiseAlert } from './alertService.js';
import { emitRealtimeEvent } from './socketService.js';

let intervalHandle = null;

async function runMonitorTick() {
  try {
    await expireStaleCommands();
    await evaluateSchedules();

    const devices = await Device.find({ isActive: true });
    const { heartbeatOfflineSec } = await getFreshnessSettings();

    for (const device of devices) {
      const connectivity = evaluateDeviceConnectivity(device, heartbeatOfflineSec);
      if (!connectivity.online && device.lastHeartbeatAt) {
        if (device.wifiConnected || device.stm32Connected) {
          device.wifiConnected = false;
          device.stm32Connected = false;
          await device.save();
          emitRealtimeEvent('device:status', {
            deviceId: device.deviceId,
            status: connectivity.status,
            online: false,
            lastHeartbeatAt: device.lastHeartbeatAt
          });
        }
        await raiseAlert({
          alertType: 'DEVICE_OFFLINE',
          severity: ALERT_SEVERITIES.CRITICAL,
          sourceId: device.deviceId,
          message: `DEVICE OFFLINE – REAL HARDWARE DATA UNAVAILABLE (${device.deviceId} heartbeat missing for ${connectivity.secondsSinceHeartbeat}s).`
        });
      }
    }
  } catch (err) {
    console.error('[MonitorTick] Error:', err.message);
  }
}

export function startBackgroundMonitors() {
  if (intervalHandle) return;
  intervalHandle = setInterval(runMonitorTick, 15000);
}

export function stopBackgroundMonitors() {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
}

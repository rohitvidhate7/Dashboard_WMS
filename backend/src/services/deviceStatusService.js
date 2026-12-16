import { DATA_STATES } from '../config/constants.js';
import { getEnv } from '../config/env.js';
import { Setting } from '../models/Setting.js';

export async function getFreshnessSettings() {
  const env = getEnv();
  const settings = await Setting.find({
    key: { $in: ['freshness.heartbeatOfflineSec', 'freshness.telemetryStaleSec'] }
  }).lean();
  const map = Object.fromEntries(settings.map((s) => [s.key, Number(s.value)]));
  return {
    heartbeatOfflineSec: map['freshness.heartbeatOfflineSec'] || env.heartbeatOfflineSeconds,
    telemetryStaleSec: map['freshness.telemetryStaleSec'] || env.telemetryStaleSeconds
  };
}

export function evaluateDeviceConnectivity(deviceDoc, heartbeatOfflineSec, now = new Date()) {
  if (!deviceDoc || !deviceDoc.lastHeartbeatAt) {
    return {
      status: DATA_STATES.OFFLINE,
      online: false,
      reason: 'DEVICE OFFLINE – REAL HARDWARE DATA UNAVAILABLE',
      lastHeartbeatAt: null,
      secondsSinceHeartbeat: null
    };
  }

  const secondsSinceHeartbeat = Math.floor((now.getTime() - new Date(deviceDoc.lastHeartbeatAt).getTime()) / 1000);
  const online = secondsSinceHeartbeat <= heartbeatOfflineSec && deviceDoc.wifiConnected !== false;

  return {
    status: online ? DATA_STATES.ONLINE : DATA_STATES.OFFLINE,
    online,
    reason: online
      ? 'Actual hardware heartbeat confirmed.'
      : 'DEVICE OFFLINE – REAL HARDWARE DATA UNAVAILABLE',
    lastHeartbeatAt: deviceDoc.lastHeartbeatAt,
    secondsSinceHeartbeat
  };
}

export function evaluateReadingFreshness(readingDoc, telemetryStaleSec, deviceOnline, now = new Date()) {
  if (!readingDoc) {
    return {
      status: deviceOnline ? DATA_STATES.NO_DATA : DATA_STATES.OFFLINE,
      isFresh: false,
      message: deviceOnline
        ? 'NO DATA AVAILABLE'
        : 'DEVICE OFFLINE – REAL HARDWARE DATA UNAVAILABLE',
      lastReceivedAt: null
    };
  }

  const ageSec = Math.floor((now.getTime() - new Date(readingDoc.receivedAt).getTime()) / 1000);
  if (!deviceOnline) {
    return {
      status: DATA_STATES.OFFLINE,
      isFresh: false,
      message: 'DEVICE OFFLINE – REAL HARDWARE DATA UNAVAILABLE',
      lastReceivedAt: readingDoc.receivedAt,
      ageSec
    };
  }

  if (ageSec > telemetryStaleSec) {
    return {
      status: DATA_STATES.STALE,
      isFresh: false,
      message: `STALE DATA – LAST RECEIVED: ${new Date(readingDoc.receivedAt).toISOString()}`,
      lastReceivedAt: readingDoc.receivedAt,
      ageSec
    };
  }

  return {
    status: DATA_STATES.ONLINE,
    isFresh: true,
    message: 'LIVE HARDWARE TELEMETRY',
    lastReceivedAt: readingDoc.receivedAt,
    ageSec
  };
}

export function evaluateSensorUiState(sensorReading, deviceOnline, freshnessState) {
  if (!deviceOnline) {
    return {
      uiState: DATA_STATES.OFFLINE,
      message: 'DEVICE OFFLINE – REAL HARDWARE DATA UNAVAILABLE'
    };
  }
  if (!sensorReading) {
    return {
      uiState: DATA_STATES.NO_DATA,
      message: 'NO DATA AVAILABLE'
    };
  }
  if (!sensorReading.valid) {
    return {
      uiState: DATA_STATES.SENSOR_ERROR,
      message: sensorReading.errorCode === 'UNCALIBRATED_LEVEL_SENSOR' ||
        sensorReading.errorCode === 'UNCALIBRATED_FLOW_SENSOR' ||
        sensorReading.errorCode === 'UNCALIBRATED_CURRENT_SENSOR'
        ? `UNCALIBRATED (${sensorReading.errorCode})`
        : 'SENSOR OFFLINE – NO VALID READING'
    };
  }
  if (freshnessState?.status === DATA_STATES.STALE) {
    return {
      uiState: DATA_STATES.STALE,
      message: freshnessState.message
    };
  }
  return {
    uiState: DATA_STATES.ONLINE,
    message: 'VALID HARDWARE READING'
  };
}

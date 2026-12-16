import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { Device } from '../models/Device.js';
import { Tank } from '../models/Tank.js';
import { Sensor } from '../models/Sensor.js';
import { Reading } from '../models/Reading.js';
import { Alert } from '../models/Alert.js';
import { ALERT_STATUSES } from '../config/constants.js';
import {
  evaluateDeviceConnectivity,
  evaluateReadingFreshness,
  evaluateSensorUiState,
  getFreshnessSettings
} from '../services/deviceStatusService.js';

const router = express.Router();

router.get(
  '/latest',
  requireAuth,
  asyncHandler(async (req, res) => {
    const deviceId = (req.query.deviceId || 'MCU-01').toString();
    const [device, tanks, sensors, latestReading, activeAlertsCount, freshness] = await Promise.all([
      Device.findOne({ deviceId }).lean(),
      Tank.find().sort({ tankId: 1 }).lean(),
      Sensor.find().sort({ sensorId: 1 }).lean(),
      Reading.findOne({ deviceId }).sort({ receivedAt: -1 }).lean(),
      Alert.countDocuments({ status: { $in: [ALERT_STATUSES.ACTIVE, ALERT_STATUSES.ACKNOWLEDGED] } }),
      getFreshnessSettings()
    ]);

    const now = new Date();
    const connectivity = evaluateDeviceConnectivity(device, freshness.heartbeatOfflineSec, now);
    const readingFreshness = evaluateReadingFreshness(
      latestReading,
      freshness.telemetryStaleSec,
      connectivity.online,
      now
    );

    const sensorStates = {
      'LS-01': evaluateSensorUiState(latestReading?.tanks?.T1, connectivity.online, readingFreshness),
      'LS-02': evaluateSensorUiState(latestReading?.tanks?.T2, connectivity.online, readingFreshness),
      'LS-03': evaluateSensorUiState(latestReading?.tanks?.T3, connectivity.online, readingFreshness),
      'FS-01': evaluateSensorUiState(latestReading?.flows?.FS01, connectivity.online, readingFreshness),
      'FS-02': evaluateSensorUiState(latestReading?.flows?.FS02, connectivity.online, readingFreshness),
      'CS-01': evaluateSensorUiState(latestReading?.current, connectivity.online, readingFreshness)
    };

    return res.json({
      serverTimeUtc: now.toISOString(),
      device: device
        ? {
            deviceId: device.deviceId,
            name: device.name,
            mcuModel: device.mcuModel,
            wifiModule: device.wifiModule,
            firmwareVersion: device.firmwareVersion,
            lastHeartbeatAt: device.lastHeartbeatAt,
            lastTelemetryAt: device.lastTelemetryAt,
            wifiRssiDbm: device.wifiRssiDbm,
            uptimeSec: device.uptimeSec,
            stm32Connected: connectivity.online ? device.stm32Connected : false,
            wifiConnected: connectivity.online,
            reportedState: device.reportedState
          }
        : null,
      connectivity,
      freshness: readingFreshness,
      tanks,
      sensors,
      latestReading,
      sensorStates,
      activeAlertsCount
    });
  })
);

router.get(
  '/history',
  requireAuth,
  asyncHandler(async (req, res) => {
    const deviceId = (req.query.deviceId || 'MCU-01').toString();
    const limit = Math.min(Math.max(Number(req.query.limit || 100), 1), 1000);
    const query = { deviceId };

    if (req.query.from || req.query.to) {
      query.receivedAt = {};
      if (req.query.from) query.receivedAt.$gte = new Date(req.query.from.toString());
      if (req.query.to) query.receivedAt.$lte = new Date(req.query.to.toString());
    }

    const readings = await Reading.find(query).sort({ receivedAt: -1 }).limit(limit).lean();
    return res.json({
      count: readings.length,
      readings: readings.reverse()
    });
  })
);

export default router;

import { ALERT_SEVERITIES, HARDWARE_IDS } from '../config/constants.js';
import { Tank } from '../models/Tank.js';
import { Sensor } from '../models/Sensor.js';
import { Reading } from '../models/Reading.js';
import { WaterRecord } from '../models/WaterRecord.js';
import { PumpLog } from '../models/PumpLog.js';
import { ValveLog } from '../models/ValveLog.js';
import { FillingSession } from '../models/FillingSession.js';
import { Setting } from '../models/Setting.js';
import {
  computeTankMeasurement,
  computeFlowMeasurement,
  computeCurrentMeasurement
} from './calculationService.js';
import { raiseAlert, autoResolveAlerts } from './alertService.js';
import { emitRealtimeEvent } from './socketService.js';
import { toIstDateParts } from '../utils/time.js';

function parseDeviceTimestamp(rawTs) {
  if (typeof rawTs === 'number' && Number.isFinite(rawTs)) {
    const ms = rawTs < 1e12 ? rawTs * 1000 : rawTs;
    const d = new Date(ms);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof rawTs === 'string' && rawTs.trim()) {
    const d = new Date(rawTs.trim());
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

export async function processHardwareTelemetry({ device, payload, ipAddress }) {
  const sequenceId = payload?.sequenceId;
  if (typeof sequenceId !== 'number' || !Number.isInteger(sequenceId) || sequenceId < 0) {
    const err = new Error('Validation failed: sequenceId must be a non-negative integer.');
    err.statusCode = 400;
    throw err;
  }

  const deviceTimestamp = parseDeviceTimestamp(payload?.deviceTimestamp);
  if (!deviceTimestamp) {
    const err = new Error('Validation failed: deviceTimestamp must be a valid ISO-8601 date or epoch timestamp.');
    err.statusCode = 400;
    throw err;
  }

  const bootId = typeof payload?.bootId === 'string' && payload.bootId.trim() ? payload.bootId.trim() : 'default';

  const duplicateQuery =
    bootId !== 'default'
      ? {
          deviceId: device.deviceId,
          $or: [
            { sequenceId, deviceTimestamp },
            { bootId, sequenceId }
          ]
        }
      : { deviceId: device.deviceId, sequenceId, deviceTimestamp };

  const existingDuplicate = await Reading.findOne(duplicateQuery).lean();
  if (existingDuplicate) {
    const err = new Error(`Duplicate telemetry payload rejected (deviceId=${device.deviceId}, sequenceId=${sequenceId}).`);
    err.statusCode = 409;
    throw err;
  }

  if (!payload?.tanks || !payload?.flows || !payload?.current || !payload?.actuators) {
    const err = new Error('Validation failed: payload must include tanks, flows, current, and actuators objects.');
    err.statusCode = 400;
    throw err;
  }

  const [tanks, sensors, previousReading, safetySettings] = await Promise.all([
    Tank.find().lean(),
    Sensor.find().lean(),
    Reading.findOne({ deviceId: device.deviceId }).sort({ receivedAt: -1 }).lean(),
    Setting.find({ category: 'SAFETY' }).lean()
  ]);

  const tankMap = Object.fromEntries(tanks.map((t) => [t.tankId, t]));
  const sensorMap = Object.fromEntries(sensors.map((s) => [s.sensorId, s]));
  const safetyMap = Object.fromEntries(safetySettings.map((s) => [s.key, s.value]));

  const receivedAt = new Date();
  let intervalSec = typeof payload.intervalSec === 'number' && payload.intervalSec > 0 ? payload.intervalSec : null;
  if (intervalSec === null && previousReading?.deviceTimestamp) {
    const diff = (deviceTimestamp.getTime() - new Date(previousReading.deviceTimestamp).getTime()) / 1000;
    if (diff > 0 && diff < 3600) {
      intervalSec = Number(diff.toFixed(2));
    }
  }

  const t1 = computeTankMeasurement(payload.tanks.T1, sensorMap['LS-01'], tankMap['T1']);
  const t2 = computeTankMeasurement(payload.tanks.T2, sensorMap['LS-02'], tankMap['T2']);
  const t3 = computeTankMeasurement(payload.tanks.T3, sensorMap['LS-03'], tankMap['T3']);

  const fs01 = computeFlowMeasurement(
    payload.flows['FS-01'] || payload.flows.FS01,
    sensorMap['FS-01'],
    HARDWARE_IDS.PIPELINES.P1,
    intervalSec
  );
  const fs02 = computeFlowMeasurement(
    payload.flows['FS-02'] || payload.flows.FS02,
    sensorMap['FS-02'],
    HARDWARE_IDS.PIPELINES.P2,
    intervalSec
  );
  const current = computeCurrentMeasurement(payload.current, sensorMap['CS-01']);

  const allValid = [t1, t2, t3, fs01, fs02, current].every((m) => m.valid);
  const anyValid = [t1, t2, t3, fs01, fs02, current].some((m) => m.valid);
  const communicationStatus = allValid ? 'VALID' : anyValid ? 'PARTIAL_FAULT' : 'INVALID';

  const actuators = {
    pumpRunning: typeof payload.actuators.pumpRunning === 'boolean' ? payload.actuators.pumpRunning : null,
    pumpFeedbackVerified: Boolean(payload.actuators.pumpFeedbackVerified),
    pumpMode: ['MANUAL', 'AUTO'].includes(payload.actuators.pumpMode) ? payload.actuators.pumpMode : 'UNKNOWN',
    valve1Open: typeof payload.actuators.valve1Open === 'boolean' ? payload.actuators.valve1Open : null,
    valve1FeedbackVerified: Boolean(payload.actuators.valve1FeedbackVerified),
    valve2Open: typeof payload.actuators.valve2Open === 'boolean' ? payload.actuators.valve2Open : null,
    valve2FeedbackVerified: Boolean(payload.actuators.valve2FeedbackVerified),
    hardwareSafetyTripped: Boolean(payload.actuators.hardwareSafetyTripped),
    safetyReason: payload.actuators.safetyReason || null,
    buzzerActive: typeof payload.actuators.buzzerActive === 'boolean' ? payload.actuators.buzzerActive : null
  };

  const reading = await Reading.create({
    deviceId: device.deviceId,
    bootId,
    sequenceId,
    deviceTimestamp,
    receivedAt,
    intervalSec,
    communicationStatus,
    wifiRssiDbm: typeof payload.wifiRssiDbm === 'number' ? payload.wifiRssiDbm : null,
    stm32UptimeSec: typeof payload.stm32UptimeSec === 'number' ? payload.stm32UptimeSec : null,
    tanks: { T1: t1, T2: t2, T3: t3 },
    flows: { FS01: fs01, FS02: fs02 },
    current,
    actuators
  });

  // Update Device live connectivity & reported hardware state
  const prevReported = device.reportedState || {};
  device.lastHeartbeatAt = receivedAt;
  device.lastTelemetryAt = receivedAt;
  device.lastSequenceId = sequenceId;
  device.lastBootId = bootId;
  device.stm32Connected = true;
  device.wifiConnected = true;
  if (typeof payload.wifiRssiDbm === 'number') device.wifiRssiDbm = payload.wifiRssiDbm;
  if (typeof payload.stm32UptimeSec === 'number') device.uptimeSec = payload.stm32UptimeSec;
  if (typeof payload.firmwareVersion === 'string') device.firmwareVersion = payload.firmwareVersion;
  if (ipAddress) device.ipAddress = ipAddress;
  device.reportedState = {
    pumpRunning: actuators.pumpRunning,
    pumpFeedbackVerified: actuators.pumpFeedbackVerified,
    pumpMode: actuators.pumpMode,
    valve1Open: actuators.valve1Open,
    valve1FeedbackVerified: actuators.valve1FeedbackVerified,
    valve2Open: actuators.valve2Open,
    valve2FeedbackVerified: actuators.valve2FeedbackVerified,
    hardwareSafetyTripped: actuators.hardwareSafetyTripped,
    safetyReason: actuators.safetyReason
  };
  await device.save();

  // Record Pump / Valve state transitions
  if (actuators.pumpRunning !== null && actuators.pumpRunning !== prevReported.pumpRunning) {
    await PumpLog.create({
      pumpId: HARDWARE_IDS.PUMP,
      deviceId: device.deviceId,
      eventType: actuators.pumpRunning ? 'START' : 'STOP',
      mode: actuators.pumpMode,
      runningState: actuators.pumpRunning,
      feedbackVerified: actuators.pumpFeedbackVerified,
      currentAmps: current.currentAmps,
      source: 'HARDWARE_TELEMETRY',
      details: actuators.safetyReason || 'State transition reported by STM32 telemetry.',
      occurredAt: receivedAt
    });
  }

  if (actuators.valve1Open !== null && actuators.valve1Open !== prevReported.valve1Open) {
    await ValveLog.create({
      valveId: HARDWARE_IDS.VALVE_1,
      pipelineId: HARDWARE_IDS.PIPELINES.P1,
      deviceId: device.deviceId,
      eventType: actuators.valve1Open ? 'OPEN' : 'CLOSE',
      isOpen: actuators.valve1Open,
      feedbackVerified: actuators.valve1FeedbackVerified,
      source: 'HARDWARE_TELEMETRY',
      details: 'State transition reported by STM32 telemetry.',
      occurredAt: receivedAt
    });
  }

  if (actuators.valve2Open !== null && actuators.valve2Open !== prevReported.valve2Open) {
    await ValveLog.create({
      valveId: HARDWARE_IDS.VALVE_2,
      pipelineId: HARDWARE_IDS.PIPELINES.P2,
      deviceId: device.deviceId,
      eventType: actuators.valve2Open ? 'OPEN' : 'CLOSE',
      isOpen: actuators.valve2Open,
      feedbackVerified: actuators.valve2FeedbackVerified,
      source: 'HARDWARE_TELEMETRY',
      details: 'State transition reported by STM32 telemetry.',
      occurredAt: receivedAt
    });
  }

  // Record WaterRecords (only when calibrated & valid) and update active FillingSession
  const activeSession = await FillingSession.findOne({ status: { $in: ['STARTING', 'ACTIVE'] } });
  const ist = toIstDateParts(deviceTimestamp);

  const flowEntries = [
    { flow: fs01, industryCode: 'IND-1', tankNow: t2, tankPrev: previousReading?.tanks?.T2, valveOpen: actuators.valve1Open },
    { flow: fs02, industryCode: 'IND-2', tankNow: t3, tankPrev: previousReading?.tanks?.T3, valveOpen: actuators.valve2Open }
  ];

  for (const entry of flowEntries) {
    const { flow, industryCode, tankNow, tankPrev } = entry;
    if (flow.valid && flow.isCalibrated && flow.deltaLitres !== null && flow.deltaLitres > 0) {
      let consumedLitres = null;
      if (tankNow.valid && tankNow.volumeLitres !== null && tankPrev?.valid && tankPrev?.volumeLitres !== null) {
        const balance = tankPrev.volumeLitres + flow.deltaLitres - tankNow.volumeLitres;
        consumedLitres = balance >= 0 ? Number(balance.toFixed(4)) : 0;
      }

      const belongsToSession = activeSession && activeSession.flowSensorId === flow.sensorId ? activeSession._id : null;

      await WaterRecord.create({
        deviceId: device.deviceId,
        sequenceId,
        readingId: reading._id,
        pipelineId: flow.pipelineId,
        industryCode,
        sensorId: flow.sensorId,
        recordedAt: deviceTimestamp,
        istDate: ist.istDate,
        istMonth: ist.istMonth,
        istYear: ist.istYear,
        durationSec: intervalSec,
        pulseCountDelta: flow.pulseCountDelta ?? 0,
        kFactorUsed: flow.kFactorUsed,
        flowRateLpm: flow.flowRateLpm ?? 0,
        suppliedLitres: flow.deltaLitres,
        consumedLitres,
        sessionId: belongsToSession
      });

      if (belongsToSession && activeSession) {
        const prevCount = activeSession.sampleCount || 0;
        const nextCount = prevCount + 1;
        activeSession.totalSuppliedLitres = Number((activeSession.totalSuppliedLitres + flow.deltaLitres).toFixed(4));
        if (flow.flowRateLpm !== null) {
          activeSession.avgFlowRateLpm = Number(
            (((activeSession.avgFlowRateLpm || 0) * prevCount + flow.flowRateLpm) / nextCount).toFixed(3)
          );
          activeSession.maxFlowRateLpm =
            activeSession.maxFlowRateLpm === null
              ? flow.flowRateLpm
              : Math.max(activeSession.maxFlowRateLpm, flow.flowRateLpm);
        }
        if (current.valid && current.currentAmps !== null) {
          activeSession.avgCurrentAmps = Number(
            (((activeSession.avgCurrentAmps || 0) * prevCount + current.currentAmps) / nextCount).toFixed(3)
          );
        }
        activeSession.sampleCount = nextCount;
        activeSession.status = 'ACTIVE';
        if (!activeSession.startedAt) activeSession.startedAt = deviceTimestamp;
        if (activeSession.startTankLevelPct === null && tankNow.valid) {
          activeSession.startTankLevelPct = tankNow.levelPct;
        }
        if (tankNow.valid) activeSession.endTankLevelPct = tankNow.levelPct;
        await activeSession.save();
        emitRealtimeEvent('session:updated', activeSession);
      }
    }
  }

  if (activeSession && activeSession.status === 'ACTIVE' && actuators.pumpRunning === false) {
    activeSession.status = actuators.hardwareSafetyTripped ? 'ABORTED' : 'COMPLETED';
    activeSession.endedAt = deviceTimestamp;
    if (activeSession.startedAt) {
      activeSession.durationSec = Math.max(
        0,
        Math.round((deviceTimestamp.getTime() - new Date(activeSession.startedAt).getTime()) / 1000)
      );
    }
    if (actuators.hardwareSafetyTripped) {
      activeSession.abortReason = actuators.safetyReason || 'STM32 safety trip';
    }
    await activeSession.save();
    emitRealtimeEvent('session:updated', activeSession);
  }

  // Evaluate Safety & Hardware Alerts
  await evaluateTelemetryAlerts({
    deviceId: device.deviceId,
    t1,
    t2,
    t3,
    fs01,
    fs02,
    current,
    actuators,
    tankMap,
    sensorMap,
    safetyMap
  });

  await autoResolveAlerts({ alertType: 'DEVICE_OFFLINE', sourceId: device.deviceId });
  await autoResolveAlerts({ alertType: 'ESP8266_DISCONNECTED', sourceId: device.deviceId });

  emitRealtimeEvent('telemetry:update', {
    reading,
    device: {
      deviceId: device.deviceId,
      lastHeartbeatAt: device.lastHeartbeatAt,
      lastTelemetryAt: device.lastTelemetryAt,
      wifiRssiDbm: device.wifiRssiDbm,
      uptimeSec: device.uptimeSec,
      reportedState: device.reportedState
    }
  });

  return reading;
}

async function evaluateTelemetryAlerts({
  deviceId,
  t1,
  t2,
  t3,
  fs01,
  fs02,
  current,
  actuators,
  tankMap,
  sensorMap,
  safetyMap
}) {
  // Tank level alerts
  const tankChecks = [
    { reading: t1, tank: tankMap.T1, isSource: true },
    { reading: t2, tank: tankMap.T2, isSource: false },
    { reading: t3, tank: tankMap.T3, isSource: false }
  ];

  for (const { reading, tank, isSource } of tankChecks) {
    if (!reading.valid) {
      if (reading.errorCode && reading.errorCode !== 'UNCALIBRATED_LEVEL_SENSOR') {
        await raiseAlert({
          alertType: 'SENSOR_FAILURE',
          severity: ALERT_SEVERITIES.HIGH,
          sourceId: reading.sensorId,
          message: `Sensor ${reading.sensorId} reported invalid reading (${reading.errorCode}).`
        });
      }
      continue;
    }

    await autoResolveAlerts({ alertType: 'SENSOR_FAILURE', sourceId: reading.sensorId });

    if (tank && reading.levelPct !== null) {
      const lowType = isSource ? 'LOW_SOURCE_WATER' : 'LOW_DESTINATION_LEVEL';
      if (reading.levelPct <= tank.lowLevelThresholdPct) {
        await raiseAlert({
          alertType: lowType,
          severity: isSource ? ALERT_SEVERITIES.CRITICAL : ALERT_SEVERITIES.MEDIUM,
          sourceId: tank.tankId,
          message: `${tank.name} water level is low (${reading.levelPct}% <= ${tank.lowLevelThresholdPct}%).`
        });
      } else {
        await autoResolveAlerts({ alertType: lowType, sourceId: tank.tankId });
      }

      if (reading.levelPct >= tank.overflowThresholdPct) {
        await raiseAlert({
          alertType: 'TANK_OVERFLOW',
          severity: ALERT_SEVERITIES.CRITICAL,
          sourceId: tank.tankId,
          message: `${tank.name} reached overflow threshold (${reading.levelPct}% >= ${tank.overflowThresholdPct}%).`
        });
      } else {
        await autoResolveAlerts({ alertType: 'TANK_OVERFLOW', sourceId: tank.tankId });
      }
    }
  }

  // Current alerts (CS-01)
  const csCal = sensorMap['CS-01']?.calibration || {};
  if (current.valid && current.currentAmps !== null) {
    await autoResolveAlerts({ alertType: 'SENSOR_FAILURE', sourceId: 'CS-01' });

    if (csCal.overcurrentThresholdA && current.currentAmps > csCal.overcurrentThresholdA) {
      await raiseAlert({
        alertType: 'PUMP_OVERCURRENT',
        severity: ALERT_SEVERITIES.CRITICAL,
        sourceId: 'CS-01',
        message: `Pump overcurrent detected: ${current.currentAmps} A (limit ${csCal.overcurrentThresholdA} A).`
      });
    } else {
      await autoResolveAlerts({ alertType: 'PUMP_OVERCURRENT', sourceId: 'CS-01' });
    }

    if (actuators.pumpRunning && csCal.dryRunCurrentThresholdA && current.currentAmps < csCal.dryRunCurrentThresholdA) {
      await raiseAlert({
        alertType: 'PUMP_LOW_CURRENT',
        severity: ALERT_SEVERITIES.HIGH,
        sourceId: 'CS-01',
        message: `Abnormally low pump current while running (${current.currentAmps} A < ${csCal.dryRunCurrentThresholdA} A). Possible dry run.`
      });
    } else {
      await autoResolveAlerts({ alertType: 'PUMP_LOW_CURRENT', sourceId: 'CS-01' });
    }
  } else if (current.errorCode && current.errorCode !== 'UNCALIBRATED_CURRENT_SENSOR') {
    await raiseAlert({
      alertType: 'SENSOR_FAILURE',
      severity: ALERT_SEVERITIES.HIGH,
      sourceId: 'CS-01',
      message: `Current sensor CS-01 fault: ${current.errorCode}.`
    });
  }

  // Flow & unexpected flow alerts (FS-01, FS-02)
  const flowChecks = [
    { flow: fs01, valveOpen: actuators.valve1Open },
    { flow: fs02, valveOpen: actuators.valve2Open }
  ];

  for (const { flow, valveOpen } of flowChecks) {
    if (!flow.valid) {
      if (flow.errorCode && flow.errorCode !== 'UNCALIBRATED_FLOW_SENSOR') {
        await raiseAlert({
          alertType: 'SENSOR_FAILURE',
          severity: ALERT_SEVERITIES.HIGH,
          sourceId: flow.sensorId,
          message: `Flow sensor ${flow.sensorId} fault: ${flow.errorCode}.`
        });
      }
      continue;
    }

    await autoResolveAlerts({ alertType: 'SENSOR_FAILURE', sourceId: flow.sensorId });

    if (flow.flowRateLpm !== null) {
      if ((actuators.pumpRunning === false || valveOpen === false) && flow.flowRateLpm > 0.2) {
        await raiseAlert({
          alertType: 'UNEXPECTED_WATER_FLOW',
          severity: ALERT_SEVERITIES.HIGH,
          sourceId: flow.sensorId,
          message: `Unexpected water flow (${flow.flowRateLpm} L/min) on ${flow.pipelineId} while pump/valve closed.`
        });
      } else {
        await autoResolveAlerts({ alertType: 'UNEXPECTED_WATER_FLOW', sourceId: flow.sensorId });
      }

      if (actuators.pumpRunning === true && valveOpen === true && flow.flowRateLpm === 0) {
        await raiseAlert({
          alertType: 'NO_WATER_FLOW',
          severity: ALERT_SEVERITIES.HIGH,
          sourceId: flow.sensorId,
          message: `Zero water flow on ${flow.pipelineId} while pump is ON and valve is OPEN (threshold check: ${safetyMap['safety.noFlowGraceSec'] ?? 12}s).`
        });
      } else if (flow.flowRateLpm > 0) {
        await autoResolveAlerts({ alertType: 'NO_WATER_FLOW', sourceId: flow.sensorId });
      }
    }
  }

  if (actuators.hardwareSafetyTripped) {
    await raiseAlert({
      alertType: 'SAFETY_TRIP',
      severity: ALERT_SEVERITIES.CRITICAL,
      sourceId: deviceId,
      message: `STM32 hardware safety trip active: ${actuators.safetyReason || 'Safety interlock triggered.'}`
    });
  } else {
    await autoResolveAlerts({ alertType: 'SAFETY_TRIP', sourceId: deviceId });
  }
}

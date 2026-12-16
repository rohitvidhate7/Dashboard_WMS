import { COMMAND_LIFECYCLE } from '../config/constants.js';
import { getEnv } from '../config/env.js';
import { Device } from '../models/Device.js';
import { HardwareCommand } from '../models/HardwareCommand.js';
import { Reading } from '../models/Reading.js';
import { Setting } from '../models/Setting.js';
import { FillingSession } from '../models/FillingSession.js';
import { evaluateDeviceConnectivity, getFreshnessSettings } from './deviceStatusService.js';
import { emitRealtimeEvent } from './socketService.js';
import { recordActivity } from '../utils/audit.js';

export async function validateAndQueueCommand({
  deviceId = 'MCU-01',
  commandType,
  targetId,
  payload = {},
  user
}) {
  const device = await Device.findOne({ deviceId, isActive: true });
  if (!device) {
    const err = new Error(`Hardware device ${deviceId} not found or inactive.`);
    err.statusCode = 404;
    throw err;
  }

  const { heartbeatOfflineSec, telemetryStaleSec } = await getFreshnessSettings();
  const connectivity = evaluateDeviceConnectivity(device, heartbeatOfflineSec);

  if (!connectivity.online) {
    const err = new Error(
      `Cannot send command ${commandType}: DEVICE OFFLINE – REAL HARDWARE DATA UNAVAILABLE`
    );
    err.statusCode = 409;
    throw err;
  }

  const latestReading = await Reading.findOne({ deviceId }).sort({ receivedAt: -1 }).lean();
  const minSourceSetting = await Setting.findOne({ key: 'safety.minSourceTankPct' }).lean();
  const minSourcePct = Number(minSourceSetting?.value ?? 15);
  const sequentialSetting = await Setting.findOne({ key: 'safety.sequentialOnly' }).lean();
  const sequentialOnly = sequentialSetting?.value !== false;

  const activeStates = [COMMAND_LIFECYCLE.PENDING, COMMAND_LIFECYCLE.SENT, COMMAND_LIFECYCLE.ACKNOWLEDGED];
  let safetyNote = 'Backend pre-check passed; final safety interlock enforced by STM32.';

  if (commandType === 'VALVE_OPEN') {
    if (!['V-01', 'V-02'].includes(targetId)) {
      const err = new Error('Invalid valve targetId. Must be V-01 or V-02.');
      err.statusCode = 400;
      throw err;
    }

    if (sequentialOnly) {
      const otherValve = targetId === 'V-01' ? 'V-02' : 'V-01';
      const otherValveOpenReported =
        otherValve === 'V-01'
          ? device.reportedState?.valve1Open === true
          : device.reportedState?.valve2Open === true;

      const conflictingOpenCmd = await HardwareCommand.findOne({
        deviceId,
        commandType: 'VALVE_OPEN',
        targetId: otherValve,
        status: { $in: activeStates }
      });

      if (otherValveOpenReported || conflictingOpenCmd) {
        const err = new Error(
          `Safety interlock: ${otherValve} is currently open or opening. Close ${otherValve} before opening ${targetId} (sequential single-pump mode).`
        );
        err.statusCode = 409;
        throw err;
      }
    }
  }

  if (commandType === 'PUMP_ON' || commandType === 'START_FILL_SESSION') {
    if (!latestReading) {
      const err = new Error('Safety interlock: No valid telemetry reading available to verify source tank and valves.');
      err.statusCode = 409;
      throw err;
    }

    const ageSec = (Date.now() - new Date(latestReading.receivedAt).getTime()) / 1000;
    if (ageSec > telemetryStaleSec) {
      const err = new Error('Safety interlock: Latest telemetry is STALE. Wait for fresh STM32 telemetry.');
      err.statusCode = 409;
      throw err;
    }

    const t1 = latestReading.tanks?.T1;
    if (!t1 || !t1.valid || t1.levelPct === null) {
      const err = new Error('Safety interlock: Source Tank T1 sensor (LS-01) has no valid calibrated reading.');
      err.statusCode = 409;
      throw err;
    }

    if (t1.levelPct < minSourcePct) {
      const err = new Error(
        `Safety interlock: Source Tank T1 level (${t1.levelPct}%) is below minimum safe threshold (${minSourcePct}%).`
      );
      err.statusCode = 409;
      throw err;
    }

    if (commandType === 'PUMP_ON') {
      const v1 = device.reportedState?.valve1Open === true;
      const v2 = device.reportedState?.valve2Open === true;
      if (!v1 && !v2) {
        const err = new Error('Safety interlock: Cannot start pump with both valves (V-01 and V-02) closed.');
        err.statusCode = 409;
        throw err;
      }
      if (sequentialOnly && v1 && v2) {
        const err = new Error('Safety interlock: Both valves are reported open; sequential mode allows only one active pipeline.');
        err.statusCode = 409;
        throw err;
      }
    }
  }

  if (commandType === 'EMERGENCY_STOP') {
    safetyNote = 'Emergency stop prioritized.';
  }

  const { commandExpirySeconds } = getEnv();
  const now = new Date();
  const command = await HardwareCommand.create({
    deviceId,
    commandType,
    targetId,
    payload,
    status: COMMAND_LIFECYCLE.PENDING,
    requestedBy: user._id,
    requestedAt: now,
    expiresAt: new Date(now.getTime() + commandExpirySeconds * 1000),
    safetyCheckNote: safetyNote
  });

  emitRealtimeEvent('command:created', command);

  await recordActivity({
    user,
    action: 'COMMAND_QUEUED',
    resourceType: 'HardwareCommand',
    resourceId: command._id.toString(),
    details: { commandType, targetId, payload }
  });

  return command;
}

export async function dispatchNextQueuedSession({ deviceId = 'MCU-01', user }) {
  const activeOrStarting = await FillingSession.findOne({
    status: { $in: ['STARTING', 'ACTIVE'] }
  });
  if (activeOrStarting) {
    return null;
  }

  const nextSession = await FillingSession.findOne({ status: 'QUEUED' }).sort({
    priority: 1,
    queuedAt: 1
  });
  if (!nextSession) {
    return null;
  }

  try {
    const command = await validateAndQueueCommand({
      deviceId,
      commandType: 'START_FILL_SESSION',
      targetId: nextSession.valveId,
      payload: {
        sessionId: nextSession._id.toString(),
        sessionCode: nextSession.sessionCode,
        industryCode: nextSession.industryCode,
        tankId: nextSession.tankId,
        valveId: nextSession.valveId,
        targetLevelPct: nextSession.targetLevelPct,
        maxRuntimeSec: nextSession.maxRuntimeSec
      },
      user
    });

    nextSession.status = 'STARTING';
    nextSession.commandId = command._id;
    await nextSession.save();
    emitRealtimeEvent('session:updated', nextSession);
    return nextSession;
  } catch (err) {
    nextSession.status = 'FAILED';
    nextSession.abortReason = err.message;
    nextSession.endedAt = new Date();
    await nextSession.save();
    emitRealtimeEvent('session:updated', nextSession);
    return null;
  }
}

export async function expireStaleCommands() {
  const now = new Date();
  const expired = await HardwareCommand.find({
    status: { $in: [COMMAND_LIFECYCLE.PENDING, COMMAND_LIFECYCLE.SENT] },
    expiresAt: { $lt: now }
  });

  for (const cmd of expired) {
    cmd.status = COMMAND_LIFECYCLE.EXPIRED;
    cmd.rejectionReason = 'No acknowledgement received from hardware before expiry window.';
    await cmd.save();
    emitRealtimeEvent('command:updated', cmd);
  }
}

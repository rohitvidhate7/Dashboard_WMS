import express from 'express';
import { COMMAND_LIFECYCLE, ROLES } from '../config/constants.js';
import { requireAuth, requireDeviceAuth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { Device } from '../models/Device.js';
import { HardwareCommand } from '../models/HardwareCommand.js';
import { PumpLog } from '../models/PumpLog.js';
import { ValveLog } from '../models/ValveLog.js';
import { FillingSession } from '../models/FillingSession.js';
import { processHardwareTelemetry } from '../services/telemetryService.js';
import { evaluateDeviceConnectivity, getFreshnessSettings } from '../services/deviceStatusService.js';
import { autoResolveAlerts } from '../services/alertService.js';
import { emitRealtimeEvent } from '../services/socketService.js';
import { generateDeviceApiKey } from '../utils/crypto.js';
import { recordActivity } from '../utils/audit.js';

const router = express.Router();

router.post(
  '/telemetry',
  requireDeviceAuth,
  asyncHandler(async (req, res) => {
    const reading = await processHardwareTelemetry({
      device: req.device,
      payload: req.body,
      ipAddress: req.ip
    });
    return res.status(201).json({
      accepted: true,
      readingId: reading._id,
      sequenceId: reading.sequenceId,
      communicationStatus: reading.communicationStatus,
      receivedAt: reading.receivedAt
    });
  })
);

router.post(
  '/heartbeat',
  requireDeviceAuth,
  asyncHandler(async (req, res) => {
    const now = new Date();
    const { wifiRssiDbm, uptimeSec, stm32Connected, firmwareVersion } = req.body || {};

    req.device.lastHeartbeatAt = now;
    req.device.wifiConnected = true;
    if (typeof stm32Connected === 'boolean') req.device.stm32Connected = stm32Connected;
    if (typeof wifiRssiDbm === 'number') req.device.wifiRssiDbm = wifiRssiDbm;
    if (typeof uptimeSec === 'number') req.device.uptimeSec = uptimeSec;
    if (typeof firmwareVersion === 'string' && firmwareVersion.trim()) {
      req.device.firmwareVersion = firmwareVersion.trim();
    }
    if (req.ip) req.device.ipAddress = req.ip;
    await req.device.save();

    await autoResolveAlerts({ alertType: 'DEVICE_OFFLINE', sourceId: req.device.deviceId });
    await autoResolveAlerts({ alertType: 'ESP8266_DISCONNECTED', sourceId: req.device.deviceId });

    emitRealtimeEvent('device:status', {
      deviceId: req.device.deviceId,
      status: 'ONLINE',
      online: true,
      lastHeartbeatAt: now,
      wifiRssiDbm: req.device.wifiRssiDbm,
      uptimeSec: req.device.uptimeSec,
      stm32Connected: req.device.stm32Connected
    });

    return res.json({
      ok: true,
      deviceId: req.device.deviceId,
      serverTimeUtc: now.toISOString()
    });
  })
);

router.get(
  '/commands/poll',
  requireDeviceAuth,
  asyncHandler(async (req, res) => {
    const now = new Date();
    const pending = await HardwareCommand.find({
      deviceId: req.device.deviceId,
      status: COMMAND_LIFECYCLE.PENDING,
      expiresAt: { $gt: now }
    }).sort({ requestedAt: 1 });

    const dispatched = [];
    for (const cmd of pending) {
      cmd.status = COMMAND_LIFECYCLE.SENT;
      cmd.sentAt = now;
      await cmd.save();
      emitRealtimeEvent('command:updated', cmd);
      dispatched.push({
        commandId: cmd._id,
        commandType: cmd.commandType,
        targetId: cmd.targetId,
        payload: cmd.payload,
        requestedAt: cmd.requestedAt,
        expiresAt: cmd.expiresAt
      });
    }

    return res.json({ commands: dispatched });
  })
);

router.post(
  '/commands/:id/ack',
  requireDeviceAuth,
  asyncHandler(async (req, res) => {
    const cmd = await HardwareCommand.findOne({
      _id: req.params.id,
      deviceId: req.device.deviceId
    });
    if (!cmd) {
      return res.status(404).json({ message: 'Command not found for this device.' });
    }

    const { status, feedbackVerified = false, details = null, rejectionReason = null } = req.body || {};
    const allowedAckStatuses = [
      COMMAND_LIFECYCLE.ACKNOWLEDGED,
      COMMAND_LIFECYCLE.EXECUTED,
      COMMAND_LIFECYCLE.REJECTED
    ];
    if (!allowedAckStatuses.includes(status)) {
      return res.status(400).json({
        message: `Invalid ack status. Allowed: ${allowedAckStatuses.join(', ')}`
      });
    }

    const now = new Date();
    cmd.status = status;
    cmd.feedbackVerified = Boolean(feedbackVerified);
    cmd.hardwareAckPayload = details;

    if (status === COMMAND_LIFECYCLE.ACKNOWLEDGED) {
      cmd.acknowledgedAt = now;
    } else if (status === COMMAND_LIFECYCLE.EXECUTED) {
      if (!cmd.acknowledgedAt) cmd.acknowledgedAt = now;
      cmd.executedAt = now;
    } else if (status === COMMAND_LIFECYCLE.REJECTED) {
      cmd.rejectionReason = rejectionReason || 'Rejected by STM32 safety logic.';
    }

    await cmd.save();
    emitRealtimeEvent('command:updated', cmd);

    if (status === COMMAND_LIFECYCLE.EXECUTED) {
      if (['PUMP_ON', 'PUMP_OFF', 'EMERGENCY_STOP', 'SET_MODE'].includes(cmd.commandType)) {
        await PumpLog.create({
          pumpId: 'PUMP-01',
          deviceId: req.device.deviceId,
          eventType:
            cmd.commandType === 'PUMP_ON'
              ? 'START'
              : cmd.commandType === 'EMERGENCY_STOP'
              ? 'EMERGENCY_STOP'
              : cmd.commandType === 'SET_MODE'
              ? 'MODE_CHANGE'
              : 'STOP',
          runningState: cmd.commandType === 'PUMP_ON' ? true : cmd.commandType === 'SET_MODE' ? null : false,
          feedbackVerified: Boolean(feedbackVerified),
          commandId: cmd._id,
          source: 'COMMAND_ACK',
          details: `Hardware confirmed ${cmd.commandType}`,
          occurredAt: now
        });
      }

      if (['VALVE_OPEN', 'VALVE_CLOSE'].includes(cmd.commandType)) {
        await ValveLog.create({
          valveId: cmd.targetId,
          pipelineId: cmd.targetId === 'V-01' ? 'PIPELINE-1' : 'PIPELINE-2',
          deviceId: req.device.deviceId,
          eventType: cmd.commandType === 'VALVE_OPEN' ? 'OPEN' : 'CLOSE',
          isOpen: cmd.commandType === 'VALVE_OPEN',
          feedbackVerified: Boolean(feedbackVerified),
          commandId: cmd._id,
          source: 'COMMAND_ACK',
          details: `Hardware confirmed ${cmd.commandType} on ${cmd.targetId}`,
          occurredAt: now
        });
      }

      if (cmd.commandType === 'START_FILL_SESSION' && cmd.payload?.sessionId) {
        await FillingSession.updateOne(
          { _id: cmd.payload.sessionId, status: 'STARTING' },
          { $set: { status: 'ACTIVE', startedAt: now } }
        );
      }
    }

    if (status === COMMAND_LIFECYCLE.REJECTED && cmd.payload?.sessionId) {
      await FillingSession.updateOne(
        { _id: cmd.payload.sessionId },
        {
          $set: {
            status: 'FAILED',
            abortReason: cmd.rejectionReason,
            endedAt: now
          }
        }
      );
    }

    return res.json({ ok: true, command: cmd });
  })
);

router.get(
  '/status',
  requireAuth,
  asyncHandler(async (req, res) => {
    const devices = await Device.find().lean();
    const { heartbeatOfflineSec, telemetryStaleSec } = await getFreshnessSettings();
    const now = new Date();

    const result = devices.map((d) => {
      const connectivity = evaluateDeviceConnectivity(d, heartbeatOfflineSec, now);
      return {
        ...d,
        connectivity,
        telemetryStaleSec,
        heartbeatOfflineSec
      };
    });

    return res.json({ devices: result });
  })
);

router.post(
  '/devices/:deviceId/rotate-key',
  requireAuth,
  requireRole(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const device = await Device.findOne({ deviceId: req.params.deviceId });
    if (!device) {
      return res.status(404).json({ message: 'Device not found.' });
    }

    const generated = generateDeviceApiKey();
    device.apiKeyHash = generated.hash;
    device.apiKeyPrefix = generated.prefix;
    await device.save();

    await recordActivity({
      user: req.user,
      action: 'DEVICE_KEY_ROTATED',
      resourceType: 'Device',
      resourceId: device.deviceId,
      ipAddress: req.ip
    });

    return res.json({
      deviceId: device.deviceId,
      apiKeyPrefix: device.apiKeyPrefix,
      rawKey: generated.rawKey,
      notice: 'Store this key securely in ESP8266 firmware. It will not be shown again.'
    });
  })
);

export default router;

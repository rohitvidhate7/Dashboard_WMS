import crypto from 'crypto';
import express from 'express';
import { ROLES } from '../config/constants.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { HardwareCommand } from '../models/HardwareCommand.js';
import { PumpLog } from '../models/PumpLog.js';
import { ValveLog } from '../models/ValveLog.js';
import { FillingSession } from '../models/FillingSession.js';
import { dispatchNextQueuedSession, validateAndQueueCommand } from '../services/safetyService.js';
import { emitRealtimeEvent } from '../services/socketService.js';
import { toIstDateParts } from '../utils/time.js';
import { recordActivity } from '../utils/audit.js';

const router = express.Router();

router.post(
  '/pump',
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.OPERATOR),
  asyncHandler(async (req, res) => {
    const { action, mode } = req.body || {};
    const allowed = ['PUMP_ON', 'PUMP_OFF', 'EMERGENCY_STOP', 'SET_MODE'];
    if (!allowed.includes(action)) {
      return res.status(400).json({ message: `Invalid pump action. Allowed: ${allowed.join(', ')}` });
    }

    const payload = action === 'SET_MODE' ? { mode: mode === 'AUTO' ? 'AUTO' : 'MANUAL' } : {};
    const command = await validateAndQueueCommand({
      deviceId: 'MCU-01',
      commandType: action,
      targetId: 'PUMP-01',
      payload,
      user: req.user
    });

    return res.status(202).json({
      message: 'Command queued; awaiting physical STM32 acknowledgement and execution confirmation.',
      command
    });
  })
);

router.post(
  '/valve',
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.OPERATOR),
  asyncHandler(async (req, res) => {
    const { valveId, action } = req.body || {};
    if (!['V-01', 'V-02'].includes(valveId)) {
      return res.status(400).json({ message: 'valveId must be V-01 or V-02.' });
    }
    if (!['VALVE_OPEN', 'VALVE_CLOSE'].includes(action)) {
      return res.status(400).json({ message: 'action must be VALVE_OPEN or VALVE_CLOSE.' });
    }

    const command = await validateAndQueueCommand({
      deviceId: 'MCU-01',
      commandType: action,
      targetId: valveId,
      payload: { valveId },
      user: req.user
    });

    return res.status(202).json({
      message: 'Valve command queued; awaiting physical STM32 acknowledgement.',
      command
    });
  })
);

router.get(
  '/commands',
  requireAuth,
  asyncHandler(async (req, res) => {
    const limit = Math.min(Math.max(Number(req.query.limit || 100), 1), 500);
    const commands = await HardwareCommand.find()
      .populate('requestedBy', 'name email role')
      .sort({ requestedAt: -1 })
      .limit(limit)
      .lean();
    return res.json({ commands });
  })
);

router.get(
  '/pump-logs',
  requireAuth,
  asyncHandler(async (req, res) => {
    const limit = Math.min(Math.max(Number(req.query.limit || 100), 1), 500);
    const logs = await PumpLog.find().sort({ occurredAt: -1 }).limit(limit).lean();
    return res.json({ logs });
  })
);

router.get(
  '/valve-logs',
  requireAuth,
  asyncHandler(async (req, res) => {
    const limit = Math.min(Math.max(Number(req.query.limit || 100), 1), 500);
    const query = {};
    if (req.query.valveId) query.valveId = req.query.valveId.toString();
    const logs = await ValveLog.find(query).sort({ occurredAt: -1 }).limit(limit).lean();
    return res.json({ logs });
  })
);

router.get(
  '/sessions',
  requireAuth,
  asyncHandler(async (req, res) => {
    const sessions = await FillingSession.find()
      .populate('requestedBy', 'name email')
      .sort({ queuedAt: -1 })
      .limit(200)
      .lean();
    return res.json({ sessions });
  })
);

router.post(
  '/sessions',
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.OPERATOR),
  asyncHandler(async (req, res) => {
    const { industryCode, targetLevelPct, maxRuntimeSec = 600, priority = 5 } = req.body || {};
    if (!['IND-1', 'IND-2'].includes(industryCode)) {
      return res.status(400).json({ message: 'industryCode must be IND-1 or IND-2.' });
    }

    const isInd1 = industryCode === 'IND-1';
    const ist = toIstDateParts(new Date());
    const sessionCode = `FIL-${ist.istDate.replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const session = await FillingSession.create({
      sessionCode,
      industryCode,
      tankId: isInd1 ? 'T2' : 'T3',
      pipelineId: isInd1 ? 'PIPELINE-1' : 'PIPELINE-2',
      valveId: isInd1 ? 'V-01' : 'V-02',
      flowSensorId: isInd1 ? 'FS-01' : 'FS-02',
      triggerType: 'MANUAL',
      status: 'QUEUED',
      priority: Number(priority),
      targetLevelPct: targetLevelPct !== undefined && targetLevelPct !== null ? Number(targetLevelPct) : null,
      maxRuntimeSec: Number(maxRuntimeSec),
      requestedBy: req.user._id
    });

    emitRealtimeEvent('session:updated', session);

    await recordActivity({
      user: req.user,
      action: 'FILLING_SESSION_QUEUED',
      resourceType: 'FillingSession',
      resourceId: session._id.toString(),
      details: { industryCode, sessionCode }
    });

    const dispatched = await dispatchNextQueuedSession({ deviceId: 'MCU-01', user: req.user });
    return res.status(201).json({
      session: dispatched && dispatched._id.equals(session._id) ? dispatched : session
    });
  })
);

router.post(
  '/sessions/:id/abort',
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.OPERATOR),
  asyncHandler(async (req, res) => {
    const session = await FillingSession.findById(req.params.id);
    if (!session) {
      return res.status(404).json({ message: 'Filling session not found.' });
    }

    if (session.status === 'QUEUED') {
      session.status = 'ABORTED';
      session.endedAt = new Date();
      session.abortReason = 'Cancelled from queue by operator.';
      await session.save();
      emitRealtimeEvent('session:updated', session);
      return res.json({ session });
    }

    if (['STARTING', 'ACTIVE'].includes(session.status)) {
      const command = await validateAndQueueCommand({
        deviceId: 'MCU-01',
        commandType: 'STOP_FILL_SESSION',
        targetId: session.valveId,
        payload: { sessionId: session._id.toString(), sessionCode: session.sessionCode },
        user: req.user
      });
      return res.status(202).json({
        message: 'Stop session command queued for hardware confirmation.',
        command,
        session
      });
    }

    return res.status(400).json({ message: `Cannot abort session in status ${session.status}.` });
  })
);

export default router;

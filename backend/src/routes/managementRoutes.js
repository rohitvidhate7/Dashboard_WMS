import express from 'express';
import bcrypt from 'bcryptjs';
import { ALERT_STATUSES, ROLES } from '../config/constants.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { Industry } from '../models/Industry.js';
import { Tank } from '../models/Tank.js';
import { Sensor } from '../models/Sensor.js';
import { Schedule } from '../models/Schedule.js';
import { Alert } from '../models/Alert.js';
import { Maintenance } from '../models/Maintenance.js';
import { User } from '../models/User.js';
import { LoginRequest } from '../models/LoginRequest.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { Setting } from '../models/Setting.js';
import { Reading } from '../models/Reading.js';
import { WaterRecord } from '../models/WaterRecord.js';
import { FillingSession } from '../models/FillingSession.js';
import { PumpLog } from '../models/PumpLog.js';
import { ValveLog } from '../models/ValveLog.js';
import { HardwareCommand } from '../models/HardwareCommand.js';
import { emitRealtimeEvent } from '../services/socketService.js';
import { recordActivity } from '../utils/audit.js';

const router = express.Router();

// Industries
router.get(
  '/industries',
  requireAuth,
  asyncHandler(async (req, res) => {
    const industries = await Industry.find().sort({ industryCode: 1 }).lean();
    return res.json({ industries });
  })
);

router.patch(
  '/industries/:industryCode',
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.OPERATOR),
  asyncHandler(async (req, res) => {
    const allowed = ['name', 'dailyQuotaLitres', 'priority', 'contactPerson', 'contactEmail', 'isActive'];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }

    const industry = await Industry.findOneAndUpdate(
      { industryCode: req.params.industryCode },
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!industry) return res.status(404).json({ message: 'Industry not found.' });

    await recordActivity({
      user: req.user,
      action: 'INDUSTRY_UPDATED',
      resourceType: 'Industry',
      resourceId: industry.industryCode,
      details: updates,
      ipAddress: req.ip
    });

    return res.json({ industry });
  })
);

// Tanks
router.get(
  '/tanks',
  requireAuth,
  asyncHandler(async (req, res) => {
    const tanks = await Tank.find().sort({ tankId: 1 }).lean();
    return res.json({ tanks });
  })
);

router.patch(
  '/tanks/:tankId',
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.OPERATOR),
  asyncHandler(async (req, res) => {
    const allowed = [
      'name',
      'capacityLitres',
      'heightCm',
      'crossSectionAreaCm2',
      'geometryType',
      'geometryConfigured',
      'lowLevelThresholdPct',
      'highLevelThresholdPct',
      'overflowThresholdPct'
    ];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }

    const tank = await Tank.findOneAndUpdate(
      { tankId: req.params.tankId },
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!tank) return res.status(404).json({ message: 'Tank not found.' });

    await recordActivity({
      user: req.user,
      action: 'TANK_CONFIG_UPDATED',
      resourceType: 'Tank',
      resourceId: tank.tankId,
      details: updates,
      ipAddress: req.ip
    });

    return res.json({ tank });
  })
);

// Sensors & Calibration
router.get(
  '/sensors',
  requireAuth,
  asyncHandler(async (req, res) => {
    const sensors = await Sensor.find().sort({ sensorId: 1 }).lean();
    return res.json({ sensors });
  })
);

router.patch(
  '/sensors/:sensorId',
  requireAuth,
  requireRole(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const sensor = await Sensor.findOne({ sensorId: req.params.sensorId });
    if (!sensor) return res.status(404).json({ message: 'Sensor not found.' });

    const { modelName, interfaceType, freshnessThresholdSec, isEnabled, maintenanceStatus, calibration } =
      req.body || {};

    if (modelName !== undefined) sensor.modelName = modelName;
    if (interfaceType !== undefined) sensor.interfaceType = interfaceType;
    if (freshnessThresholdSec !== undefined) sensor.freshnessThresholdSec = freshnessThresholdSec;
    if (isEnabled !== undefined) sensor.isEnabled = isEnabled;
    if (maintenanceStatus !== undefined) sensor.maintenanceStatus = maintenanceStatus;

    if (calibration && typeof calibration === 'object') {
      sensor.calibration = {
        ...sensor.calibration.toObject(),
        ...calibration,
        calibratedAt: calibration.isCalibrated ? new Date() : sensor.calibration.calibratedAt,
        calibratedBy: calibration.isCalibrated ? req.user.email : sensor.calibration.calibratedBy
      };
    }

    await sensor.save();

    await recordActivity({
      user: req.user,
      action: 'SENSOR_CALIBRATION_UPDATED',
      resourceType: 'Sensor',
      resourceId: sensor.sensorId,
      details: { modelName: sensor.modelName, interfaceType: sensor.interfaceType, calibration: sensor.calibration },
      ipAddress: req.ip
    });

    return res.json({ sensor });
  })
);

// Schedules
router.get(
  '/schedules',
  requireAuth,
  asyncHandler(async (req, res) => {
    const schedules = await Schedule.find().sort({ priority: 1, startTimeIst: 1 }).lean();
    return res.json({ schedules });
  })
);

router.post(
  '/schedules',
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.OPERATOR),
  asyncHandler(async (req, res) => {
    const { name, industryCode, frequency, startTimeIst, dayOfMonth, targetLevelPct, maxRuntimeSec, priority } =
      req.body || {};

    if (!['IND-1', 'IND-2'].includes(industryCode)) {
      return res.status(400).json({ message: 'industryCode must be IND-1 or IND-2.' });
    }
    const isInd1 = industryCode === 'IND-1';

    const schedule = await Schedule.create({
      name,
      industryCode,
      tankId: isInd1 ? 'T2' : 'T3',
      pipelineId: isInd1 ? 'PIPELINE-1' : 'PIPELINE-2',
      valveId: isInd1 ? 'V-01' : 'V-02',
      frequency,
      startTimeIst,
      dayOfMonth: frequency === 'MONTHLY' ? dayOfMonth : null,
      targetLevelPct,
      maxRuntimeSec,
      priority,
      createdBy: req.user._id
    });

    await recordActivity({
      user: req.user,
      action: 'SCHEDULE_CREATED',
      resourceType: 'Schedule',
      resourceId: schedule._id.toString(),
      details: { name, industryCode, frequency, startTimeIst },
      ipAddress: req.ip
    });

    return res.status(201).json({ schedule });
  })
);

router.patch(
  '/schedules/:id',
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.OPERATOR),
  asyncHandler(async (req, res) => {
    const allowed = ['name', 'frequency', 'startTimeIst', 'dayOfMonth', 'targetLevelPct', 'maxRuntimeSec', 'priority', 'enabled'];
    const updates = {};
    for (const k of allowed) {
      if (req.body[k] !== undefined) updates[k] = req.body[k];
    }
    const schedule = await Schedule.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!schedule) return res.status(404).json({ message: 'Schedule not found.' });
    return res.json({ schedule });
  })
);

router.delete(
  '/schedules/:id',
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.OPERATOR),
  asyncHandler(async (req, res) => {
    const schedule = await Schedule.findByIdAndDelete(req.params.id);
    if (!schedule) return res.status(404).json({ message: 'Schedule not found.' });
    return res.json({ deleted: true });
  })
);

// Alerts
router.get(
  '/alerts',
  requireAuth,
  asyncHandler(async (req, res) => {
    const query = {};
    if (req.query.status) query.status = req.query.status.toString();
    if (req.query.severity) query.severity = req.query.severity.toString();
    const alerts = await Alert.find(query)
      .populate('acknowledgedBy', 'name email')
      .populate('resolvedBy', 'name email')
      .sort({ triggeredAt: -1 })
      .limit(300)
      .lean();
    return res.json({ alerts });
  })
);

router.post(
  '/alerts/:id/acknowledge',
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.OPERATOR),
  asyncHandler(async (req, res) => {
    const alert = await Alert.findById(req.params.id);
    if (!alert) return res.status(404).json({ message: 'Alert not found.' });

    alert.status = ALERT_STATUSES.ACKNOWLEDGED;
    alert.acknowledgedBy = req.user._id;
    alert.acknowledgedAt = new Date();
    await alert.save();
    emitRealtimeEvent('alert:updated', alert);

    return res.json({ alert });
  })
);

router.post(
  '/alerts/:id/resolve',
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.OPERATOR),
  asyncHandler(async (req, res) => {
    const alert = await Alert.findById(req.params.id);
    if (!alert) return res.status(404).json({ message: 'Alert not found.' });

    alert.status = ALERT_STATUSES.RESOLVED;
    alert.resolvedBy = req.user._id;
    alert.resolvedAt = new Date();
    alert.resolutionNote = req.body?.resolutionNote || 'Resolved by operator.';
    await alert.save();
    emitRealtimeEvent('alert:updated', alert);

    return res.json({ alert });
  })
);

// Maintenance
router.get(
  '/maintenance',
  requireAuth,
  asyncHandler(async (req, res) => {
    const records = await Maintenance.find().sort({ scheduledDate: -1 }).limit(200).lean();
    return res.json({ records });
  })
);

router.post(
  '/maintenance',
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.OPERATOR),
  asyncHandler(async (req, res) => {
    const record = await Maintenance.create({
      ...req.body,
      createdBy: req.user._id
    });
    await recordActivity({
      user: req.user,
      action: 'MAINTENANCE_CREATED',
      resourceType: 'Maintenance',
      resourceId: record._id.toString(),
      details: { assetId: record.assetId, title: record.title }
    });
    return res.status(201).json({ record });
  })
);

router.patch(
  '/maintenance/:id',
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.OPERATOR),
  asyncHandler(async (req, res) => {
    const updates = { ...req.body };
    if (updates.status === 'COMPLETED' && !updates.completedDate) {
      updates.completedDate = new Date();
    }
    const record = await Maintenance.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!record) return res.status(404).json({ message: 'Maintenance record not found.' });
    return res.json({ record });
  })
);

// Users (Admin RBAC)
router.get(
  '/users',
  requireAuth,
  requireRole(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const users = await User.find().sort({ createdAt: -1 }).lean();
    return res.json({ users });
  })
);

router.post(
  '/users',
  requireAuth,
  requireRole(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const { name, email, password, role } = req.body || {};
    if (!name || !email || !password || String(password).length < 8) {
      return res.status(400).json({ message: 'Name, email, and password (min 8 chars) are required.' });
    }
    const passwordHash = await bcrypt.hash(String(password), 12);
    const user = await User.create({
      name,
      email: email.toLowerCase().trim(),
      passwordHash,
      role: Object.values(ROLES).includes(role) ? role : ROLES.VIEWER,
      isActive: true
    });

    await recordActivity({
      user: req.user,
      action: 'USER_CREATED',
      resourceType: 'User',
      resourceId: user._id.toString(),
      details: { email: user.email, role: user.role },
      ipAddress: req.ip
    });

    return res.status(201).json({
      user: { id: user._id, name: user.name, email: user.email, role: user.role, isActive: user.isActive }
    });
  })
);

router.patch(
  '/users/:id',
  requireAuth,
  requireRole(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const updates = {};
    if (req.body.name !== undefined) updates.name = req.body.name;
    if (req.body.role !== undefined && Object.values(ROLES).includes(req.body.role)) {
      updates.role = req.body.role;
    }
    if (req.body.isActive !== undefined) updates.isActive = Boolean(req.body.isActive);
    if (req.body.password && String(req.body.password).length >= 8) {
      updates.passwordHash = await bcrypt.hash(String(req.body.password), 12);
    }

    const user = await User.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true });
    if (!user) return res.status(404).json({ message: 'User not found.' });

    await recordActivity({
      user: req.user,
      action: 'USER_UPDATED',
      resourceType: 'User',
      resourceId: user._id.toString(),
      details: { role: user.role, isActive: user.isActive },
      ipAddress: req.ip
    });

    return res.json({ user });
  })
);

// Admin Login & Access Request Approvals
router.get(
  '/login-requests',
  requireAuth,
  requireRole(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const query = {};
    if (req.query.status) query.status = req.query.status.toString();
    const requests = await LoginRequest.find(query)
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return res.json({ requests });
  })
);

router.post(
  '/login-requests/:id/approve',
  requireAuth,
  requireRole(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const loginReq = await LoginRequest.findById(req.params.id);
    if (!loginReq) return res.status(404).json({ message: 'Login request not found.' });
    if (loginReq.status !== 'PENDING') {
      return res.status(400).json({ message: `Request is already ${loginReq.status}.` });
    }

    const assignedRole = [ROLES.OPERATOR, ROLES.VIEWER, ROLES.ADMIN].includes(req.body?.role)
      ? req.body.role
      : loginReq.requestedRole;

    const user = await User.findById(loginReq.userId);
    if (!user) return res.status(404).json({ message: 'Associated user not found.' });

    user.approvalStatus = 'APPROVED';
    user.isActive = true;
    user.role = assignedRole;
    await user.save();

    loginReq.status = 'APPROVED';
    loginReq.assignedRole = assignedRole;
    loginReq.reviewedBy = req.user._id;
    loginReq.reviewedAt = new Date();
    await loginReq.save();

    // Also approve any sibling pending requests for this user so no tab stays stuck waiting
    await LoginRequest.updateMany(
      { userId: loginReq.userId, status: 'PENDING', _id: { $ne: loginReq._id } },
      {
        $set: {
          status: 'APPROVED',
          assignedRole,
          reviewedBy: req.user._id,
          reviewedAt: loginReq.reviewedAt
        }
      }
    );

    emitRealtimeEvent('auth:login-request-updated', loginReq);

    await recordActivity({
      user: req.user,
      action: 'LOGIN_REQUEST_APPROVED',
      resourceType: 'LoginRequest',
      resourceId: loginReq._id.toString(),
      details: { email: loginReq.email, assignedRole, requestType: loginReq.requestType },
      ipAddress: req.ip
    });

    return res.json({ request: loginReq });
  })
);

router.post(
  '/login-requests/:id/reject',
  requireAuth,
  requireRole(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const loginReq = await LoginRequest.findById(req.params.id);
    if (!loginReq) return res.status(404).json({ message: 'Login request not found.' });
    if (loginReq.status !== 'PENDING') {
      return res.status(400).json({ message: `Request is already ${loginReq.status}.` });
    }

    const rejectionReason = (req.body?.rejectionReason || 'Rejected by Administrator.').toString().trim();
    const blockAccount = Boolean(req.body?.blockAccount) || loginReq.requestType === 'NEW_ACCOUNT';

    if (blockAccount) {
      await User.updateOne(
        { _id: loginReq.userId },
        { $set: { approvalStatus: 'REJECTED', isActive: false } }
      );
    }

    loginReq.status = 'REJECTED';
    loginReq.rejectionReason = rejectionReason;
    loginReq.reviewedBy = req.user._id;
    loginReq.reviewedAt = new Date();
    await loginReq.save();

    emitRealtimeEvent('auth:login-request-updated', loginReq);

    await recordActivity({
      user: req.user,
      action: 'LOGIN_REQUEST_REJECTED',
      resourceType: 'LoginRequest',
      resourceId: loginReq._id.toString(),
      details: { email: loginReq.email, rejectionReason, blockAccount },
      ipAddress: req.ip
    });

    return res.json({ request: loginReq });
  })
);

// Activity Logs
router.get(
  '/activity-logs',
  requireAuth,
  asyncHandler(async (req, res) => {
    const limit = Math.min(Math.max(Number(req.query.limit || 200), 1), 1000);
    const logs = await ActivityLog.find().sort({ createdAt: -1 }).limit(limit).lean();
    return res.json({ logs });
  })
);

// Settings
router.get(
  '/settings',
  requireAuth,
  asyncHandler(async (req, res) => {
    const settings = await Setting.find().sort({ category: 1, key: 1 }).lean();
    return res.json({ settings });
  })
);

router.put(
  '/settings',
  requireAuth,
  requireRole(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const { key, value } = req.body || {};
    if (!key) return res.status(400).json({ message: 'Setting key is required.' });

    const setting = await Setting.findOneAndUpdate(
      { key },
      { $set: { value, updatedBy: req.user._id } },
      { new: true }
    );
    if (!setting) return res.status(404).json({ message: 'Setting key not found.' });

    await recordActivity({
      user: req.user,
      action: 'SETTING_UPDATED',
      resourceType: 'Setting',
      resourceId: key,
      details: { value },
      ipAddress: req.ip
    });

    return res.json({ setting });
  })
);

// Reports summary strictly from real saved records
router.get(
  '/reports/summary',
  requireAuth,
  asyncHandler(async (req, res) => {
    const from = req.query.from ? new Date(req.query.from.toString()) : new Date(Date.now() - 30 * 86400000);
    const to = req.query.to ? new Date(req.query.to.toString()) : new Date();

    const [waterRecords, sessions, alerts, pumpLogs, valveLogs, readings] = await Promise.all([
      WaterRecord.find({ recordedAt: { $gte: from, $lte: to } }).sort({ recordedAt: -1 }).limit(2000).lean(),
      FillingSession.find({ queuedAt: { $gte: from, $lte: to } }).sort({ queuedAt: -1 }).limit(500).lean(),
      Alert.find({ triggeredAt: { $gte: from, $lte: to } }).sort({ triggeredAt: -1 }).limit(500).lean(),
      PumpLog.find({ occurredAt: { $gte: from, $lte: to } }).sort({ occurredAt: -1 }).limit(500).lean(),
      ValveLog.find({ occurredAt: { $gte: from, $lte: to } }).sort({ occurredAt: -1 }).limit(500).lean(),
      Reading.find({ receivedAt: { $gte: from, $lte: to } }).sort({ receivedAt: -1 }).limit(500).lean()
    ]);

    return res.json({
      range: { from: from.toISOString(), to: to.toISOString() },
      waterRecords,
      sessions,
      alerts,
      pumpLogs,
      valveLogs,
      readings
    });
  })
);

// Admin Database Backup Snapshot (JSON)
router.get(
  '/backup/export',
  requireAuth,
  requireRole(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const [industries, tanks, sensors, settings, schedules, maintenance, waterRecords, sessions, alerts, commands] =
      await Promise.all([
        Industry.find().lean(),
        Tank.find().lean(),
        Sensor.find().lean(),
        Setting.find().lean(),
        Schedule.find().lean(),
        Maintenance.find().lean(),
        WaterRecord.find().sort({ recordedAt: -1 }).limit(5000).lean(),
        FillingSession.find().sort({ queuedAt: -1 }).limit(1000).lean(),
        Alert.find().sort({ triggeredAt: -1 }).limit(1000).lean(),
        HardwareCommand.find().sort({ requestedAt: -1 }).limit(1000).lean()
      ]);

    await recordActivity({
      user: req.user,
      action: 'DATABASE_BACKUP_EXPORTED',
      resourceType: 'System',
      ipAddress: req.ip
    });

    return res.json({
      exportedAtUtc: new Date().toISOString(),
      collections: {
        industries,
        tanks,
        sensors,
        settings,
        schedules,
        maintenance,
        waterRecords,
        sessions,
        alerts,
        commands
      }
    });
  })
);

export default router;

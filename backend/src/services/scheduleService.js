import crypto from 'crypto';
import { Schedule } from '../models/Schedule.js';
import { FillingSession } from '../models/FillingSession.js';
import { Device } from '../models/Device.js';
import { User } from '../models/User.js';
import { ALERT_SEVERITIES, ROLES } from '../config/constants.js';
import { toIstDateParts } from '../utils/time.js';
import { evaluateDeviceConnectivity, getFreshnessSettings } from './deviceStatusService.js';
import { dispatchNextQueuedSession } from './safetyService.js';
import { raiseAlert } from './alertService.js';

export async function evaluateSchedules() {
  const now = new Date();
  const ist = toIstDateParts(now);
  const dayNum = Number(ist.istDate.split('-')[2]);

  const dueSchedules = await Schedule.find({
    enabled: true,
    startTimeIst: ist.istTime,
    lastTriggeredIstDate: { $ne: ist.istDate }
  });

  if (dueSchedules.length === 0) return;

  const device = await Device.findOne({ deviceId: 'MCU-01', isActive: true });
  const { heartbeatOfflineSec } = await getFreshnessSettings();
  const connectivity = evaluateDeviceConnectivity(device, heartbeatOfflineSec, now);
  const systemActor = await User.findOne({ role: ROLES.ADMIN, isActive: true });

  for (const sched of dueSchedules) {
    if (sched.frequency === 'MONTHLY' && sched.dayOfMonth !== dayNum) {
      continue;
    }

    sched.lastTriggeredIstDate = ist.istDate;

    if (!connectivity.online || !systemActor) {
      sched.lastStatus = 'MISSED';
      sched.missedCount = (sched.missedCount || 0) + 1;
      await sched.save();
      await raiseAlert({
        alertType: 'SCHEDULE_MISSED',
        severity: ALERT_SEVERITIES.HIGH,
        sourceId: sched._id.toString(),
        message: `Scheduled filling "${sched.name}" (${sched.industryCode}) missed: hardware device is OFFLINE.`
      });
      continue;
    }

    const sessionCode = `SCH-${ist.istDate.replace(/-/g, '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    await FillingSession.create({
      sessionCode,
      industryCode: sched.industryCode,
      tankId: sched.tankId,
      pipelineId: sched.pipelineId,
      valveId: sched.valveId,
      flowSensorId: sched.pipelineId === 'PIPELINE-1' ? 'FS-01' : 'FS-02',
      triggerType: 'SCHEDULED',
      scheduleId: sched._id,
      status: 'QUEUED',
      priority: sched.priority,
      targetLevelPct: sched.targetLevelPct,
      maxRuntimeSec: sched.maxRuntimeSec,
      requestedBy: systemActor._id
    });

    sched.lastRunAt = now;
    sched.lastStatus = 'QUEUED';
    await sched.save();
  }

  if (connectivity.online && systemActor) {
    await dispatchNextQueuedSession({ deviceId: 'MCU-01', user: systemActor });
  }
}

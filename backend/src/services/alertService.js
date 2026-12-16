import nodemailer from 'nodemailer';
import { Alert } from '../models/Alert.js';
import { Setting } from '../models/Setting.js';
import { ALERT_STATUSES } from '../config/constants.js';
import { getEnv } from '../config/env.js';
import { emitRealtimeEvent } from './socketService.js';

async function maybeSendAlertEmail(alert) {
  try {
    const env = getEnv();
    if (!env.smtpHost || !env.smtpUser || !env.smtpPass || !env.alertEmailFrom) {
      return;
    }

    const emailEnabledSetting = await Setting.findOne({ key: 'alerts.emailEnabled' }).lean();
    if (!emailEnabledSetting?.value) {
      return;
    }

    const recipientsSetting = await Setting.findOne({ key: 'alerts.recipients' }).lean();
    const recipients = Array.isArray(recipientsSetting?.value) ? recipientsSetting.value.filter(Boolean) : [];
    if (recipients.length === 0) {
      return;
    }

    const transporter = nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpPort === 465,
      auth: { user: env.smtpUser, pass: env.smtpPass }
    });

    await transporter.sendMail({
      from: env.alertEmailFrom,
      to: recipients.join(','),
      subject: `[AquaMonitor ${alert.severity}] ${alert.alertType} (${alert.sourceId})`,
      text: `${alert.message}\n\nSource: ${alert.sourceId}\nSeverity: ${alert.severity}\nTriggered (UTC): ${alert.triggeredAt.toISOString()}`
    });
  } catch (err) {
    console.error('[AlertEmail] Dispatch failed:', err.message);
  }
}

export async function raiseAlert({ alertType, severity, sourceId, message, details = {} }) {
  const existing = await Alert.findOne({
    alertType,
    sourceId,
    status: { $in: [ALERT_STATUSES.ACTIVE, ALERT_STATUSES.ACKNOWLEDGED] }
  });

  if (existing) {
    return existing;
  }

  const alert = await Alert.create({
    alertType,
    severity,
    status: ALERT_STATUSES.ACTIVE,
    sourceId,
    message,
    details,
    triggeredAt: new Date()
  });

  emitRealtimeEvent('alert:new', alert);

  if (severity === 'CRITICAL' || severity === 'HIGH') {
    await maybeSendAlertEmail(alert);
  }

  return alert;
}

export async function autoResolveAlerts({ alertType, sourceId, note = 'Condition cleared by live hardware telemetry.' }) {
  const activeAlerts = await Alert.find({
    alertType,
    sourceId,
    status: { $in: [ALERT_STATUSES.ACTIVE, ALERT_STATUSES.ACKNOWLEDGED] }
  });

  if (activeAlerts.length === 0) return;

  const now = new Date();
  for (const alert of activeAlerts) {
    alert.status = ALERT_STATUSES.RESOLVED;
    alert.resolvedAt = now;
    alert.resolutionNote = note;
    await alert.save();
    emitRealtimeEvent('alert:updated', alert);
  }
}

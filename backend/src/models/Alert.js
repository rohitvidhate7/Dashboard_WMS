import mongoose from 'mongoose';
import { ALERT_SEVERITIES, ALERT_STATUSES } from '../config/constants.js';

const alertSchema = new mongoose.Schema(
  {
    alertType: {
      type: String,
      enum: [
        'LOW_SOURCE_WATER',
        'LOW_DESTINATION_LEVEL',
        'TANK_OVERFLOW',
        'PUMP_OVERCURRENT',
        'PUMP_LOW_CURRENT',
        'NO_WATER_FLOW',
        'UNEXPECTED_WATER_FLOW',
        'POSSIBLE_LEAKAGE',
        'SENSOR_FAILURE',
        'SENSOR_OFFLINE',
        'DEVICE_OFFLINE',
        'ESP8266_DISCONNECTED',
        'BACKEND_FAILURE',
        'SCHEDULE_MISSED',
        'SCHEDULE_FAILED',
        'SAFETY_TRIP'
      ],
      required: true
    },
    severity: {
      type: String,
      enum: Object.values(ALERT_SEVERITIES),
      required: true
    },
    status: {
      type: String,
      enum: Object.values(ALERT_STATUSES),
      default: ALERT_STATUSES.ACTIVE,
      required: true
    },
    sourceId: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    details: { type: mongoose.Schema.Types.Mixed, default: {} },
    triggeredAt: { type: Date, default: Date.now, required: true },
    acknowledgedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    acknowledgedAt: { type: Date, default: null },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    resolvedAt: { type: Date, default: null },
    resolutionNote: { type: String, default: '' }
  },
  { timestamps: true }
);

alertSchema.index({ status: 1, severity: 1, triggeredAt: -1 });
alertSchema.index({ alertType: 1, sourceId: 1, status: 1 });

export const Alert = mongoose.model('Alert', alertSchema);

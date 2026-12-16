import mongoose from 'mongoose';
import { COMMAND_LIFECYCLE } from '../config/constants.js';

const hardwareCommandSchema = new mongoose.Schema(
  {
    deviceId: { type: String, required: true, trim: true },
    commandType: {
      type: String,
      enum: [
        'PUMP_ON',
        'PUMP_OFF',
        'EMERGENCY_STOP',
        'SET_MODE',
        'VALVE_OPEN',
        'VALVE_CLOSE',
        'START_FILL_SESSION',
        'STOP_FILL_SESSION',
        'BUZZER_SILENCE'
      ],
      required: true
    },
    targetId: { type: String, required: true, trim: true },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    status: {
      type: String,
      enum: Object.values(COMMAND_LIFECYCLE),
      default: COMMAND_LIFECYCLE.PENDING,
      required: true
    },
    feedbackVerified: { type: Boolean, default: false },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    requestedAt: { type: Date, default: Date.now, required: true },
    sentAt: { type: Date, default: null },
    acknowledgedAt: { type: Date, default: null },
    executedAt: { type: Date, default: null },
    expiresAt: { type: Date, required: true },
    hardwareAckPayload: { type: mongoose.Schema.Types.Mixed, default: null },
    rejectionReason: { type: String, default: null },
    safetyCheckNote: { type: String, default: '' }
  },
  { timestamps: true }
);

hardwareCommandSchema.index({ deviceId: 1, status: 1, requestedAt: 1 });
hardwareCommandSchema.index({ requestedAt: -1 });

export const HardwareCommand = mongoose.model('HardwareCommand', hardwareCommandSchema);

import mongoose from 'mongoose';

const pumpLogSchema = new mongoose.Schema(
  {
    pumpId: { type: String, default: 'PUMP-01', required: true },
    deviceId: { type: String, required: true },
    eventType: {
      type: String,
      enum: ['START', 'STOP', 'EMERGENCY_STOP', 'FAULT', 'MODE_CHANGE'],
      required: true
    },
    mode: { type: String, enum: ['MANUAL', 'AUTO', 'UNKNOWN'], default: 'UNKNOWN' },
    runningState: { type: Boolean, default: null },
    feedbackVerified: { type: Boolean, default: false },
    currentAmps: { type: Number, default: null },
    durationSec: { type: Number, default: null },
    commandId: { type: mongoose.Schema.Types.ObjectId, ref: 'HardwareCommand', default: null },
    source: {
      type: String,
      enum: ['HARDWARE_TELEMETRY', 'COMMAND_ACK'],
      required: true
    },
    details: { type: String, default: '' },
    occurredAt: { type: Date, default: Date.now, required: true }
  },
  { timestamps: true }
);

pumpLogSchema.index({ occurredAt: -1 });

export const PumpLog = mongoose.model('PumpLog', pumpLogSchema);

import mongoose from 'mongoose';

const valveLogSchema = new mongoose.Schema(
  {
    valveId: { type: String, enum: ['V-01', 'V-02'], required: true },
    pipelineId: { type: String, enum: ['PIPELINE-1', 'PIPELINE-2'], required: true },
    deviceId: { type: String, required: true },
    eventType: { type: String, enum: ['OPEN', 'CLOSE', 'FAULT'], required: true },
    isOpen: { type: Boolean, default: null },
    feedbackVerified: { type: Boolean, default: false },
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

valveLogSchema.index({ valveId: 1, occurredAt: -1 });

export const ValveLog = mongoose.model('ValveLog', valveLogSchema);

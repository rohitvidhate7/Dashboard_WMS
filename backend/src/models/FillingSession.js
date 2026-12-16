import mongoose from 'mongoose';

const fillingSessionSchema = new mongoose.Schema(
  {
    sessionCode: { type: String, required: true, unique: true, trim: true },
    industryCode: { type: String, enum: ['IND-1', 'IND-2'], required: true },
    tankId: { type: String, enum: ['T2', 'T3'], required: true },
    pipelineId: { type: String, enum: ['PIPELINE-1', 'PIPELINE-2'], required: true },
    valveId: { type: String, enum: ['V-01', 'V-02'], required: true },
    flowSensorId: { type: String, enum: ['FS-01', 'FS-02'], required: true },
    triggerType: { type: String, enum: ['MANUAL', 'SCHEDULED', 'AUTO'], required: true },
    scheduleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Schedule', default: null },
    commandId: { type: mongoose.Schema.Types.ObjectId, ref: 'HardwareCommand', default: null },
    status: {
      type: String,
      enum: ['QUEUED', 'STARTING', 'ACTIVE', 'COMPLETED', 'ABORTED', 'FAILED'],
      default: 'QUEUED',
      required: true
    },
    priority: { type: Number, default: 5, min: 1, max: 10 },
    targetLevelPct: { type: Number, default: null, min: 0, max: 100 },
    maxRuntimeSec: { type: Number, default: 600, min: 10 },
    queuedAt: { type: Date, default: Date.now },
    startedAt: { type: Date, default: null },
    endedAt: { type: Date, default: null },
    durationSec: { type: Number, default: null, min: 0 },
    startTankLevelPct: { type: Number, default: null },
    endTankLevelPct: { type: Number, default: null },
    totalSuppliedLitres: { type: Number, default: 0, min: 0 },
    avgFlowRateLpm: { type: Number, default: null },
    maxFlowRateLpm: { type: Number, default: null },
    avgCurrentAmps: { type: Number, default: null },
    sampleCount: { type: Number, default: 0 },
    abortReason: { type: String, default: null },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
);

fillingSessionSchema.index({ status: 1, priority: 1, queuedAt: 1 });
fillingSessionSchema.index({ startedAt: -1 });

export const FillingSession = mongoose.model('FillingSession', fillingSessionSchema);

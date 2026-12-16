import mongoose from 'mongoose';

const scheduleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    industryCode: { type: String, enum: ['IND-1', 'IND-2'], required: true },
    tankId: { type: String, enum: ['T2', 'T3'], required: true },
    pipelineId: { type: String, enum: ['PIPELINE-1', 'PIPELINE-2'], required: true },
    valveId: { type: String, enum: ['V-01', 'V-02'], required: true },
    frequency: { type: String, enum: ['DAILY', 'MONTHLY'], required: true },
    startTimeIst: {
      type: String,
      required: true,
      match: [/^\d{2}:\d{2}$/, 'startTimeIst must be HH:mm']
    },
    dayOfMonth: { type: Number, default: null, min: 1, max: 31 },
    targetLevelPct: { type: Number, required: true, min: 10, max: 100 },
    maxRuntimeSec: { type: Number, required: true, min: 30, max: 7200 },
    priority: { type: Number, default: 5, min: 1, max: 10 },
    enabled: { type: Boolean, default: true },
    lastTriggeredIstDate: { type: String, default: null },
    lastRunAt: { type: Date, default: null },
    lastStatus: {
      type: String,
      enum: ['NEVER_RUN', 'QUEUED', 'EXECUTED', 'MISSED', 'FAILED'],
      default: 'NEVER_RUN'
    },
    missedCount: { type: Number, default: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
);

scheduleSchema.index({ enabled: 1, frequency: 1, priority: 1 });

export const Schedule = mongoose.model('Schedule', scheduleSchema);

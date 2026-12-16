import mongoose from 'mongoose';

const waterRecordSchema = new mongoose.Schema(
  {
    deviceId: { type: String, required: true, trim: true },
    sequenceId: { type: Number, required: true, min: 0 },
    readingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Reading', required: true },
    pipelineId: { type: String, enum: ['PIPELINE-1', 'PIPELINE-2'], required: true },
    industryCode: { type: String, enum: ['IND-1', 'IND-2'], required: true },
    sensorId: { type: String, enum: ['FS-01', 'FS-02'], required: true },
    recordedAt: { type: Date, required: true },
    istDate: { type: String, required: true },
    istMonth: { type: String, required: true },
    istYear: { type: String, required: true },
    durationSec: { type: Number, default: null, min: 0 },
    pulseCountDelta: { type: Number, required: true, min: 0 },
    kFactorUsed: { type: Number, required: true, min: 0.001 },
    flowRateLpm: { type: Number, required: true, min: 0 },
    suppliedLitres: { type: Number, required: true, min: 0 },
    consumedLitres: { type: Number, default: null, min: 0 },
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'FillingSession', default: null }
  },
  { timestamps: true }
);

waterRecordSchema.index({ readingId: 1, sensorId: 1 }, { unique: true });
waterRecordSchema.index({ istDate: 1, industryCode: 1 });
waterRecordSchema.index({ istMonth: 1, industryCode: 1 });
waterRecordSchema.index({ istYear: 1, industryCode: 1 });
waterRecordSchema.index({ recordedAt: -1 });

export const WaterRecord = mongoose.model('WaterRecord', waterRecordSchema);

import mongoose from 'mongoose';

const tankReadingSubSchema = new mongoose.Schema(
  {
    sensorId: { type: String, required: true },
    rawValue: { type: Number, default: null },
    rawUnit: { type: String, default: null },
    distanceCm: { type: Number, default: null },
    waterHeightCm: { type: Number, default: null },
    levelPct: { type: Number, default: null },
    volumeLitres: { type: Number, default: null },
    valid: { type: Boolean, required: true, default: false },
    errorCode: { type: String, default: null }
  },
  { _id: false }
);

const flowReadingSubSchema = new mongoose.Schema(
  {
    sensorId: { type: String, required: true },
    pipelineId: { type: String, required: true },
    pulseCountDelta: { type: Number, default: null },
    pulseFrequencyHz: { type: Number, default: null },
    kFactorUsed: { type: Number, default: null },
    isCalibrated: { type: Boolean, default: false },
    flowRateLpm: { type: Number, default: null },
    deltaLitres: { type: Number, default: null },
    valid: { type: Boolean, required: true, default: false },
    errorCode: { type: String, default: null }
  },
  { _id: false }
);

const currentReadingSubSchema = new mongoose.Schema(
  {
    sensorId: { type: String, default: 'CS-01' },
    adcRaw: { type: Number, default: null },
    measuredVoltageV: { type: Number, default: null },
    currentAmps: { type: Number, default: null },
    isCalibrated: { type: Boolean, default: false },
    valid: { type: Boolean, required: true, default: false },
    errorCode: { type: String, default: null }
  },
  { _id: false }
);

const readingSchema = new mongoose.Schema(
  {
    deviceId: { type: String, required: true, trim: true },
    bootId: { type: String, default: 'default', trim: true },
    sequenceId: { type: Number, required: true, min: 0 },
    deviceTimestamp: { type: Date, required: true },
    receivedAt: { type: Date, required: true, default: Date.now },
    intervalSec: { type: Number, default: null, min: 0 },
    communicationStatus: {
      type: String,
      enum: ['VALID', 'PARTIAL_FAULT', 'INVALID'],
      required: true
    },
    wifiRssiDbm: { type: Number, default: null },
    stm32UptimeSec: { type: Number, default: null },
    tanks: {
      T1: { type: tankReadingSubSchema, required: true },
      T2: { type: tankReadingSubSchema, required: true },
      T3: { type: tankReadingSubSchema, required: true }
    },
    flows: {
      FS01: { type: flowReadingSubSchema, required: true },
      FS02: { type: flowReadingSubSchema, required: true }
    },
    current: { type: currentReadingSubSchema, required: true },
    actuators: {
      pumpRunning: { type: Boolean, default: null },
      pumpFeedbackVerified: { type: Boolean, default: false },
      pumpMode: { type: String, enum: ['MANUAL', 'AUTO', 'UNKNOWN'], default: 'UNKNOWN' },
      valve1Open: { type: Boolean, default: null },
      valve1FeedbackVerified: { type: Boolean, default: false },
      valve2Open: { type: Boolean, default: null },
      valve2FeedbackVerified: { type: Boolean, default: false },
      hardwareSafetyTripped: { type: Boolean, default: false },
      safetyReason: { type: String, default: null },
      buzzerActive: { type: Boolean, default: null }
    }
  },
  { timestamps: true }
);

readingSchema.index({ deviceId: 1, sequenceId: 1, deviceTimestamp: 1 }, { unique: true });
readingSchema.index({ deviceId: 1, receivedAt: -1 });
readingSchema.index({ receivedAt: -1 });

export const Reading = mongoose.model('Reading', readingSchema);

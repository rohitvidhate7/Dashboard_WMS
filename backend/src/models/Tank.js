import mongoose from 'mongoose';

const tankSchema = new mongoose.Schema(
  {
    tankId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    role: { type: String, enum: ['source', 'destination'], required: true },
    industryCode: { type: String, default: null },
    sensorId: { type: String, required: true, trim: true },
    capacityLitres: { type: Number, default: null, min: 0 },
    heightCm: { type: Number, default: null, min: 0 },
    crossSectionAreaCm2: { type: Number, default: null, min: 0 },
    geometryType: {
      type: String,
      enum: ['cylindrical', 'rectangular', 'unconfigured'],
      default: 'unconfigured'
    },
    geometryConfigured: { type: Boolean, default: false },
    lowLevelThresholdPct: { type: Number, default: 20, min: 0, max: 100 },
    highLevelThresholdPct: { type: Number, default: 90, min: 0, max: 100 },
    overflowThresholdPct: { type: Number, default: 98, min: 0, max: 100 }
  },
  { timestamps: true }
);

export const Tank = mongoose.model('Tank', tankSchema);

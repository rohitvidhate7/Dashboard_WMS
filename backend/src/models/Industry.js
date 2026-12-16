import mongoose from 'mongoose';

const industrySchema = new mongoose.Schema(
  {
    industryCode: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    tankId: { type: String, required: true, trim: true },
    pipelineId: { type: String, required: true, trim: true },
    valveId: { type: String, required: true, trim: true },
    flowSensorId: { type: String, required: true, trim: true },
    dailyQuotaLitres: { type: Number, default: null, min: 0 },
    priority: { type: Number, default: 1, min: 1, max: 10 },
    contactPerson: { type: String, default: '', trim: true },
    contactEmail: { type: String, default: '', trim: true },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

export const Industry = mongoose.model('Industry', industrySchema);

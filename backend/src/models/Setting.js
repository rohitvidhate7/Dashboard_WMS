import mongoose from 'mongoose';

const settingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, trim: true },
    category: {
      type: String,
      enum: ['SAFETY', 'FRESHNESS', 'ALERTS', 'SYSTEM'],
      default: 'SYSTEM'
    },
    value: { type: mongoose.Schema.Types.Mixed, required: true },
    description: { type: String, default: '' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
);

export const Setting = mongoose.model('Setting', settingSchema);

import mongoose from 'mongoose';

const maintenanceSchema = new mongoose.Schema(
  {
    assetType: {
      type: String,
      enum: ['PUMP', 'VALVE', 'SENSOR', 'CONTROLLER', 'TANK'],
      required: true
    },
    assetId: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    maintenanceType: {
      type: String,
      enum: ['PREVENTIVE', 'CORRECTIVE', 'CALIBRATION', 'INSPECTION'],
      required: true
    },
    status: {
      type: String,
      enum: ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'OVERDUE'],
      default: 'SCHEDULED'
    },
    scheduledDate: { type: Date, required: true },
    completedDate: { type: Date, default: null },
    performedBy: { type: String, default: '', trim: true },
    notes: { type: String, default: '', trim: true },
    nextDueDate: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  { timestamps: true }
);

maintenanceSchema.index({ assetType: 1, assetId: 1, scheduledDate: -1 });

export const Maintenance = mongoose.model('Maintenance', maintenanceSchema);

import mongoose from 'mongoose';

const sensorSchema = new mongoose.Schema(
  {
    sensorId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, enum: ['level', 'flow', 'current'], required: true },
    location: { type: String, required: true, trim: true },
    tankId: { type: String, default: null },
    pipelineId: { type: String, default: null },
    modelName: { type: String, default: 'UNCONFIGURED', trim: true },
    interfaceType: {
      type: String,
      enum: ['UNCONFIGURED', 'GPIO_ECHO', 'ADC', 'UART', 'PULSE_EXTI', 'I2C'],
      default: 'UNCONFIGURED'
    },
    unit: { type: String, required: true, trim: true },
    freshnessThresholdSec: { type: Number, default: 20, min: 1 },
    isEnabled: { type: Boolean, default: true },
    maintenanceStatus: {
      type: String,
      enum: ['OK', 'DUE', 'IN_MAINTENANCE', 'FAULT'],
      default: 'OK'
    },
    calibration: {
      isCalibrated: { type: Boolean, default: false },
      calibratedAt: { type: Date, default: null },
      calibratedBy: { type: String, default: null },
      notes: { type: String, default: '' },

      // Flow sensor calibration (YF-S201: Q = (f / K) * 60, V = N / K)
      pulsesPerLitre: { type: Number, default: null, min: 0.001 },

      // Level sensor calibration (configurable; never assume sensor part model)
      emptyDistanceCm: { type: Number, default: null, min: 0 },
      fullDistanceCm: { type: Number, default: null, min: 0 },
      offsetCm: { type: Number, default: 0 },

      // Current sensor calibration (ACS712: I = (Vout - Vzero) / Sensitivity)
      acsModel: { type: String, default: 'UNCONFIGURED', trim: true },
      vZeroVolts: { type: Number, default: null, min: 0 },
      sensitivityVPerA: { type: Number, default: null, min: 0.001 },
      adcResolutionBits: { type: Number, default: 12, min: 8, max: 24 },
      adcVrefVolts: { type: Number, default: 3.3, min: 1, max: 5.5 },
      voltageDividerRatio: { type: Number, default: null, min: 0.1, max: 5 },
      overcurrentThresholdA: { type: Number, default: null, min: 0.1 },
      dryRunCurrentThresholdA: { type: Number, default: null, min: 0 }
    }
  },
  { timestamps: true }
);

export const Sensor = mongoose.model('Sensor', sensorSchema);

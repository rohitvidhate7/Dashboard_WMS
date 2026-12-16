import mongoose from 'mongoose';

const deviceSchema = new mongoose.Schema(
  {
    deviceId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    mcuModel: { type: String, default: 'STM32F103C8T6' },
    wifiModule: { type: String, default: 'ESP8266 ESP-01' },
    apiKeyHash: { type: String, required: true, select: false },
    apiKeyPrefix: { type: String, required: true },
    firmwareVersion: { type: String, default: 'UNREPORTED' },
    lastHeartbeatAt: { type: Date, default: null },
    lastTelemetryAt: { type: Date, default: null },
    lastSequenceId: { type: Number, default: null },
    lastBootId: { type: String, default: null },
    wifiRssiDbm: { type: Number, default: null },
    uptimeSec: { type: Number, default: null },
    ipAddress: { type: String, default: null },
    stm32Connected: { type: Boolean, default: false },
    wifiConnected: { type: Boolean, default: false },
    reportedState: {
      pumpRunning: { type: Boolean, default: null },
      pumpFeedbackVerified: { type: Boolean, default: false },
      pumpMode: { type: String, enum: ['MANUAL', 'AUTO', 'UNKNOWN'], default: 'UNKNOWN' },
      valve1Open: { type: Boolean, default: null },
      valve1FeedbackVerified: { type: Boolean, default: false },
      valve2Open: { type: Boolean, default: null },
      valve2FeedbackVerified: { type: Boolean, default: false },
      hardwareSafetyTripped: { type: Boolean, default: false },
      safetyReason: { type: String, default: null }
    },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

export const Device = mongoose.model('Device', deviceSchema);

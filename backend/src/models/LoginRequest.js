import mongoose from 'mongoose';
import { ROLES } from '../config/constants.js';

const loginRequestSchema = new mongoose.Schema(
  {
    requestType: {
      type: String,
      enum: ['LOGIN_SESSION', 'NEW_ACCOUNT'],
      required: true
    },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    requestedRole: {
      type: String,
      enum: [ROLES.OPERATOR, ROLES.VIEWER],
      default: ROLES.VIEWER
    },
    assignedRole: {
      type: String,
      enum: Object.values(ROLES),
      default: null
    },
    reason: { type: String, default: '', trim: true, maxlength: 300 },
    ipAddress: { type: String, default: '' },
    userAgent: { type: String, default: '' },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED', 'EXPIRED'],
      default: 'PENDING',
      required: true
    },
    pollTokenHash: { type: String, required: true, select: false },
    claimed: { type: Boolean, default: false },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    rejectionReason: { type: String, default: '' },
    expiresAt: { type: Date, required: true }
  },
  { timestamps: true }
);

loginRequestSchema.index({ status: 1, createdAt: -1 });
loginRequestSchema.index({ userId: 1, status: 1 });

export const LoginRequest = mongoose.model('LoginRequest', loginRequestSchema);

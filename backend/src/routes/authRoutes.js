import crypto from 'crypto';
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { LoginRequest } from '../models/LoginRequest.js';
import { Setting } from '../models/Setting.js';
import { ROLES } from '../config/constants.js';
import { getEnv } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { emitRealtimeEvent } from '../services/socketService.js';
import { safeCompareHex } from '../utils/crypto.js';
import { recordActivity } from '../utils/audit.js';

const router = express.Router();

function hashPollToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

function signUserJwt(user) {
  const { jwtSecret, jwtExpiresIn } = getEnv();
  return jwt.sign({ sub: user._id.toString(), role: user.role }, jwtSecret, {
    expiresIn: jwtExpiresIn
  });
}

function formatUserSummary(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    approvalStatus: user.approvalStatus,
    lastLoginAt: user.lastLoginAt
  };
}

async function createAndNotifyLoginRequest({ user, requestType, requestedRole, reason = '', req }) {
  // Supersede any stale pending requests for the same user so Admin only sees one active request
  await LoginRequest.updateMany(
    { userId: user._id, status: 'PENDING' },
    { $set: { status: 'EXPIRED' } }
  );

  const pollToken = crypto.randomBytes(24).toString('hex');
  const ttlMs = requestType === 'NEW_ACCOUNT' ? 24 * 60 * 60 * 1000 : 15 * 60 * 1000;
  const expiresAt = new Date(Date.now() + ttlMs);

  const loginReq = await LoginRequest.create({
    requestType,
    userId: user._id,
    name: user.name,
    email: user.email,
    requestedRole: [ROLES.OPERATOR, ROLES.VIEWER].includes(requestedRole) ? requestedRole : ROLES.VIEWER,
    reason,
    ipAddress: req.ip || '',
    userAgent: (req.headers['user-agent'] || '').toString().slice(0, 250),
    status: 'PENDING',
    pollTokenHash: hashPollToken(pollToken),
    expiresAt
  });

  const publicPayload = {
    _id: loginReq._id,
    requestType: loginReq.requestType,
    userId: loginReq.userId,
    name: loginReq.name,
    email: loginReq.email,
    requestedRole: loginReq.requestedRole,
    reason: loginReq.reason,
    ipAddress: loginReq.ipAddress,
    userAgent: loginReq.userAgent,
    status: loginReq.status,
    createdAt: loginReq.createdAt,
    expiresAt: loginReq.expiresAt
  };

  emitRealtimeEvent('auth:login-request', publicPayload);

  await recordActivity({
    user,
    action: requestType === 'NEW_ACCOUNT' ? 'ACCESS_REQUEST_SUBMITTED' : 'LOGIN_APPROVAL_REQUESTED',
    resourceType: 'LoginRequest',
    resourceId: loginReq._id.toString(),
    details: { email: user.email, requestType, requestedRole: loginReq.requestedRole },
    ipAddress: req.ip
  });

  return { loginReq, pollToken };
}

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const email = (req.body?.email || '').toString().trim().toLowerCase();
    const password = (req.body?.password || '').toString();

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials or account not registered.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    if (user.approvalStatus === 'REJECTED') {
      return res.status(403).json({ message: 'Your access request was rejected by an Administrator.' });
    }

    if (!user.isActive && user.approvalStatus !== 'PENDING') {
      return res.status(403).json({ message: 'Account is disabled by Administrator.' });
    }

    // Administrators sign in directly so they can approve or reject incoming user logins.
    if (user.role === ROLES.ADMIN && user.approvalStatus === 'APPROVED' && user.isActive) {
      user.lastLoginAt = new Date();
      await user.save();

      const token = signUserJwt(user);
      await recordActivity({
        user,
        action: 'USER_LOGIN',
        resourceType: 'User',
        resourceId: user._id.toString(),
        ipAddress: req.ip
      });

      return res.json({
        status: 'LOGGED_IN',
        token,
        user: formatUserSummary(user)
      });
    }

    const approvalSetting = await Setting.findOne({ key: 'security.requireAdminLoginApproval' }).lean();
    const requireAdminApproval = approvalSetting ? approvalSetting.value !== false : true;

    if (user.approvalStatus === 'PENDING' || requireAdminApproval) {
      const requestType = user.approvalStatus === 'PENDING' ? 'NEW_ACCOUNT' : 'LOGIN_SESSION';
      const { loginReq, pollToken } = await createAndNotifyLoginRequest({
        user,
        requestType,
        requestedRole: user.role === ROLES.OPERATOR ? ROLES.OPERATOR : ROLES.VIEWER,
        reason: user.requestReason || 'Dashboard sign-in attempt',
        req
      });

      return res.status(202).json({
        status: 'PENDING_APPROVAL',
        requestId: loginReq._id,
        pollToken,
        requestType,
        name: user.name,
        email: user.email,
        requestedRole: loginReq.requestedRole,
        message: 'Login details sent to Administrator. Waiting for approval...'
      });
    }

    user.lastLoginAt = new Date();
    await user.save();
    const token = signUserJwt(user);

    await recordActivity({
      user,
      action: 'USER_LOGIN',
      resourceType: 'User',
      resourceId: user._id.toString(),
      ipAddress: req.ip
    });

    return res.json({
      status: 'LOGGED_IN',
      token,
      user: formatUserSummary(user)
    });
  })
);

router.post(
  '/register-request',
  asyncHandler(async (req, res) => {
    const name = (req.body?.name || '').toString().trim();
    const email = (req.body?.email || '').toString().trim().toLowerCase();
    const password = (req.body?.password || '').toString();
    const requestedRole = req.body?.requestedRole === ROLES.OPERATOR ? ROLES.OPERATOR : ROLES.VIEWER;
    const reason = (req.body?.reason || '').toString().trim().slice(0, 300);

    if (!name || !email || password.length < 8) {
      return res.status(400).json({ message: 'Name, valid email, and password (min 8 chars) are required.' });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      if (existing.approvalStatus === 'APPROVED') {
        return res.status(409).json({ message: 'An approved account already exists for this email. Use Sign In.' });
      }
      if (existing.approvalStatus === 'REJECTED') {
        return res.status(403).json({ message: 'Access for this email was previously rejected by an Administrator.' });
      }
      return res.status(409).json({
        message: 'An access request for this email is already pending. Sign In with your password to check status.'
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: requestedRole,
      requestedRole,
      requestReason: reason,
      approvalStatus: 'PENDING',
      isActive: false
    });

    const { loginReq, pollToken } = await createAndNotifyLoginRequest({
      user,
      requestType: 'NEW_ACCOUNT',
      requestedRole,
      reason,
      req
    });

    return res.status(202).json({
      status: 'PENDING_APPROVAL',
      requestId: loginReq._id,
      pollToken,
      requestType: 'NEW_ACCOUNT',
      name: user.name,
      email: user.email,
      requestedRole,
      message: 'Your registration details have been sent to the Administrator for approval.'
    });
  })
);

router.get(
  '/login-status/:id',
  asyncHandler(async (req, res) => {
    const pollToken = (req.query.pollToken || req.headers['x-poll-token'] || '').toString().trim();
    if (!pollToken) {
      return res.status(401).json({ message: 'pollToken is required.' });
    }

    const loginReq = await LoginRequest.findById(req.params.id).select('+pollTokenHash');
    if (!loginReq) {
      return res.status(404).json({ message: 'Login request not found.' });
    }

    const computedHash = hashPollToken(pollToken);
    if (!safeCompareHex(computedHash, loginReq.pollTokenHash)) {
      return res.status(401).json({ message: 'Invalid pollToken.' });
    }

    if (loginReq.status === 'PENDING' && loginReq.expiresAt < new Date()) {
      loginReq.status = 'EXPIRED';
      await loginReq.save();
    }

    if (loginReq.status === 'PENDING') {
      return res.json({ status: 'PENDING' });
    }

    if (loginReq.status === 'REJECTED') {
      return res.json({
        status: 'REJECTED',
        rejectionReason: loginReq.rejectionReason || 'Access rejected by Administrator.'
      });
    }

    if (loginReq.status === 'EXPIRED') {
      return res.json({ status: 'EXPIRED', message: 'Approval request timed out. Please sign in again.' });
    }

    if (loginReq.status === 'APPROVED') {
      if (loginReq.claimed) {
        return res.status(409).json({ message: 'Approval token already claimed. Please sign in again.' });
      }
      const user = await User.findById(loginReq.userId);
      if (!user || !user.isActive || user.approvalStatus !== 'APPROVED') {
        return res.status(403).json({ message: 'User account is not active.' });
      }

      loginReq.claimed = true;
      await loginReq.save();

      user.lastLoginAt = new Date();
      await user.save();

      const token = signUserJwt(user);
      await recordActivity({
        user,
        action: 'USER_LOGIN',
        resourceType: 'User',
        resourceId: user._id.toString(),
        details: { viaApprovalRequestId: loginReq._id.toString() },
        ipAddress: req.ip
      });

      return res.json({
        status: 'APPROVED',
        token,
        user: formatUserSummary(user)
      });
    }

    return res.json({ status: loginReq.status });
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    return res.json({
      user: formatUserSummary(req.user)
    });
  })
);

router.post(
  '/change-password',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword || String(newPassword).length < 8) {
      return res.status(400).json({ message: 'Current password and new password (min 8 chars) are required.' });
    }

    const user = await User.findById(req.user._id).select('+passwordHash');
    const ok = await bcrypt.compare(String(currentPassword), user.passwordHash);
    if (!ok) {
      return res.status(400).json({ message: 'Current password is incorrect.' });
    }

    user.passwordHash = await bcrypt.hash(String(newPassword), 12);
    await user.save();

    await recordActivity({
      user: req.user,
      action: 'PASSWORD_CHANGED',
      resourceType: 'User',
      resourceId: req.user._id.toString(),
      ipAddress: req.ip
    });

    return res.json({ message: 'Password updated successfully.' });
  })
);

export default router;

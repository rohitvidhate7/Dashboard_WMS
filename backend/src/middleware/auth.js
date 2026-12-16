import jwt from 'jsonwebtoken';
import { getEnv } from '../config/env.js';
import { User } from '../models/User.js';
import { Device } from '../models/Device.js';
import { hashDeviceApiKey, safeCompareHex } from '../utils/crypto.js';

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      return res.status(401).json({ message: 'Authentication token required.' });
    }

    const { jwtSecret } = getEnv();
    const decoded = jwt.verify(token, jwtSecret);
    const user = await User.findById(decoded.sub).lean();
    if (!user || !user.isActive) {
      return res.status(401).json({ message: 'Account is inactive or not found.' });
    }

    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired authentication token.' });
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Access denied. Required role: ${allowedRoles.join(' or ')}.`
      });
    }
    return next();
  };
}

export async function requireDeviceAuth(req, res, next) {
  try {
    const rawKey = (req.headers['x-device-key'] || '').toString().trim();
    const deviceId = (req.headers['x-device-id'] || req.body?.deviceId || req.query?.deviceId || '')
      .toString()
      .trim();

    if (!rawKey || !deviceId) {
      return res.status(401).json({
        message: 'Device authentication failed: x-device-key and deviceId are required.'
      });
    }

    const device = await Device.findOne({ deviceId, isActive: true }).select('+apiKeyHash');
    if (!device) {
      return res.status(401).json({ message: 'Unknown or inactive hardware device.' });
    }

    const computedHash = hashDeviceApiKey(rawKey);
    if (!safeCompareHex(computedHash, device.apiKeyHash)) {
      return res.status(401).json({ message: 'Invalid hardware device API key.' });
    }

    req.device = device;
    return next();
  } catch (err) {
    return next(err);
  }
}

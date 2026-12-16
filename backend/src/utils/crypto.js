import crypto from 'crypto';
import { getEnv } from '../config/env.js';

export function hashDeviceApiKey(rawKey) {
  const { deviceKeyHmacSecret } = getEnv();
  if (!deviceKeyHmacSecret) {
    throw new Error('DEVICE_API_KEY_HASH_SECRET is not configured');
  }
  return crypto.createHmac('sha256', deviceKeyHmacSecret).update(rawKey).digest('hex');
}

export function generateDeviceApiKey() {
  const token = `am_dev_${crypto.randomBytes(24).toString('hex')}`;
  return {
    rawKey: token,
    prefix: token.slice(0, 14),
    hash: hashDeviceApiKey(token)
  };
}

export function safeCompareHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
}

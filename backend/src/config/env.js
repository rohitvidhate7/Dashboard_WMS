import dotenv from 'dotenv';

dotenv.config();

export function getEnv() {
  return {
    port: Number(process.env.PORT || 5000),
    nodeEnv: process.env.NODE_ENV || 'development',
    clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    mongodbUri: process.env.MONGODB_URI || '',
    jwtSecret: process.env.JWT_SECRET || '',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
    deviceKeyHmacSecret: process.env.DEVICE_API_KEY_HASH_SECRET || '',
    heartbeatOfflineSeconds: Number(process.env.HEARTBEAT_OFFLINE_SECONDS || 30),
    telemetryStaleSeconds: Number(process.env.TELEMETRY_STALE_SECONDS || 20),
    commandExpirySeconds: Number(process.env.COMMAND_EXPIRY_SECONDS || 60),
    smtpHost: process.env.SMTP_HOST || '',
    smtpPort: Number(process.env.SMTP_PORT || 587),
    smtpUser: process.env.SMTP_USER || '',
    smtpPass: process.env.SMTP_PASS || '',
    alertEmailFrom: process.env.ALERT_EMAIL_FROM || ''
  };
}

export function validateLiveEnv() {
  const env = getEnv();
  const missing = [];
  if (!env.mongodbUri) missing.push('MONGODB_URI');
  if (!env.jwtSecret) missing.push('JWT_SECRET');
  if (!env.deviceKeyHmacSecret) missing.push('DEVICE_API_KEY_HASH_SECRET');

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}. Configure backend/.env based on backend/.env.example.`
    );
  }
  return env;
}

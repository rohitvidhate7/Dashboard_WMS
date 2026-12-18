import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { getEnv } from './config/env.js';
import { isDatabaseConnected } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import hardwareRoutes from './routes/hardwareRoutes.js';
import telemetryRoutes from './routes/telemetryRoutes.js';
import waterRoutes from './routes/waterRoutes.js';
import controlRoutes from './routes/controlRoutes.js';
import managementRoutes from './routes/managementRoutes.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

export function getAllowedOrigins(clientOriginStr) {
  return (clientOriginStr || 'http://localhost:5173,https://aquamonitorwms.vercel.app')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function isOriginAllowed(origin, allowedOrigins, nodeEnv) {
  if (!origin) return true;
  const clean = origin.replace(/\/+$/, '');
  if (allowedOrigins.includes(clean)) return true;
  if (nodeEnv !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(clean)) {
    return true;
  }
  return false;
}

export function createApp() {
  const env = getEnv();
  const app = express();
  const allowedOrigins = getAllowedOrigins(env.clientOrigin);

  const corsOptions = {
    origin(origin, callback) {
      if (isOriginAllowed(origin, allowedOrigins, env.nodeEnv)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-device-id', 'x-device-key', 'x-poll-token']
  };

  app.use((req, res, next) => {
    if (req.headers['access-control-request-private-network'] === 'true') {
      res.setHeader('Access-Control-Allow-Private-Network', 'true');
    }
    next();
  });

  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));
  app.use(express.json({ limit: '1mb' }));
  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 50,
    standardHeaders: true,
    legacyHeaders: false
  });

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false
  });

  app.get('/api/health', (req, res) => {
    res.json({
      service: 'AquaMonitor Backend',
      databaseConnected: isDatabaseConnected(),
      serverTimeUtc: new Date().toISOString()
    });
  });

  app.use('/api/auth', authLimiter, authRoutes);
  app.use('/api/hardware', apiLimiter, hardwareRoutes);
  app.use('/api/telemetry', apiLimiter, telemetryRoutes);
  app.use('/api/water', apiLimiter, waterRoutes);
  app.use('/api/control', apiLimiter, controlRoutes);
  app.use('/api', apiLimiter, managementRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

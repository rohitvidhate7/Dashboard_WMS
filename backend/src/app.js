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

export function createApp() {
  const env = getEnv();
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.clientOrigin.split(',').map((s) => s.trim()),
      credentials: true
    })
  );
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

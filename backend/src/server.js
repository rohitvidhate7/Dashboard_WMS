import http from 'http';
import jwt from 'jsonwebtoken';
import { Server as SocketIoServer } from 'socket.io';
import { validateLiveEnv } from './config/env.js';
import { connectDatabase } from './config/db.js';
import { createApp } from './app.js';
import { ensureSystemEntities } from './services/bootstrapService.js';
import { setSocketIo } from './services/socketService.js';
import { startBackgroundMonitors } from './services/monitorService.js';

async function startServer() {
  const env = validateLiveEnv();
  await connectDatabase(env.mongodbUri);
  await ensureSystemEntities();

  const app = createApp();
  const httpServer = http.createServer(app);

  const io = new SocketIoServer(httpServer, {
    cors: {
      origin: env.clientOrigin.split(',').map((s) => s.trim()),
      credentials: true
    }
  });

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token || '';
      if (!token) return next(new Error('Unauthorized socket connection'));
      const decoded = jwt.verify(token, env.jwtSecret);
      socket.userId = decoded.sub;
      return next();
    } catch {
      return next(new Error('Invalid socket auth token'));
    }
  });

  setSocketIo(io);
  startBackgroundMonitors();

  httpServer.listen(env.port, () => {
    console.log(`[AquaMonitor] Backend listening on http://localhost:${env.port}`);
    console.log('[AquaMonitor] Mode: LIVE HARDWARE ONLY (No simulated telemetry)');
  });
}

startServer().catch((err) => {
  console.error('[AquaMonitor] Fatal startup error:', err.message);
  process.exit(1);
});

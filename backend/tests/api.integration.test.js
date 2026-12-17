import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_only_jwt_secret_key_12345';
process.env.DEVICE_API_KEY_HASH_SECRET = 'test_only_device_hmac_secret_12345';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';

import { createApp } from '../src/app.js';
import { ensureSystemEntities } from '../src/services/bootstrapService.js';
import { User } from '../src/models/User.js';
import { Tank } from '../src/models/Tank.js';
import { Sensor } from '../src/models/Sensor.js';
import { Alert } from '../src/models/Alert.js';
import { ROLES } from '../src/config/constants.js';

let mongod;
let server;
let baseUrl;
let adminToken;
let viewerToken;
let deviceApiKey;

async function reqJson(path, { method = 'GET', headers = {}, body } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...headers
    },
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

test.before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  const { provisionedDeviceKey } = await ensureSystemEntities();
  deviceApiKey = provisionedDeviceKey;

  const hash = await bcrypt.hash('TestPass123!', 10);
  await User.create({
    name: 'Test Admin',
    email: 'admin@test.local',
    passwordHash: hash,
    role: ROLES.ADMIN
  });
  await User.create({
    name: 'Test Viewer',
    email: 'viewer@test.local',
    passwordHash: hash,
    role: ROLES.VIEWER
  });

  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  baseUrl = `http://127.0.0.1:${port}`;

  const loginAdmin = await reqJson('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@test.local', password: 'TestPass123!' }
  });
  adminToken = loginAdmin.data.token;

  const loginViewer = await reqJson('/api/auth/login', {
    method: 'POST',
    body: { email: 'viewer@test.local', password: 'TestPass123!' }
  });
  assert.equal(loginViewer.status, 202);
  assert.equal(loginViewer.data.status, 'PENDING_APPROVAL');

  await reqJson(`/api/login-requests/${loginViewer.data.requestId}/approve`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: { role: ROLES.VIEWER }
  });
  const viewerClaim = await reqJson(
    `/api/auth/login-status/${loginViewer.data.requestId}?pollToken=${loginViewer.data.pollToken}`
  );
  assert.equal(viewerClaim.status, 200);
  assert.equal(viewerClaim.data.status, 'APPROVED');
  viewerToken = viewerClaim.data.token;
});

test('New user access request sends details to Admin who can approve or reject', async () => {
  const reg = await reqJson('/api/auth/register-request', {
    method: 'POST',
    body: {
      name: 'Shift Operator',
      email: 'shift.op@test.local',
      password: 'OperatorPass123!',
      requestedRole: 'operator',
      reason: 'Evening shift water distribution'
    }
  });
  assert.equal(reg.status, 202);
  assert.equal(reg.data.status, 'PENDING_APPROVAL');

  const pendingList = await reqJson('/api/login-requests?status=PENDING', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.equal(pendingList.status, 200);
  const found = pendingList.data.requests.find((r) => r._id === reg.data.requestId);
  assert.ok(found);
  assert.equal(found.email, 'shift.op@test.local');

  const rejectRes = await reqJson(`/api/login-requests/${reg.data.requestId}/reject`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: { rejectionReason: 'Not authorized for evening shift' }
  });
  assert.equal(rejectRes.status, 200);
  assert.equal(rejectRes.data.request.status, 'REJECTED');

  const pollRejected = await reqJson(
    `/api/auth/login-status/${reg.data.requestId}?pollToken=${reg.data.pollToken}`
  );
  assert.equal(pollRejected.status, 200);
  assert.equal(pollRejected.data.status, 'REJECTED');
  assert.match(pollRejected.data.rejectionReason, /Not authorized/);
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

test('Reports DEVICE OFFLINE and NO DATA before any hardware heartbeat', async () => {
  const res = await reqJson('/api/telemetry/latest', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.equal(res.status, 200);
  assert.equal(res.data.connectivity.status, 'OFFLINE');
  assert.equal(res.data.connectivity.online, false);
  assert.equal(res.data.latestReading, null);
  assert.equal(res.data.sensorStates['LS-01'].uiState, 'OFFLINE');
});

test('Blocks pump/valve commands when device is offline and enforces RBAC', async () => {
  const viewerAttempt = await reqJson('/api/control/valve', {
    method: 'POST',
    headers: { Authorization: `Bearer ${viewerToken}` },
    body: { valveId: 'V-01', action: 'VALVE_OPEN' }
  });
  assert.equal(viewerAttempt.status, 403);

  const offlineAttempt = await reqJson('/api/control/valve', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: { valveId: 'V-01', action: 'VALVE_OPEN' }
  });
  assert.equal(offlineAttempt.status, 409);
  assert.match(offlineAttempt.data.message, /DEVICE OFFLINE/);
});

test('Hardware heartbeat, calibrated telemetry ingestion, duplicate rejection, and overcurrent alert', async () => {
  // Calibrate sensors & configure tanks in isolated test DB
  await Tank.updateOne(
    { tankId: 'T1' },
    { $set: { geometryConfigured: true, capacityLitres: 1000, crossSectionAreaCm2: 10000 } }
  );
  await Tank.updateOne(
    { tankId: 'T2' },
    { $set: { geometryConfigured: true, capacityLitres: 500, crossSectionAreaCm2: 5000 } }
  );
  await Sensor.updateOne(
    { sensorId: 'LS-01' },
    { $set: { 'calibration.isCalibrated': true, 'calibration.emptyDistanceCm': 120, 'calibration.fullDistanceCm': 20 } }
  );
  await Sensor.updateOne(
    { sensorId: 'LS-02' },
    { $set: { 'calibration.isCalibrated': true, 'calibration.emptyDistanceCm': 120, 'calibration.fullDistanceCm': 20 } }
  );
  await Sensor.updateOne(
    { sensorId: 'FS-01' },
    { $set: { 'calibration.isCalibrated': true, 'calibration.pulsesPerLitre': 400 } }
  );
  await Sensor.updateOne(
    { sensorId: 'CS-01' },
    {
      $set: {
        'calibration.isCalibrated': true,
        'calibration.acsModel': 'ACS712-20A',
        'calibration.vZeroVolts': 2.5,
        'calibration.sensitivityVPerA': 0.1,
        'calibration.overcurrentThresholdA': 5.0
      }
    }
  );

  // Send real hardware heartbeat
  const hb = await reqJson('/api/hardware/heartbeat', {
    method: 'POST',
    headers: { 'x-device-id': 'MCU-01', 'x-device-key': deviceApiKey },
    body: { wifiRssiDbm: -58, uptimeSec: 120, stm32Connected: true, firmwareVersion: '1.0.0' }
  });
  assert.equal(hb.status, 200);
  assert.equal(hb.data.ok, true);

  const deviceTs = new Date().toISOString();
  const telemetryPayload = {
    deviceId: 'MCU-01',
    bootId: 'boot-1',
    sequenceId: 1,
    deviceTimestamp: deviceTs,
    intervalSec: 10,
    tanks: {
      T1: { sensorId: 'LS-01', distanceCm: 40, valid: true },
      T2: { sensorId: 'LS-02', distanceCm: 70, valid: true },
      T3: { sensorId: 'LS-03', valid: false, errorCode: 'DISCONNECTED' }
    },
    flows: {
      'FS-01': { sensorId: 'FS-01', pulseCountDelta: 200, pulseFrequencyHz: 20, valid: true },
      'FS-02': { sensorId: 'FS-02', pulseCountDelta: 0, pulseFrequencyHz: 0, valid: true }
    },
    current: { sensorId: 'CS-01', measuredVoltageV: 3.1, valid: true }, // (3.1 - 2.5)/0.1 = 6.0A > 5.0A
    actuators: {
      pumpRunning: true,
      pumpFeedbackVerified: true,
      pumpMode: 'MANUAL',
      valve1Open: true,
      valve1FeedbackVerified: true,
      valve2Open: false,
      valve2FeedbackVerified: true,
      hardwareSafetyTripped: false
    }
  };

  const tel1 = await reqJson('/api/hardware/telemetry', {
    method: 'POST',
    headers: { 'x-device-id': 'MCU-01', 'x-device-key': deviceApiKey },
    body: telemetryPayload
  });
  assert.equal(tel1.status, 201);
  assert.equal(tel1.data.communicationStatus, 'PARTIAL_FAULT');

  // Duplicate payload must be rejected with 409
  const telDup = await reqJson('/api/hardware/telemetry', {
    method: 'POST',
    headers: { 'x-device-id': 'MCU-01', 'x-device-key': deviceApiKey },
    body: telemetryPayload
  });
  assert.equal(telDup.status, 409);

  // Verify live water records and overcurrent alert
  const waterLive = await reqJson('/api/water/live', {
    headers: { Authorization: `Bearer ${adminToken}` }
  });
  assert.equal(waterLive.status, 200);
  assert.equal(waterLive.data.today['IND-1'].suppliedLitres, 0.5); // 200 / 400

  const overcurrentAlert = await Alert.findOne({ alertType: 'PUMP_OVERCURRENT', sourceId: 'CS-01' });
  assert.ok(overcurrentAlert);

  // Sequential valve interlock: V-01 is open, so opening V-02 must be rejected
  const openV2 = await reqJson('/api/control/valve', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: { valveId: 'V-02', action: 'VALVE_OPEN' }
  });
  assert.equal(openV2.status, 409);
  assert.match(openV2.data.message, /Safety interlock/);

  // Close V-01 command lifecycle: PENDING -> SENT -> EXECUTED
  const closeV1 = await reqJson('/api/control/valve', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: { valveId: 'V-01', action: 'VALVE_CLOSE' }
  });
  assert.equal(closeV1.status, 202);
  assert.equal(closeV1.data.command.status, 'PENDING');

  const polled = await reqJson('/api/hardware/commands/poll', {
    headers: { 'x-device-id': 'MCU-01', 'x-device-key': deviceApiKey }
  });
  assert.equal(polled.status, 200);
  assert.equal(polled.data.commands.length, 1);

  const acked = await reqJson(`/api/hardware/commands/${closeV1.data.command._id}/ack`, {
    method: 'POST',
    headers: { 'x-device-id': 'MCU-01', 'x-device-key': deviceApiKey },
    body: { status: 'EXECUTED', feedbackVerified: true }
  });
  assert.equal(acked.status, 200);
  assert.equal(acked.data.command.status, 'EXECUTED');
  assert.equal(acked.data.command.feedbackVerified, true);
});

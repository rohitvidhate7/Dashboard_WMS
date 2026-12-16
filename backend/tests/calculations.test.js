import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTankMeasurement,
  computeFlowMeasurement,
  computeCurrentMeasurement
} from '../src/services/calculationService.js';

test('computeTankMeasurement requires calibration and tank geometry before returning volume', () => {
  const uncalibratedSensor = { sensorId: 'LS-01', calibration: { isCalibrated: false } };
  const unconfiguredTank = { tankId: 'T1', geometryConfigured: false, capacityLitres: null };

  const res1 = computeTankMeasurement(
    { sensorId: 'LS-01', distanceCm: 45, valid: true },
    uncalibratedSensor,
    unconfiguredTank
  );
  assert.equal(res1.valid, false);
  assert.equal(res1.errorCode, 'UNCALIBRATED_LEVEL_SENSOR');
  assert.equal(res1.levelPct, null);
  assert.equal(res1.volumeLitres, null);

  const calibratedSensor = {
    sensorId: 'LS-01',
    calibration: { isCalibrated: true, emptyDistanceCm: 120, fullDistanceCm: 20, offsetCm: 0 }
  };
  const configuredTank = {
    tankId: 'T1',
    geometryConfigured: true,
    capacityLitres: 1000,
    crossSectionAreaCm2: 10000
  };

  const res2 = computeTankMeasurement(
    { sensorId: 'LS-01', distanceCm: 70, valid: true },
    calibratedSensor,
    configuredTank
  );
  assert.equal(res2.valid, true);
  assert.equal(res2.waterHeightCm, 50);
  assert.equal(res2.levelPct, 50);
  assert.equal(res2.volumeLitres, 500);
});

test('computeFlowMeasurement uses calibrated K only and never assumes 450', () => {
  const uncalibratedFlow = { sensorId: 'FS-01', calibration: { isCalibrated: false, pulsesPerLitre: null } };
  const uncalRes = computeFlowMeasurement(
    { sensorId: 'FS-01', pulseCountDelta: 450, pulseFrequencyHz: 7.5, valid: true },
    uncalibratedFlow,
    'PIPELINE-1',
    60
  );
  assert.equal(uncalRes.valid, false);
  assert.equal(uncalRes.errorCode, 'UNCALIBRATED_FLOW_SENSOR');
  assert.equal(uncalRes.flowRateLpm, null);
  assert.equal(uncalRes.deltaLitres, null);

  // Calibrated at K = 420 pulses/L
  const calibratedFlow = { sensorId: 'FS-01', calibration: { isCalibrated: true, pulsesPerLitre: 420 } };
  const calRes = computeFlowMeasurement(
    { sensorId: 'FS-01', pulseCountDelta: 210, pulseFrequencyHz: 14, valid: true },
    calibratedFlow,
    'PIPELINE-1',
    15
  );
  assert.equal(calRes.valid, true);
  assert.equal(calRes.flowRateLpm, 2); // (14 / 420) * 60 = 2.0 L/min
  assert.equal(calRes.deltaLitres, 0.5); // 210 / 420 = 0.5 L
});

test('computeFlowMeasurement never converts invalid/missing reading into 0', () => {
  const calibratedFlow = { sensorId: 'FS-02', calibration: { isCalibrated: true, pulsesPerLitre: 450 } };
  const res = computeFlowMeasurement({ sensorId: 'FS-02', valid: false }, calibratedFlow, 'PIPELINE-2', 5);
  assert.equal(res.valid, false);
  assert.equal(res.flowRateLpm, null);
  assert.equal(res.deltaLitres, null);
});

test('computeCurrentMeasurement computes ACS712 current with 3.3V divider protection', () => {
  const sensor = {
    sensorId: 'CS-01',
    calibration: {
      isCalibrated: true,
      acsModel: 'ACS712-20A',
      vZeroVolts: 2.5,
      sensitivityVPerA: 0.1,
      adcResolutionBits: 12,
      adcVrefVolts: 3.3,
      voltageDividerRatio: 0.66
    }
  };
  // If Vout = 2.8V -> Vpin = 2.8 * 0.66 = 1.848V -> adcRaw ≈ (1.848 / 3.3) * 4095 = 2293.2
  const res = computeCurrentMeasurement({ adcRaw: 2293, valid: true }, sensor);
  assert.equal(res.valid, true);
  assert.ok(Math.abs(res.measuredVoltageV - 2.8) < 0.01);
  assert.ok(Math.abs(res.currentAmps - 3.0) < 0.05);
});

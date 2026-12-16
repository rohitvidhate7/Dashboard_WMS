function isFiniteNumber(val) {
  return typeof val === 'number' && Number.isFinite(val);
}

function clamp(val, min, max) {
  return Math.min(Math.max(val, min), max);
}

export function computeTankMeasurement(rawInput, sensorDoc, tankDoc) {
  const sensorId = sensorDoc?.sensorId || rawInput?.sensorId || 'UNKNOWN';
  if (!rawInput || rawInput.valid === false) {
    return {
      sensorId,
      rawValue: isFiniteNumber(rawInput?.rawValue) ? rawInput.rawValue : null,
      rawUnit: rawInput?.rawUnit || null,
      distanceCm: isFiniteNumber(rawInput?.distanceCm) ? rawInput.distanceCm : null,
      waterHeightCm: null,
      levelPct: null,
      volumeLitres: null,
      valid: false,
      errorCode: rawInput?.errorCode || 'SENSOR_OFFLINE_OR_INVALID'
    };
  }

  const cal = sensorDoc?.calibration || {};
  const rawDistance = isFiniteNumber(rawInput.distanceCm) ? rawInput.distanceCm : null;
  const rawValue = isFiniteNumber(rawInput.rawValue) ? rawInput.rawValue : rawDistance;
  const rawUnit = rawInput.rawUnit || (rawDistance !== null ? 'cm' : null);

  let waterHeightCm = null;
  let levelPct = null;
  let errorCode = null;

  if (
    cal.isCalibrated &&
    rawDistance !== null &&
    isFiniteNumber(cal.emptyDistanceCm) &&
    isFiniteNumber(cal.fullDistanceCm) &&
    cal.emptyDistanceCm > cal.fullDistanceCm
  ) {
    const span = cal.emptyDistanceCm - cal.fullDistanceCm;
    const adjustedDistance = rawDistance + (isFiniteNumber(cal.offsetCm) ? cal.offsetCm : 0);
    waterHeightCm = Number(clamp(cal.emptyDistanceCm - adjustedDistance, 0, span).toFixed(2));
    levelPct = Number(((waterHeightCm / span) * 100).toFixed(2));
  } else if (cal.isCalibrated && isFiniteNumber(rawInput.levelPct)) {
    if (rawInput.levelPct >= 0 && rawInput.levelPct <= 100) {
      levelPct = Number(rawInput.levelPct.toFixed(2));
    } else {
      errorCode = 'OUT_OF_RANGE_LEVEL';
    }
  } else {
    errorCode = 'UNCALIBRATED_LEVEL_SENSOR';
  }

  let volumeLitres = null;
  if (
    levelPct !== null &&
    tankDoc?.geometryConfigured === true &&
    isFiniteNumber(tankDoc.capacityLitres) &&
    tankDoc.capacityLitres > 0
  ) {
    if (
      waterHeightCm !== null &&
      isFiniteNumber(tankDoc.crossSectionAreaCm2) &&
      tankDoc.crossSectionAreaCm2 > 0
    ) {
      const calcVol = (waterHeightCm * tankDoc.crossSectionAreaCm2) / 1000;
      volumeLitres = Number(Math.min(tankDoc.capacityLitres, Math.max(0, calcVol)).toFixed(2));
    } else {
      volumeLitres = Number(((levelPct / 100) * tankDoc.capacityLitres).toFixed(2));
    }
  }

  const valid = levelPct !== null && errorCode === null;
  return {
    sensorId,
    rawValue,
    rawUnit,
    distanceCm: rawDistance,
    waterHeightCm,
    levelPct,
    volumeLitres,
    valid,
    errorCode
  };
}

/**
 * YF-S201 Flow Calculation:
 *   Q = (f / K) * 60   [litres/min]
 *   V = N / K          [litres]
 * K is strictly per-sensor calibrated pulses/litre (never hardcoded to 450).
 */
export function computeFlowMeasurement(rawInput, sensorDoc, pipelineId, intervalSec) {
  const sensorId = sensorDoc?.sensorId || rawInput?.sensorId || 'UNKNOWN';
  if (!rawInput || rawInput.valid === false) {
    return {
      sensorId,
      pipelineId,
      pulseCountDelta: null,
      pulseFrequencyHz: null,
      kFactorUsed: null,
      isCalibrated: Boolean(sensorDoc?.calibration?.isCalibrated),
      flowRateLpm: null,
      deltaLitres: null,
      valid: false,
      errorCode: rawInput?.errorCode || 'FLOW_SENSOR_OFFLINE_OR_INVALID'
    };
  }

  const N = isFiniteNumber(rawInput.pulseCountDelta) && rawInput.pulseCountDelta >= 0
    ? rawInput.pulseCountDelta
    : null;
  let f = isFiniteNumber(rawInput.pulseFrequencyHz) && rawInput.pulseFrequencyHz >= 0
    ? rawInput.pulseFrequencyHz
    : null;

  if (f === null && N !== null && isFiniteNumber(intervalSec) && intervalSec > 0) {
    f = Number((N / intervalSec).toFixed(4));
  }

  if (N === null && f === null) {
    return {
      sensorId,
      pipelineId,
      pulseCountDelta: null,
      pulseFrequencyHz: null,
      kFactorUsed: null,
      isCalibrated: Boolean(sensorDoc?.calibration?.isCalibrated),
      flowRateLpm: null,
      deltaLitres: null,
      valid: false,
      errorCode: 'MISSING_PULSE_DATA'
    };
  }

  const cal = sensorDoc?.calibration || {};
  const K = isFiniteNumber(cal.pulsesPerLitre) && cal.pulsesPerLitre > 0 ? cal.pulsesPerLitre : null;

  if (!cal.isCalibrated || K === null) {
    return {
      sensorId,
      pipelineId,
      pulseCountDelta: N,
      pulseFrequencyHz: f,
      kFactorUsed: null,
      isCalibrated: false,
      flowRateLpm: null,
      deltaLitres: null,
      valid: false,
      errorCode: 'UNCALIBRATED_FLOW_SENSOR'
    };
  }

  const flowRateLpm = f !== null ? Number(((f / K) * 60).toFixed(3)) : null;
  const deltaLitres = N !== null ? Number((N / K).toFixed(4)) : null;

  return {
    sensorId,
    pipelineId,
    pulseCountDelta: N,
    pulseFrequencyHz: f,
    kFactorUsed: K,
    isCalibrated: true,
    flowRateLpm,
    deltaLitres,
    valid: flowRateLpm !== null || deltaLitres !== null,
    errorCode: null
  };
}

/**
 * ACS712 Current Calculation:
 *   I = (Vout - Vzero) / Sensitivity
 * Protects 3.3V STM32 ADC via configured voltageDividerRatio when converting adcRaw.
 */
export function computeCurrentMeasurement(rawInput, sensorDoc) {
  const sensorId = sensorDoc?.sensorId || 'CS-01';
  if (!rawInput || rawInput.valid === false) {
    return {
      sensorId,
      adcRaw: isFiniteNumber(rawInput?.adcRaw) ? rawInput.adcRaw : null,
      measuredVoltageV: isFiniteNumber(rawInput?.measuredVoltageV) ? rawInput.measuredVoltageV : null,
      currentAmps: null,
      isCalibrated: Boolean(sensorDoc?.calibration?.isCalibrated),
      valid: false,
      errorCode: rawInput?.errorCode || 'CURRENT_SENSOR_OFFLINE_OR_INVALID'
    };
  }

  const cal = sensorDoc?.calibration || {};
  const adcRaw = isFiniteNumber(rawInput.adcRaw) && rawInput.adcRaw >= 0 ? rawInput.adcRaw : null;
  let measuredVoltageV = isFiniteNumber(rawInput.measuredVoltageV) ? rawInput.measuredVoltageV : null;

  if (
    measuredVoltageV === null &&
    adcRaw !== null &&
    isFiniteNumber(cal.adcResolutionBits) &&
    isFiniteNumber(cal.adcVrefVolts) &&
    isFiniteNumber(cal.voltageDividerRatio) &&
    cal.voltageDividerRatio > 0
  ) {
    const maxCounts = Math.pow(2, cal.adcResolutionBits) - 1;
    const adcPinVoltage = (adcRaw / maxCounts) * cal.adcVrefVolts;
    measuredVoltageV = Number((adcPinVoltage / cal.voltageDividerRatio).toFixed(4));
  }

  if (
    !cal.isCalibrated ||
    !isFiniteNumber(cal.vZeroVolts) ||
    !isFiniteNumber(cal.sensitivityVPerA) ||
    cal.sensitivityVPerA <= 0 ||
    measuredVoltageV === null
  ) {
    return {
      sensorId,
      adcRaw,
      measuredVoltageV,
      currentAmps: null,
      isCalibrated: Boolean(cal.isCalibrated),
      valid: false,
      errorCode: measuredVoltageV === null ? 'MISSING_VOLTAGE_OR_ADC' : 'UNCALIBRATED_CURRENT_SENSOR'
    };
  }

  const rawAmps = (measuredVoltageV - cal.vZeroVolts) / cal.sensitivityVPerA;
  const currentAmps = Number(Math.abs(rawAmps).toFixed(3));

  return {
    sensorId,
    adcRaw,
    measuredVoltageV,
    currentAmps,
    isCalibrated: true,
    valid: true,
    errorCode: null
  };
}

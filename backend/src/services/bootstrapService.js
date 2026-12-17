import { Industry } from '../models/Industry.js';
import { Tank } from '../models/Tank.js';
import { Sensor } from '../models/Sensor.js';
import { Setting } from '../models/Setting.js';
import { Device } from '../models/Device.js';
import { generateDeviceApiKey } from '../utils/crypto.js';

export async function ensureSystemEntities() {
  const industries = [
    {
      industryCode: 'IND-1',
      name: 'Industry 1',
      tankId: 'T2',
      pipelineId: 'PIPELINE-1',
      valveId: 'V-01',
      flowSensorId: 'FS-01',
      priority: 1
    },
    {
      industryCode: 'IND-2',
      name: 'Industry 2',
      tankId: 'T3',
      pipelineId: 'PIPELINE-2',
      valveId: 'V-02',
      flowSensorId: 'FS-02',
      priority: 2
    }
  ];

  for (const ind of industries) {
    await Industry.updateOne({ industryCode: ind.industryCode }, { $setOnInsert: ind }, { upsert: true });
  }

  const tanks = [
    {
      tankId: 'T1',
      name: 'Source Tank T1',
      role: 'source',
      industryCode: null,
      sensorId: 'LS-01',
      geometryType: 'unconfigured',
      geometryConfigured: false,
      lowLevelThresholdPct: 20,
      highLevelThresholdPct: 90,
      overflowThresholdPct: 98
    },
    {
      tankId: 'T2',
      name: 'Industry 1 Tank T2',
      role: 'destination',
      industryCode: 'IND-1',
      sensorId: 'LS-02',
      geometryType: 'unconfigured',
      geometryConfigured: false,
      lowLevelThresholdPct: 20,
      highLevelThresholdPct: 90,
      overflowThresholdPct: 98
    },
    {
      tankId: 'T3',
      name: 'Industry 2 Tank T3',
      role: 'destination',
      industryCode: 'IND-2',
      sensorId: 'LS-03',
      geometryType: 'unconfigured',
      geometryConfigured: false,
      lowLevelThresholdPct: 20,
      highLevelThresholdPct: 90,
      overflowThresholdPct: 98
    }
  ];

  for (const tank of tanks) {
    await Tank.updateOne({ tankId: tank.tankId }, { $setOnInsert: tank }, { upsert: true });
  }

  const sensors = [
    {
      sensorId: 'LS-01',
      name: 'Source Tank Level Sensor',
      category: 'level',
      location: 'Source Tank T1',
      tankId: 'T1',
      modelName: 'UNCONFIGURED',
      interfaceType: 'UNCONFIGURED',
      unit: '% / cm',
      calibration: { isCalibrated: false, notes: 'Configure actual level sensor model and empty/full distances before live volume calculation.' }
    },
    {
      sensorId: 'LS-02',
      name: 'Industry 1 Tank Level Sensor',
      category: 'level',
      location: 'Industry 1 Tank T2',
      tankId: 'T2',
      modelName: 'UNCONFIGURED',
      interfaceType: 'UNCONFIGURED',
      unit: '% / cm',
      calibration: { isCalibrated: false, notes: 'Configure actual level sensor model and empty/full distances before live volume calculation.' }
    },
    {
      sensorId: 'LS-03',
      name: 'Industry 2 Tank Level Sensor',
      category: 'level',
      location: 'Industry 2 Tank T3',
      tankId: 'T3',
      modelName: 'UNCONFIGURED',
      interfaceType: 'UNCONFIGURED',
      unit: '% / cm',
      calibration: { isCalibrated: false, notes: 'Configure actual level sensor model and empty/full distances before live volume calculation.' }
    },
    {
      sensorId: 'FS-01',
      name: 'Pipeline 1 Flow Sensor (YF-S201)',
      category: 'flow',
      location: 'Pipeline 1 (Valve V-01 -> T2)',
      pipelineId: 'PIPELINE-1',
      modelName: 'YF-S201',
      interfaceType: 'PULSE_EXTI',
      unit: 'L/min',
      calibration: {
        isCalibrated: false,
        pulsesPerLitre: null,
        notes: 'Measure actual collected litres vs pulse count to calibrate K for FS-01. Do not assume 450 pulses/L.'
      }
    },
    {
      sensorId: 'FS-02',
      name: 'Pipeline 2 Flow Sensor (YF-S201)',
      category: 'flow',
      location: 'Pipeline 2 (Valve V-02 -> T3)',
      pipelineId: 'PIPELINE-2',
      modelName: 'YF-S201',
      interfaceType: 'PULSE_EXTI',
      unit: 'L/min',
      calibration: {
        isCalibrated: false,
        pulsesPerLitre: null,
        notes: 'Measure actual collected litres vs pulse count to calibrate K for FS-02. Do not assume 450 pulses/L.'
      }
    },
    {
      sensorId: 'CS-01',
      name: 'Pump Current Sensor (ACS712)',
      category: 'current',
      location: 'Common Pump PUMP-01 Supply Line',
      modelName: 'ACS712',
      interfaceType: 'ADC',
      unit: 'A',
      calibration: {
        isCalibrated: false,
        acsModel: 'UNCONFIGURED',
        vZeroVolts: null,
        sensitivityVPerA: null,
        adcResolutionBits: 12,
        adcVrefVolts: 3.3,
        voltageDividerRatio: null,
        overcurrentThresholdA: null,
        dryRunCurrentThresholdA: null,
        notes: 'Verify ACS712 variant (5A/20A/30A) and 3.3V ADC voltage divider before enabling current calculations.'
      }
    }
  ];

  for (const sensor of sensors) {
    await Sensor.updateOne({ sensorId: sensor.sensorId }, { $setOnInsert: sensor }, { upsert: true });
  }

  const defaultSettings = [
    {
      key: 'freshness.heartbeatOfflineSec',
      category: 'FRESHNESS',
      value: 30,
      description: 'Seconds without hardware heartbeat before device is marked OFFLINE.'
    },
    {
      key: 'freshness.telemetryStaleSec',
      category: 'FRESHNESS',
      value: 20,
      description: 'Seconds after last reading before data is marked STALE.'
    },
    {
      key: 'safety.minSourceTankPct',
      category: 'SAFETY',
      value: 15,
      description: 'Minimum Source Tank T1 percentage required to permit pump operation.'
    },
    {
      key: 'safety.maxPumpRuntimeSec',
      category: 'SAFETY',
      value: 900,
      description: 'Maximum continuous pump runtime in seconds before mandatory safety cutoff.'
    },
    {
      key: 'safety.noFlowGraceSec',
      category: 'SAFETY',
      value: 12,
      description: 'Seconds after pump start with zero flow before dry-run/no-flow alert.'
    },
    {
      key: 'safety.sequentialOnly',
      category: 'SAFETY',
      value: true,
      description: 'Enforce sequential single-pump operation (never run V-01 and V-02 together).'
    },
    {
      key: 'alerts.emailEnabled',
      category: 'ALERTS',
      value: false,
      description: 'Enable SMTP email notifications when SMTP environment settings are present.'
    },
    {
      key: 'alerts.recipients',
      category: 'ALERTS',
      value: [],
      description: 'Recipient email addresses for critical and high severity alerts.'
    },
    {
      key: 'security.requireAdminLoginApproval',
      category: 'SYSTEM',
      value: true,
      description: 'Require Admin approval when non-admin users attempt to sign in.'
    }
  ];

  for (const setting of defaultSettings) {
    await Setting.updateOne({ key: setting.key }, { $setOnInsert: setting }, { upsert: true });
  }

  let provisionedDeviceKey = null;
  const existingDevice = await Device.findOne({ deviceId: 'MCU-01' });
  if (!existingDevice) {
    const generated = generateDeviceApiKey();
    await Device.create({
      deviceId: 'MCU-01',
      name: 'STM32F103C8T6 + ESP8266 Node',
      mcuModel: 'STM32F103C8T6',
      wifiModule: 'ESP8266 ESP-01',
      apiKeyHash: generated.hash,
      apiKeyPrefix: generated.prefix,
      stm32Connected: false,
      wifiConnected: false,
      isActive: true
    });
    provisionedDeviceKey = generated.rawKey;
  }

  return { provisionedDeviceKey };
}

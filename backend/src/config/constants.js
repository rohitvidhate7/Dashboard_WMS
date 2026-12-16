export const ROLES = Object.freeze({
  ADMIN: 'admin',
  OPERATOR: 'operator',
  VIEWER: 'viewer'
});

export const DATA_STATES = Object.freeze({
  ONLINE: 'ONLINE',
  OFFLINE: 'OFFLINE',
  STALE: 'STALE',
  SENSOR_ERROR: 'SENSOR_ERROR',
  NO_DATA: 'NO_DATA',
  CONNECTING: 'CONNECTING',
  UNKNOWN: 'UNKNOWN'
});

export const COMMAND_LIFECYCLE = Object.freeze({
  PENDING: 'PENDING',
  SENT: 'SENT',
  ACKNOWLEDGED: 'ACKNOWLEDGED',
  EXECUTED: 'EXECUTED',
  REJECTED: 'REJECTED',
  EXPIRED: 'EXPIRED'
});

export const ALERT_SEVERITIES = Object.freeze({
  CRITICAL: 'CRITICAL',
  HIGH: 'HIGH',
  MEDIUM: 'MEDIUM',
  LOW: 'LOW'
});

export const ALERT_STATUSES = Object.freeze({
  ACTIVE: 'ACTIVE',
  ACKNOWLEDGED: 'ACKNOWLEDGED',
  RESOLVED: 'RESOLVED'
});

export const HARDWARE_IDS = Object.freeze({
  MCU: 'MCU-01',
  WIFI: 'WIFI-01',
  PUMP: 'PUMP-01',
  VALVE_1: 'V-01',
  VALVE_2: 'V-02',
  BUZZER: 'BUZ-01',
  CTRL: 'CTRL-01',
  TANKS: {
    SOURCE: 'T1',
    INDUSTRY_1: 'T2',
    INDUSTRY_2: 'T3'
  },
  SENSORS: {
    LS_01: 'LS-01',
    LS_02: 'LS-02',
    LS_03: 'LS-03',
    FS_01: 'FS-01',
    FS_02: 'FS-02',
    CS_01: 'CS-01'
  },
  PIPELINES: {
    P1: 'PIPELINE-1',
    P2: 'PIPELINE-2'
  }
});

export const IST_TIMEZONE = 'Asia/Kolkata';

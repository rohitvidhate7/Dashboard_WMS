# AquaMonitor Hardware Communication Protocol (STM32F103C8T6 ↔ ESP8266 ESP-01 ↔ Express API)

## 1. Physical Signal & Safety Architecture

- **Microcontroller:** STM32F103C8T6 (`MCU-01`)
  - Reads level sensors (`LS-01`, `LS-02`, `LS-03`), YF-S201 pulse interrupts (`FS-01`, `FS-02`), and ACS712 ADC (`CS-01` via 3.3V-safe resistor divider).
  - Drives pump contactor/relay (`PUMP-01`), solenoid valves (`V-01`, `V-02`), and buzzer (`BUZ-01`) through proper opto-isolated relay/contactor drivers — **never directly from STM32 GPIO**.
  - **Enforces all safety interlocks locally even when Wi-Fi/ESP8266 is disconnected.**
- **Wi-Fi Bridge:** ESP8266 ESP-01 (`WIFI-01`)
  - Communicates with STM32 over UART (`115200 bps`, newline-delimited JSON frames `\n`).
  - Forwards telemetry and heartbeats to Express REST API over Wi-Fi (`x-device-id`, `x-device-key` headers).
  - Polls `/api/hardware/commands/poll`, forwards command JSON to STM32 over UART, and posts STM32's acknowledgement back to `/api/hardware/commands/:id/ack`.

---

## 2. UART Frame: STM32 → ESP8266 (Telemetry)

Send one JSON line every 5–10 seconds (or on actuator state change):

```json
{
  "type": "telemetry",
  "deviceId": "MCU-01",
  "bootId": "boot-0001",
  "sequenceId": 42,
  "deviceTimestamp": 1765891200,
  "intervalSec": 5,
  "stm32UptimeSec": 210,
  "tanks": {
    "T1": { "sensorId": "LS-01", "distanceCm": 42.5, "valid": true },
    "T2": { "sensorId": "LS-02", "distanceCm": 68.0, "valid": true },
    "T3": { "sensorId": "LS-03", "valid": false, "errorCode": "TIMEOUT" }
  },
  "flows": {
    "FS-01": { "sensorId": "FS-01", "pulseCountDelta": 150, "pulseFrequencyHz": 30.0, "valid": true },
    "FS-02": { "sensorId": "FS-02", "pulseCountDelta": 0, "pulseFrequencyHz": 0.0, "valid": true }
  },
  "current": {
    "sensorId": "CS-01",
    "adcRaw": 2293,
    "valid": true
  },
  "actuators": {
    "pumpRunning": true,
    "pumpFeedbackVerified": true,
    "pumpMode": "MANUAL",
    "valve1Open": true,
    "valve1FeedbackVerified": true,
    "valve2Open": false,
    "valve2FeedbackVerified": true,
    "hardwareSafetyTripped": false,
    "safetyReason": null,
    "buzzerActive": false
  }
}
```

**Important:** Never send `0` for a disconnected/failed sensor. Set `"valid": false` and provide `"errorCode"`.

---

## 3. UART Frame: ESP8266 → STM32 (Command) & STM32 → ESP8266 (Ack)

### Command forwarded to STM32:
```json
{
  "type": "cmd",
  "commandId": "6760a1b2c3d4e5f600000001",
  "commandType": "VALVE_OPEN",
  "targetId": "V-01",
  "payload": { "valveId": "V-01" }
}
```

### Acknowledgement returned by STM32 after local safety validation:
```json
{
  "type": "ack",
  "commandId": "6760a1b2c3d4e5f600000001",
  "status": "EXECUTED",
  "feedbackVerified": true,
  "rejectionReason": null
}
```
If STM32 local safety rejects the command (e.g., `T1` low water, both valves closed, or simultaneous valve request):
```json
{
  "type": "ack",
  "commandId": "6760a1b2c3d4e5f600000001",
  "status": "REJECTED",
  "feedbackVerified": false,
  "rejectionReason": "STM32_SAFETY_LOW_SOURCE_TANK"
}
```

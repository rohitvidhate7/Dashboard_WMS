# AquaMonitor – IoT-Based Smart Industrial Water Management System (Live Hardware Only)

Full-stack MERN + Socket.IO industrial water management platform built for **STM32F103C8T6 + ESP8266 ESP-01** hardware.

## Truthful Data Policy
- **Zero simulated/demo readings**: No fake numbers, mock sensors, or auto-acked commands.
- Disconnected hardware displays **DEVICE OFFLINE – REAL HARDWARE DATA UNAVAILABLE**.
- Disconnected sensors display **SENSOR OFFLINE – NO VALID READING**.
- Uncalibrated flow/current/level sensors retain raw readings while explicitly flagging uncalibrated status (never assumes 450 pulses/L without admin calibration).

---

## Setup Instructions

### 1. Configure Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` and set:
- `MONGODB_URI` (your MongoDB Atlas connection string)
- `JWT_SECRET` (long random string)
- `DEVICE_API_KEY_HASH_SECRET` (long random string)
- `SEED_ADMIN_EMAIL` & `SEED_ADMIN_PASSWORD`

Then install, seed, and start:
```powershell
cd backend
npm install
npm run seed
npm run dev
```
> Copy the printed `x-device-key` shown once by `npm run seed` into your ESP8266 configuration.

### 2. Configure Frontend (`frontend/.env`)
Copy `frontend/.env.example` to `frontend/.env`:
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` and sign in with your seeded admin credentials.

### 3. Automated Tests (Isolated In-Memory MongoDB)
```powershell
cd backend
npm test
```

### 4. Firmware Integration
See `firmware-protocol/PROTOCOL.md`, `firmware-protocol/esp8266_bridge.ino`, and `firmware-protocol/stm32_safety_spec.h`.

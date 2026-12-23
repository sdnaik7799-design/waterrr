# AquaSentinel — Hardware Integration Guide (ESP32 / Arduino Uno)

AquaSentinel operates in **DEMO MODE** by default with virtual telemetry. When you are ready to connect physical hardware, switch `dataSourceMode` to `HARDWARE` in **Settings** (or set `DATA_SOURCE_MODE=HARDWARE` in `backend/.env`).

---

## 1. Data-Source Separation Architecture

- **DEMO mode:** Virtual backend simulation engine (`backend/src/simulation/simulationEngine.ts`) writes rows tagged `source: "DEMO"` from device `DEMO-SIM-01`.
- **HARDWARE mode:** Simulation ticks automatically yield so real authenticated microcontroller payloads (`source: "HARDWARE"`) are never overwritten.

AquaSentinel **never** marks a hardware device as `ONLINE` unless a valid authenticated telemetry payload arrives from it.

---

## 2. Authenticated Device Telemetry Endpoint

- **Method:** `POST`
- **URL:** `http://<LAPTOP_LAN_IP>:5000/api/hardware/telemetry`
- **Headers:**
  - `Content-Type: application/json`
  - `x-device-api-key: <HARDWARE_API_KEY from backend/.env>`

### Request Payload

```json
{
  "deviceId": "ESP32-MAIN-01",
  "deviceName": "ESP32 Primary Controller",
  "deviceType": "ESP32",
  "firmwareVersion": "1.0.0",
  "ipAddress": "192.168.1.42",
  "rssiDbm": -58,
  "tankLevelPercent": 67.5,
  "flowRateLpm": 14.2,
  "totalLiters": 1824.6,
  "leakageSensors": {
    "pipe": 9.5,
    "tankArea": 11.2,
    "surrounding": 5.8
  },
  "motorReportedState": "ON"
}
```

> `leakageSensors` accepts either boolean (`true` = leak) or numeric moisture percentage (`0–100`, values `>= 60` trigger `LEAKAGE_DETECTED`).

### Server Response (`202 Accepted`)

```json
{
  "success": true,
  "data": {
    "accepted": true,
    "deviceId": "ESP32-MAIN-01",
    "motorCommand": "ON",
    "faultLocked": false,
    "timestamp": "2026-12-22T14:15:00.000Z"
  }
}
```

The ESP32 should drive its pump relay strictly according to `data.motorCommand` (`ON` or `OFF`). If `faultLocked` is `true`, keep the relay open until the administrator resets the system from the web dashboard.

---

## 3. Recommended Pin Mapping (ESP32)

| Component | ESP32 Pin | Notes |
| --- | --- | --- |
| HC-SR04 Ultrasonic TRIG | GPIO 5 | Distance-to-level conversion |
| HC-SR04 Ultrasonic ECHO | GPIO 18 | Use voltage divider (5V → 3.3V) |
| YF-S201 Flow Sensor | GPIO 19 | Interrupt pulse counter |
| Pipe Leak Probe (Zone 1) | GPIO 32 | Analog ADC1 input |
| Tank Area Probe (Zone 2) | GPIO 33 | Analog ADC1 input |
| Surrounding Probe (Zone 3) | GPIO 34 | Analog ADC1 input |
| 5V Relay (Pump Control) | GPIO 26 | Active-LOW optocoupled relay |
| Local Fail-safe Buzzer | GPIO 27 | Sounds on critical leak |

---

## 4. Minimal ESP32 Arduino Sketch Outline

```cpp
#include <WiFi.h>
#include <HTTPClient.h>

const char* SERVER_URL = "http://192.168.1.100:5000/api/hardware/telemetry";
const char* API_KEY = "REPLACE_WITH_HARDWARE_API_KEY";

void sendTelemetry(float tankPct, float flowLpm, float pipeLeak, float tankLeak, float envLeak) {
  if (WiFi.status() != WL_CONNECTED) return;

  HTTPClient http;
  http.begin(SERVER_URL);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("x-device-api-key", API_KEY);

  String payload = "{";
  payload += "\"deviceId\":\"ESP32-MAIN-01\",";
  payload += "\"deviceType\":\"ESP32\",";
  payload += "\"tankLevelPercent\":" + String(tankPct, 1) + ",";
  payload += "\"flowRateLpm\":" + String(flowLpm, 2) + ",";
  payload += "\"leakageSensors\":{\"pipe\":" + String(pipeLeak, 1) +
             ",\"tankArea\":" + String(tankLeak, 1) +
             ",\"surrounding\":" + String(envLeak, 1) + "}";
  payload += "}";

  int code = http.POST(payload);
  Serial.printf("Telemetry HTTP %d: %s\n", code, http.getString().c_str());
  http.end();
}
```

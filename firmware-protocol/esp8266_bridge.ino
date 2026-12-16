/*
 * AquaMonitor ESP8266 ESP-01 Transparent UART-to-REST Bridge
 * Hardware: ESP8266 ESP-01 <-> UART (115200) <-> STM32F103C8T6
 *
 * IMPORTANT: Replace placeholder Wi-Fi, Backend URL, and Device API Key
 * before flashing in Arduino IDE. Never commit real credentials.
 */

#include <ESP8266WiFi.h>
#include <ESP8266HTTPClient.h>
#include <WiFiClient.h>

const char* WIFI_SSID = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";

const char* BACKEND_BASE_URL = "http://YOUR_BACKEND_IP:5000/api/hardware";
const char* DEVICE_ID = "MCU-01";
const char* DEVICE_API_KEY = "YOUR_DEVICE_API_KEY_FROM_SEED";

unsigned long lastHeartbeatMs = 0;
unsigned long lastPollMs = 0;
String uartBuffer = "";

void postJson(const String& endpoint, const String& jsonBody) {
  if (WiFi.status() != WL_CONNECTED) return;

  WiFiClient client;
  HTTPClient http;
  String url = String(BACKEND_BASE_URL) + endpoint;

  if (http.begin(client, url)) {
    http.addHeader("Content-Type", "application/json");
    http.addHeader("x-device-id", DEVICE_ID);
    http.addHeader("x-device-key", DEVICE_API_KEY);
    http.POST(jsonBody);
    http.end();
  }
}

void sendHeartbeat() {
  String payload = "{";
  payload += "\"wifiRssiDbm\":" + String(WiFi.RSSI()) + ",";
  payload += "\"uptimeSec\":" + String(millis() / 1000) + ",";
  payload += "\"stm32Connected\":true,";
  payload += "\"firmwareVersion\":\"esp01-bridge-1.0.0\"";
  payload += "}";
  postJson("/heartbeat", payload);
}

void pollCommands() {
  if (WiFi.status() != WL_CONNECTED) return;

  WiFiClient client;
  HTTPClient http;
  String url = String(BACKEND_BASE_URL) + "/commands/poll";

  if (http.begin(client, url)) {
    http.addHeader("x-device-id", DEVICE_ID);
    http.addHeader("x-device-key", DEVICE_API_KEY);
    int code = http.GET();
    if (code == 200) {
      String body = http.getString();
      // Forward raw command payload line to STM32 UART for parsing and local safety execution
      if (body.indexOf("\"commands\":[{") >= 0) {
        Serial.println(body);
      }
    }
    http.end();
  }
}

void handleStm32Frame(const String& line) {
  if (line.indexOf("\"type\":\"ack\"") >= 0) {
    // Extract commandId to post to /commands/:id/ack
    int idIdx = line.indexOf("\"commandId\":\"");
    if (idIdx >= 0) {
      int start = idIdx + 13;
      int end = line.indexOf("\"", start);
      if (end > start) {
        String cmdId = line.substring(start, end);
        postJson("/commands/" + cmdId + "/ack", line);
      }
    }
  } else if (line.indexOf("\"type\":\"telemetry\"") >= 0) {
    postJson("/telemetry", line);
  }
}

void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
  }
  sendHeartbeat();
}

void loop() {
  while (Serial.available()) {
    char c = (char)Serial.read();
    if (c == '\n') {
      uartBuffer.trim();
      if (uartBuffer.length() > 0) {
        handleStm32Frame(uartBuffer);
      }
      uartBuffer = "";
    } else {
      uartBuffer += c;
    }
  }

  unsigned long now = millis();
  if (now - lastHeartbeatMs >= 10000) {
    lastHeartbeatMs = now;
    sendHeartbeat();
  }
  if (now - lastPollMs >= 3000) {
    lastPollMs = now;
    pollCommands();
  }
}

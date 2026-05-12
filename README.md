# Smart Tarp IoT System

Kien truc hien tai:

```text
React Dashboard <-> Node.js REST + Socket.IO <-> ESP32 HTTP WebServer
```

Khong dung MQTT broker. ESP32 tu mo HTTP server trong firmware, Node.js goi truc tiep vao ESP32 de lay telemetry va gui lenh dieu khien.

## Luong du lieu

1. ESP32 doc cam bien mua, anh sang, gio va trang thai cong tac hanh trinh.
2. ESP32 expose HTTP API:
   - `GET /api/state`
   - `POST /api/control`
3. Node.js poll `GET /api/state` theo `ESP32_POLL_INTERVAL_MS`.
4. Node.js push state realtime sang React bang Socket.IO.
5. React gui lenh ve Node.js qua `POST /api/control`.
6. Node.js forward lenh sang ESP32 qua `POST {ESP32_BASE_URL}/api/control`.

## Source

```text
firmware/smart_tarp.ino              ESP32 firmware + HTTP WebServer
server/server.js                     Node.js backend
server/services/esp-direct.service.js Ket noi truc tiep toi ESP32 HTTP API
client/src/                          React dashboard
```

## Cau hinh server

Sua `server/.env`:

```env
PORT=4000
NODE_ENV=development
CORS_ORIGIN=http://localhost:5173
ESP32_BASE_URL=http://172.20.10.10
ESP32_POLL_INTERVAL_MS=1000
ESP32_REQUEST_TIMEOUT_MS=2500
```

`ESP32_BASE_URL` phai la IP that cua ESP32 trong cung mang WiFi voi may chay Node.js.

Firmware dang cau hinh IP tinh:

```text
ESP32 IP: 172.20.10.10
Gateway: 172.20.10.1
Subnet: 255.255.255.240
DNS: 8.8.8.8
```

Neu router cua ban khac dai mang, doi `STATIC_IP`, `GATEWAY_IP`, `SUBNET_MASK`, `DNS_IP` trong `firmware/smart_tarp.ino`, sau do doi `ESP32_BASE_URL` trong `server/.env` cho trung.

## API Node.js

```http
GET /api/state
GET /api/history
POST /api/control
```

Body gui lenh:

```json
{"command":"OPEN"}
```

Lenh hop le:

```text
OPEN
CLOSE
STOP
AUTO_ON
AUTO_OFF
```

## API ESP32

```http
GET http://<esp32-ip>/api/state
POST http://<esp32-ip>/api/control
```

Vi du:

```powershell
Invoke-RestMethod -Uri http://172.20.10.10/api/state
Invoke-RestMethod -Method Post -Uri http://172.20.10.10/api/control -ContentType "application/json" -Body '{"command":"OPEN"}'
```

## Chay chuong trinh

Backend:

```powershell
cd server
npm install
npm run dev
```

Frontend:

```powershell
cd client
npm install
npm run dev
```

Firmware:

1. Mo `firmware/smart_tarp.ino` bang Arduino IDE.
2. Chon board ESP32 va COM port.
3. Flash len ESP32.
4. Mo Serial Monitor de xem IP ESP32.
5. Cap nhat IP do vao `server/.env`.

## Logic auto

- Gio manh `>= WIND_STRONG_THRESHOLD_KMH`: dong bat, uu tien cao nhat.
- Neu khong gio manh: mo bat khi co mua hoac troi nang.
- Khi khong co mua, khong nang, khong gio manh: giu trang thai hien tai.

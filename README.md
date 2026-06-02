
<<<<<<< HEAD
=======
Kien truc hien tai theo firmware:

```text
ESP32 <-> HiveMQ Cloud MQTT <-> Node.js MQTT bridge + Socket.IO <-> React Dashboard
```

ESP32 khong mo HTTP server. Firmware `firmware/smart_tarp.ino` publish telemetry len MQTT va subscribe topic dieu khien. Backend Node.js subscribe MQTT de luu state, day realtime sang frontend bang Socket.IO, va gui lenh tu dashboard ve ESP32 qua MQTT.

## MQTT topics

Firmware dang dung:

```text
smart_tarp/sensor/rain      payload: {"detected":true,"raw":1,"at":123}
smart_tarp/sensor/light     payload: {"raw":3000,"percent":73.2,"isNight":false,"at":123}
smart_tarp/sensor/wind      payload: {"raw":900,"voltage":0.72,"speed":12.4,"at":123}
smart_tarp/status/mode      payload: {"mode":"AUTO","at":123}
smart_tarp/status/tarp      payload: {"tarpState":"OPEN","motorState":"STOPPED","limitOpen":true,...}
smart_tarp/control/cmd      payload: {"command":"OPEN"}
```

Lenh hop le:

```text
OPEN
CLOSE
STOP
AUTO_ON
AUTO_OFF
AUTO_TOGGLE
```

## Cau hinh

Sua `server/.env` de khop voi firmware:

```env
PORT=4000
NODE_ENV=development
CORS_ORIGIN=*
MQTT_BROKER_URL=mqtts://57eadc1e93784fcc8ae741e9e0119ce7.s1.eu.hivemq.cloud:8883
MQTT_CLIENT_ID=smart-tarp-server
MQTT_USERNAME=admin
MQTT_PASSWORD=Admin123
MQTT_TOPIC_RAIN=smart_tarp/sensor/rain
MQTT_TOPIC_LIGHT=smart_tarp/sensor/light
MQTT_TOPIC_WIND=smart_tarp/sensor/wind
MQTT_TOPIC_MODE=smart_tarp/status/mode
MQTT_TOPIC_TARP=smart_tarp/status/tarp
MQTT_TOPIC_COMMAND=smart_tarp/control/cmd
MQTT_OFFLINE_TIMEOUT_MS=8000
MQTT_MAX_QUEUED_COMMANDS=20
```

Neu doi HiveMQ host/user/password/topic trong firmware thi doi tuong ung trong `server/.env`. Khi broker MQTT dang reconnect, backend se tam xep hang toi da `MQTT_MAX_QUEUED_COMMANDS` lenh de frontend khong bi loi gui lenh do mat ket noi ngan.

## Phan cung

Ket noi mac dinh trong firmware:

```text
Rain sensor DO        -> GPIO 33
LDR analog divider    -> GPIO 34
Wind DC generator ADC -> GPIO 35
Limit OPEN            -> GPIO 18
Limit CLOSE           -> GPIO 19
Button OPEN           -> GPIO 21
Button CLOSE          -> GPIO 22
Button AUTO           -> GPIO 23
L298N IN1             -> GPIO 26
L298N IN2             -> GPIO 27
L298N ENA             -> GPIO 25
GND ESP32             -> GND chung cam bien + L298N
```

Cam bien gio tu che: motor DC 5V tao dien ap, qua diode 1N4007, tu 10uF loc nhieu, dien tro 10k keo xuong GND, diem do dua vao GPIO 35. Dien ap vao ADC ESP32 phai <= 3.3V.

## Chay he thong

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

## App dien thoai

Frontend React da duoc cau hinh thanh Progressive Web App (PWA), dung chung API va Socket.IO voi dashboard. App co the mo tren dien thoai trong cung mang LAN de xem telemetry realtime, dang nhap va gui lenh dieu khien theo quyen tai khoan.

Chay ban build on dinh tu backend:

```powershell
cd client
npm run build
cd ..\server
npm run dev
```

Tim IP LAN cua may chay server, vi du `192.168.1.20`, sau do mo tren dien thoai:

```text
http://192.168.1.20:4000
```

Backend tu phuc vu `client/dist` tai `/` neu frontend da duoc build. Nut **Cai app** se hien tren man hinh dang nhap va header khi trinh duyet cho phep cai:

```text
Android Chrome   Bam Cai app hoac menu Install app
iPhone Safari    Bam Cai app, sau do Share > Add to Home Screen
```

De trinh duyet Android kich hoat day du service worker va cai PWA, dia chi production can dung HTTPS. Khi phat trien trong LAN bang HTTP, van co the mo dashboard va dieu khien truc tiep tren dien thoai; iPhone Safari co the them shortcut bang **Add to Home Screen**.

Neu chi can chay frontend development truc tiep tren LAN:

```powershell
cd client
npm run dev -- --host 0.0.0.0
```

Sau do mo `http://<IP-LAN>:5173`. Frontend tu doi dia chi API tu `localhost` sang IP cua may chay server.

Firmware:

1. Cai thu vien Arduino: `PubSubClient`.
2. Mo `firmware/smart_tarp.ino`.
3. Sua WiFi va MQTT neu can.
4. Chon board ESP32 va flash.
5. Mo Serial Monitor 115200 de xem WiFi/MQTT reconnect.

## Tai khoan va phan quyen

Dashboard dang co 3 tai khoan demo, mat khau deu la `123`:

```text
admin  role admin   Xem dashboard, xem lich su, dieu khien bat, cau hinh he thong, quan ly thiet bi, quan ly tai khoan
user   role user    Xem dashboard, xem lich su, dieu khien bat
view   role viewer  Chi xem dashboard va lich su, khong duoc gui lenh dieu khien
```

Frontend luu token dang nhap trong `localStorage` va gui len backend bang `Authorization: Bearer <token>`. Backend kiem tra token va quyen `control_tarp` truoc khi nhan `POST /api/control` hoac lenh Socket.IO `control:command`.

Tai khoan `admin` co them panel **Auto Thresholds** tren dashboard de cau hinh:

```text
lightDayPercent    Nguong anh sang de mo bat khi troi nang
lightNightPercent  Nguong anh sang xac dinh troi toi
windStrongKmh      Nguong gio manh de dong bat trong AUTO mode
```

API cap nhat la `PUT /api/settings`, yeu cau token admin. Backend luu cau hinh vao state realtime va gui goi `CONFIG` xuong ESP32 qua MQTT topic dieu khien.

## Logic auto

- AUTO: gio manh `>= WIND_STRONG_THRESHOLD_KMH` thi dong bat, uu tien cao nhat.
- AUTO: neu khong mua va troi toi thi dong bat.
- AUTO: neu khong co gio manh, troi mua hoac nang to thi mo bat.
- LDR dang cau hinh `LDR_ACTIVE_LOW=true`: ADC cang thap thi anh sang cang manh.
- MANUAL: nut bam va lenh MQTT uu tien, tu chuyen sang MANUAL khi OPEN/CLOSE/STOP.
- Cong tac hanh trinh tu ngat motor khi mo/dong het.
- Motor co guard doi chieu, timeout bao ve, chong doi nut nhan va reconnect WiFi/MQTT.

## Source chinh

```text
firmware/smart_tarp.ino          ESP32 WiFi + MQTT + motor + sensor logic
server/server.js                 Express + Socket.IO bootstrap
server/services/mqtt.service.js  MQTT bridge theo topic firmware
server/services/state.service.js State store cho dashboard
client/src/pages/DashboardPage.jsx React dashboard
```
>>>>>>> d0c710e (feat: mo)

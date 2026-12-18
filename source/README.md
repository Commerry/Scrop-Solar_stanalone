# Solar Energy Dashboard

หน้าจอ Dashboard สำหรับติดตามการผลิตไฟฟ้าโซลาร์ของทุก plant และการชาร์จรถ EV ที่สถานีชาร์จ แสดงผลบนจอใหญ่ 1920×1080 (TV / จอติดผนัง) และปรับตามจอได้

ข้อมูลจริงมาจาก **SCORP API** (การผลิตโซล่าและรายได้ของ plant group) ผ่านตัวกลางข้อมูล [server/dashboard_api.py](server/dashboard_api.py) ซึ่งตอบหน้าจอตามรูปแบบใน [frontend/API.md](frontend/API.md)

- **ค่าที่ SCORP ยังไม่มี** (EV charger, grid, load, battery และการใช้ไฟ) หน้าจอจะเติมด้วยค่าจำลอง ติดป้าย **SIM** และไม่นำไปรวมในยอดรวม (เช่น รายได้รวม)
- **ไม่ได้ต่อตัวกลาง:** หน้าจอใช้ข้อมูลตัวอย่างทั้งหมด และหัวจอขึ้นป้าย **SAMPLE DATA**

## โครงสร้าง

```
solar-dashboard/
├── frontend/                 หน้าจอ Dashboard (Vue 3 + Vite + ECharts)
│   ├── src/config.js         การตั้งค่าหลัก (ชื่อ, โลโก้, รูปแบบการแสดงผล, รอบอัปเดตข้อมูล)
│   ├── src/api/              ตัวดึงข้อมูลจาก API และข้อมูลตัวอย่าง
│   ├── src/components/       การ์ดแต่ละส่วนและภาพกลาง
│   ├── public/logo.png       โลโก้ในวงกลมกลางจอ
│   ├── scripts/record-video.mjs  อัดวิดีโอหน้าจอเป็น MP4
│   └── API.md                รายละเอียด API ที่ backend ต้องส่งมา
├── server/                   ตัวกลางข้อมูล SCORP → หน้าจอ (Python, ใช้แค่ standard library)
│   ├── dashboard_api.py
│   └── api.env.example       ตัวอย่างไฟล์ตั้งค่า (token, group) — ไฟล์จริงห้าม commit
├── deploy/                   ติดตั้งบนเครื่อง Ubuntu (nginx, ตัวกลางข้อมูล, โหมดจอแสดงผล, รีโมท)
└── backend/                  mock server เดิมจาก template (ไม่ได้ใช้กับหน้าจอนี้)
```

## พัฒนาและทดสอบบนเครื่อง

ต้องมี Node.js 18 ขึ้นไป

```bash
cd frontend
npm install
npm run dev        # http://localhost:3000
npm run build      # สร้างไฟล์สำหรับใช้งานจริงใน frontend/dist
npm run preview    # เปิดดูไฟล์ที่ build แล้ว ที่ http://localhost:4173
```

## การตั้งค่า

แก้ที่ [frontend/src/config.js](frontend/src/config.js)

| ค่า | ความหมาย |
|---|---|
| `title` | ข้อความบนหัวจอ |
| `logo` | ไฟล์โลโก้กลางจอ (วางไว้ที่ `frontend/public/logo.png`) |
| `layout` | `'fixed'` = ทุกจอเห็นภาพ 1920×1080 เดียวกัน แค่ย่อหรือขยาย · `'responsive'` = จัดเรียงตามขนาดจอ ซึ่งเหมาะกับมือถือและแท็บเล็ต |
| `showDataStatus` | แสดงป้าย SAMPLE DATA หรือ OFFLINE บนหัวจอ |
| `animation` | รอบการเล่นแอนิเมชันกราฟซ้ำ และการไฮไลต์ทีละรายการ (หน่วยวินาที, 0 = ปิด) |
| `sampleTime` | เวลาที่ข้อมูลตัวอย่างใช้แสดง (มีผลเฉพาะตอนยังไม่ต่อ API) |
| `refresh` | ดึงข้อมูลแต่ละชุดใหม่ทุกกี่วินาที |

**ตัวเลือกใน URL** (ไม่ต้อง build ใหม่):
- `?layout=responsive` หรือ `?layout=fixed` เลือกรูปแบบการแสดงผลเฉพาะจอนั้น
- `?at=2026-11-17T08:30` ให้ข้อมูลตัวอย่างแสดงเวลาที่ต้องการ

### ข้อมูลจริงจาก SCORP

Token อยู่ที่ตัวกลางข้อมูลบนเครื่องเท่านั้น หน้าเว็บไม่เคยเห็น token และเรียกได้เฉพาะ `GET /api/dashboard/...` ผ่าน nginx

ทดสอบบนเครื่องพัฒนา:

```bash
cp server/api.env.example server/api.env      # ใส่ SCORP_API_TOKEN และ SCORP_GROUP_ID
python server/dashboard_api.py                # http://127.0.0.1:3001/api/dashboard/
# อีก terminal: frontend/.env มี VITE_API_BASE=/api/dashboard แล้ว
cd frontend && npm run dev
```

| ค่าใน api.env | ความหมาย |
|---|---|
| `SCORP_API_TOKEN` | token ของ SCORP API (ห้าม commit) |
| `SCORP_API_TOKEN_EXPIRES` | วันหมดอายุของ token (ISO) ให้จอเตือนล่วงหน้า 2 สัปดาห์ ว่าง = ไม่หมดอายุ (`renew-token.sh` ใส่ให้) |
| `SCORP_GROUP_ID` | plant group ที่แสดง (`/api/production/summary` มีรายชื่อ group) |
| `CAPACITY_KWP` | กำลังติดตั้งรวมของ group (kWp) ไม่บังคับ ยังไม่ได้แสดงบนจอ |
| `CO2_KG_PER_KWH` | CO₂ ที่ลดได้ต่อ kWh (ค่าเริ่มต้น 0.5) |

ที่มาของค่าหลัก:
- **PV power ตอนนี้:** คำนวณจากยอด kWh วันนี้ที่เพิ่มขึ้นระหว่างการอัปเดต 2 รอบของ SCORP (ทุกราว 10 นาที)
- **กราฟรายชั่วโมง:** ข้อมูลรายชั่วโมงของ SCORP ช้ากว่าจริง 2–3 ชม. ชั่วโมงล่าสุดจึงเติมจากค่า realtime (ถ้าไม่มี ใช้ยอดของ station ที่ส่งมาแล้ว ปรับสัดส่วนเป็นทั้ง group) ชั่วโมงกลางคืนเป็น 0 และชั่วโมงที่ขาดตรงกลางลากเส้นต่อจากชั่วโมงข้างเคียง กราฟจึงไม่มีช่องว่าง
- **รายได้รายเดือนย้อนหลัง:** ต้องดึงทีละ station ทีละเดือน จะโหลดเบื้องหลังครั้งแรกแล้ว cache ไว้ เดือนที่ยังไม่มีข้อมูล (ก่อนเริ่มเก็บ) แสดงแท่งจำลองแบบจาง ติดป้าย SIM ปรับสเกลตามเดือนที่มีข้อมูลจริง และไม่นับในยอดรวม
- **PV power:** ถ้ายังคำนวณไม่ได้ (ตัวกลางเพิ่งเริ่ม หรือ SCORP ไม่อัปเดตเกิน 40 นาที) แสดงค่าจำลองติดป้าย SIM จนกว่าจะมีค่าจริง

ถ้าตัวกลางหรือ SCORP ไม่ตอบ หน้าจอจะแสดงข้อมูลชุดล่าสุดค้างไว้ และหัวจอขึ้นป้ายบอกสาเหตุ พร้อมเวลาที่ได้ข้อมูลครั้งล่าสุด:

| ป้าย | สาเหตุ | แก้ |
|---|---|---|
| **OFFLINE** | ตัวกลางข้อมูลบนเครื่องไม่ตอบ | `systemctl status solar-dashboard-api`, `journalctl -u solar-dashboard-api -n 30` |
| **TOKEN EXPIRED** | SCORP ไม่รับ token (หมดอายุหรือถูกยกเลิก) | สร้าง token ใหม่ (ด้านล่าง) |
| **NO LINK TO SCORP** | เครื่องต่อ SCORP ไม่ได้ (เน็ตหน้างานหรือ SCORP ล่ม) | เช็คเน็ต: `curl -sI https://scorp-api.factoryboxx.com/health` |
| **SCORP ERROR** | SCORP ตอบกลับเป็น error | รอ SCORP กลับมา หรือแจ้งผู้ดูแล SCORP |
| **TOKEN EXPIRES …** (สีเหลือง) | token จะหมดอายุภายใน 2 สัปดาห์ | สร้าง token ใหม่ก่อนถึงวันนั้น |

สถานะเดียวกันดูได้ที่ `curl -s http://127.0.0.1/api/dashboard/health` (ช่อง `scorp.reason`, `scorp.lastOk`, `tokenExpiresAt`)

**สร้าง token ใหม่** (บนเครื่องจอ ผ่าน SSH หรือ RDP) ใช้ username/password ของ admin ใน SCORP ซึ่งใช้ครั้งเดียวและไม่ถูกเก็บไว้ token ใหม่เขียนลง `/etc/solar-dashboard/api.env` โดยตรงและไม่แสดงบนจอ จากนั้นสคริปต์รีสตาร์ทตัวกลางข้อมูลและเช็คว่าข้อมูลกลับมา:

```bash
sudo bash /opt/solar-dashboard/renew-token.sh              # token ไม่มีวันหมดอายุ
sudo bash /opt/solar-dashboard/renew-token.sh --days 365   # หรือให้หมดอายุใน 365 วัน (จอเตือนก่อน 2 สัปดาห์)
```

token เก่ายังอยู่ใน SCORP ถ้าไม่ใช้แล้ว ให้ admin ลบที่ SCORP (`DELETE /api/tokens/{id}`)

## อัดวิดีโอ

ต้องมี Chrome หรือ Edge และ ffmpeg ติดตั้งไว้

```bash
cd frontend
npm run build && npm run preview      # เปิดค้างไว้ใน terminal หนึ่ง
npm run record -- --seconds 60        # อีก terminal → video/dashboard-1920x1080.mp4
```

## ติดตั้งบนเครื่อง Ubuntu

หน้าจอเป็นไฟล์ static ที่ให้ nginx เสิร์ฟ เครื่อง Ubuntu จึงไม่ต้องติดตั้ง Node.js

สั่งจากเครื่องที่พัฒนา (Git Bash บน Windows, macOS หรือ Linux):

```bash
# ครั้งแรก: ข้อมูลจริง + จอของเครื่องแสดง dashboard เต็มจอตอนเปิดเครื่อง
deploy/deploy.sh user@192.168.1.50 --api-env server/api.env --kiosk
# อัปเดตครั้งต่อไป (ใช้ค่าตั้งของตัวกลางที่อยู่บนเครื่องแล้ว)
deploy/deploy.sh user@192.168.1.50 --api
# ตัวเลือกอื่น
deploy/deploy.sh user@192.168.1.50 --port 8080 --ssh-port 22 --key ~/.ssh/id_ed25519
```

สคริปต์จะ build หน้าจอ แพ็กไฟล์ ส่งขึ้นเครื่องทาง SSH แล้วรัน [deploy/install.sh](deploy/install.sh) ด้วย sudo ซึ่งจะ:
1. ติดตั้ง nginx ถ้ายังไม่มี
2. แตกไฟล์ไว้ที่ `/var/www/solar-dashboard/releases/<วันเวลา>` และชี้ `current` ไปที่ชุดใหม่ (เก็บไว้ 3 ชุดล่าสุด)
3. ตั้งค่า site ของ nginx และปิด site ตัวอย่างของ nginx ถ้าใช้พอร์ต 80
4. เปิดพอร์ตใน ufw ถ้าเปิด firewall ไว้
5. ถ้าใช้ `--api` / `--api-env`: ติดตั้งตัวกลางข้อมูลเป็น service `solar-dashboard-api` (token อยู่ที่ `/etc/solar-dashboard/api.env` เปิดอ่านได้แค่ root) ดู log ด้วย `journalctl -u solar-dashboard-api`
6. ถ้าใช้ `--kiosk`: รัน [deploy/kiosk.sh](deploy/kiosk.sh) (ด้านล่าง)

ผู้ใช้บนเครื่อง Ubuntu ต้องใช้ sudo ได้ ถ้าไม่ใส่ `--api` หรือ `--api-env` หน้าจอจะใช้ข้อมูลตัวอย่าง

### โหมดจอแสดงผล (kiosk)

สำหรับ Ubuntu desktop (GNOME/GDM) ที่ต่อจอไว้ หลังติดตั้งให้ reboot หนึ่งครั้ง ระบบจะ:
- login เข้า user เองตอนเปิดเครื่อง
- เปิด Chromium เต็มจอที่ `http://localhost/` ถ้า Chromium ปิดไปจะเปิดใหม่เอง
- ไม่ดับจอ ไม่ล็อกจอ ไม่ sleep และไม่แสดง notification, หน้าต่างอัปเดต หรือ crash report ทับหน้าจอ
- ซ่อนเมาส์เมื่อไม่ขยับ 3 วินาที

ค่าตั้งอยู่ที่ `/etc/solar-dashboard/kiosk.conf` (URL และ flag ของ Chromium) กลับเป็น desktop ปกติด้วย:

```bash
sudo bash kiosk.sh --user <ชื่อ user> --remove     # แล้ว reboot
```

### รีโมทจากภายนอก

ใช้ตรวจหรือแก้เครื่องหลังนำไปติดตั้งหน้างาน ไม่ต้องเปิดพอร์ตที่เราเตอร์ของหน้างาน
- **Tailscale:** เครือข่ายส่วนตัวระหว่างเครื่องนี้กับคอมพิวเตอร์และมือถือที่ login บัญชี Tailscale เดียวกัน
- **GNOME Remote Desktop (RDP):** เห็นจอจริงและใช้เมาส์ คีย์บอร์ดได้ โดยไม่ต้องมีคนกดอนุญาตที่หน้าเครื่อง

ติดตั้ง (รันบนเครื่อง หลังตั้งโหมดจอแสดงผลแล้ว):

```bash
sudo bash remote-access.sh --user <ชื่อ user> [--rdp-password <รหัส>]   # ไม่ใส่รหัส = สุ่มให้และพิมพ์ออกมา
sudo tailscale up --hostname=solar-dashboard                          # เปิดลิงก์ที่ได้ แล้ว login บัญชี Tailscale
```

เชื่อมต่อ (จากที่ไหนก็ได้ ติดตั้ง Tailscale ที่เครื่องของเรา และ login บัญชีเดียวกัน):
- **ดูจอ:** Windows ใช้ Remote Desktop Connection (`mstsc`) ไปที่ `solar-dashboard` หรือ IP 100.x.x.x ของเครื่อง (ดูได้ที่ `tailscale ip -4`) ด้วย user RDP (`solar`) และรหัส RDP ส่วนมือถือใช้แอป Windows App
- **SSH และอัปเดต:** `ssh <user>@solar-dashboard` และ `deploy/deploy.sh <user>@solar-dashboard --api`

ข้อควรรู้:
- **ผูก Tailscale ให้เสร็จก่อนนำเครื่องออกไปหน้างาน** และเช็คว่าเครื่องขึ้นในรายการ Machines แล้ว ถ้าไปถึงหน้างานแล้วยังไม่ได้ผูก ต้องมีคนที่นั่นเสียบคีย์บอร์ด กด Ctrl+Alt+T แล้วรัน `sudo tailscale up --hostname=solar-dashboard --qr` จากนั้นสแกน QR ด้วยมือถือเพื่อ login
- ใน Tailscale admin console ให้กด **Disable key expiry** ของเครื่องนี้ ไม่อย่างนั้นเครื่องจะหลุดจากเครือข่ายเองหลัง 180 วัน
- สคริปต์เปลี่ยน login keyring ของ user เป็นแบบไม่เข้ารหัส เพราะเครื่อง login เองโดยไม่ใส่รหัส ถ้า keyring ล็อก RDP จะเด้งหน้าต่างถามรหัสทับ dashboard ไฟล์เดิมเก็บไว้เป็น `login.keyring.locked-*`
- RDP เปิดที่พอร์ต 3389 ในวง LAN ด้วย ควรตั้งรหัสที่เดายาก
- ปิด: `grdctl rdp disable` (ในฐานะ user) และ `sudo tailscale down`

ย้อนกลับไปเวอร์ชันก่อนหน้า:

```bash
ls /var/www/solar-dashboard/releases
sudo ln -sfn /var/www/solar-dashboard/releases/<ชุดก่อนหน้า> /var/www/solar-dashboard/current
```

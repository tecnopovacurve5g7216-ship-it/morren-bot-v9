# 🤖 Morren Bot — WhatsApp Bot + Web Dashboard (Railway Ready)

Bot WhatsApp **Morren Bot** lengkap dengan **700 fitur aktif**, pembuat stiker **`.brat`** background putih auto-fit, tampilan **`.menu`** estetik, serta **Web Dashboard** untuk menghidupkan/mematikan bot, **Scan QR Code**, dan **Kode Pairing** langsung dari browser.

---

## 📁 Struktur Folder
```
morren-bot/
├── index.js              # Server Web Dashboard + API + Socket.IO
├── config.js             # Pengaturan bot (nama, prefix, owner, mode)
├── Dockerfile            # Siap deploy ke Railway (termasuk font Linux untuk .brat)
├── railway.json          # Konfigurasi build Railway
├── package.json          # Daftar library Node.js
├── public/index.html     # Tampilan Web Panel (Start/Stop/QR/Pairing/Logs)
└── src/
    ├── bot.js            # Koneksi WhatsApp Baileys
    ├── brat.js           # Pembuat stiker .brat (auto-size 512x512 WebP)
    ├── menu.js           # Format .menu kotak 7 kategori
    ├── store.js          # Penyimpanan JSON (user, XP, koin, grup)
    ├── registry.js       # Pengumpul semua 700 perintah
    └── commands/         # Modul perintah per kategori
```

---

## 🚀 Cara Pasang di Railway (Untuk Pemula)

1. **Upload ke GitHub**
   - Buat akun di [github.com](https://github.com) → klik **New repository** (nama bebas, misalnya `morren-bot`).
   - Upload semua isi folder `morren-bot` ini ke repository tersebut (jangan masukkan `node_modules` atau `auth_info`).

2. **Deploy di Railway**
   - Buka [railway.app](https://railway.app) lalu login pakai akun GitHub.
   - Klik **New Project** → **Deploy from GitHub repo** → pilih `morren-bot`.
   - Railway otomatis membaca `Dockerfile` dan `railway.json` lalu mulai build.

3. **Tambahkan Variables (Pengaturan)**
   - Di halaman project Railway, buka tab **Variables**, tambahkan:
     - `OWNER_NUMBER` = nomor WA kamu format `628xxxxxxxxxx` (tanpa `+` atau spasi)
     - `BOT_NAME` = `MORREN BOT`
     - `PREFIX` = `.`
     - `ADMIN_PASSWORD` = (opsional) password untuk mengunci Web Dashboard
     - `AUTO_START` = `false`

4. **Tambahkan Volume (Penting supaya sesi WA tidak hilang saat restart)**
   - Di service Railway → klik kanan / tab **Volumes** → **Add Volume**.
   - Isi **Mount Path**: `/app/auth_info`
   - (Opsional) tambah satu volume lagi untuk database di `/app/data`.

5. **Buka Web Dashboard & Hubungkan WhatsApp**
   - Buka tab **Settings** → **Networking** → klik **Generate Domain**.
   - Buka link domain Railway tersebut di browser HP atau laptop.
   - Pilih salah satu:
     - **Scan QR Code**: klik **Start Bot** → scan QR dari WhatsApp (*Perangkat Tertaut → Tautkan Perangkat*).
     - **Kode Pairing**: pindah ke tab **Kode Pairing** → ketik nomor WA bot (`628...`) → klik **Start Bot** → masukkan kode `XXXX-XXXX` yang muncul di WhatsApp (*Perangkat Tertaut → Tautkan dengan nomor telepon*).

6. **Tes Bot di WhatsApp**
   - Ketik `.menu` → muncul menu utama & 7 kategori.
   - Ketik `.menu all` → lihat semua 700 perintah aktif.
   - Ketik `.brat haloo` → muncul stiker tulisan **haloo** background putih dengan ukuran huruf otomatis menyesuaikan!
   - Ketik `.ping` → cek kecepatan & uptime bot.
   - Ketik `.mcstatus play.hypixel.net` → cek status server Minecraft live.

---

## 💻 Cara Jalanin di Laptop / PC Lokal

1. Pastikan sudah install **Node.js versi 20 atau lebih baru** dari [nodejs.org](https://nodejs.org).
2. Buka Terminal / CMD di dalam folder `morren-bot`.
3. Jalankan:
   ```bash
   npm install
   npm start
   ```
4. Buka browser ke `http://localhost:3000`.
5. Hubungkan WhatsApp pakai QR Code atau Kode Pairing!

const axios = require('axios');
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const PRAYER_LIST = [
  { key: 'Fajr', label: 'Subuh' },
  { key: 'Dhuhr', label: 'Dzuhur' },
  { key: 'Asr', label: 'Ashar' },
  { key: 'Maghrib', label: 'Maghrib' },
  { key: 'Isha', label: 'Isya' },
];

const RANDOM_CITIES = [
  'Bengkulu',
  'Jakarta',
  'Bandung',
  'Surabaya',
  'Yogyakarta',
  'Semarang',
  'Medan',
  'Palembang',
  'Makassar',
  'Balikpapan',
  'Denpasar',
  'Padang',
  'Pekanbaru',
  'Pontianak',
  'Banjarmasin',
  'Manado',
  'Malang',
  'Solo',
  'Lampung',
  'Mataram',
];

const cache = new Map(); // `${dateStr}|${city}|${tz}` -> timings object
const sentKeys = new Set(); // `${dateStr}|${key}|${kind}`

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function pickRandomCity() {
  return RANDOM_CITIES[Math.floor(Math.random() * RANDOM_CITIES.length)];
}

function getLocalParts(timeZone = 'Asia/Jakarta', date = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = fmt.formatToParts(date);
  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  const hour = map.hour === '24' ? '00' : map.hour;
  return {
    dateStr: `${map.year}-${map.month}-${map.day}`,
    hhmm: `${hour}:${map.minute}`,
    minutesNow: parseInt(hour, 10) * 60 + parseInt(map.minute, 10),
  };
}

function parseHHMM(val) {
  const clean = String(val || '').trim().split(' ')[0];
  const m = clean.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = parseInt(m[1], 10);
  const min = parseInt(m[2], 10);
  return {
    text: `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`,
    totalMinutes: h * 60 + min,
  };
}

async function fetchPrayerTimes(city = 'Bengkulu', timeZone = 'Asia/Jakarta') {
  const rawCity = String(city || 'Bengkulu').trim() || 'Bengkulu';
  const isRandom = rawCity.toLowerCase() === 'random' || rawCity.toLowerCase() === 'acak';
  const cleanCity = isRandom ? pickRandomCity() : rawCity;
  const { dateStr } = getLocalParts(timeZone);
  const cacheKey = `${dateStr}|${cleanCity.toLowerCase()}|${timeZone}`;
  if (!isRandom && cache.has(cacheKey)) {
    return cache.get(cacheKey);
  }
  if (isRandom && cache.has(cacheKey)) {
    return { ...cache.get(cacheKey), isRandomMode: true };
  }

  try {
    const res = await axios.get('https://api.aladhan.com/v1/timingsByCity', {
      params: {
        city: cleanCity,
        country: 'Indonesia',
        method: 20, // Kemenag RI
      },
      timeout: 12000,
    });

    const raw = res.data?.data?.timings;
    if (!raw) throw new Error('Data jadwal sholat kosong dari API');

    const schedule = PRAYER_LIST.map((p) => {
      const parsed = parseHHMM(raw[p.key]);
      return {
        key: p.key,
        label: p.label,
        time: parsed ? parsed.text : String(raw[p.key] || '--:--'),
        totalMinutes: parsed ? parsed.totalMinutes : -1,
      };
    });

    const payload = {
      city: cleanCity,
      requestedCity: rawCity,
      isRandomMode: isRandom,
      timeZone,
      date: dateStr,
      source: 'Aladhan (Kemenag RI)',
      schedule,
    };

    cache.set(cacheKey, payload);
    if (cache.size > 24) {
      const firstKey = cache.keys().next().value;
      cache.delete(firstKey);
    }
    return payload;
  } catch (err) {
    return {
      city: cleanCity,
      requestedCity: rawCity,
      isRandomMode: isRandom,
      timeZone,
      date: dateStr,
      source: 'offline',
      error: err.message,
      schedule: [],
    };
  }
}

function getNextPrayer(data) {
  if (!data || !Array.isArray(data.schedule) || data.schedule.length === 0) return null;
  const { minutesNow } = getLocalParts(data.timeZone || 'Asia/Jakarta');
  for (const item of data.schedule) {
    if (item.totalMinutes > minutesNow) {
      const diff = item.totalMinutes - minutesNow;
      return {
        label: item.label,
        time: item.time,
        inMinutes: diff,
      };
    }
  }
  const first = data.schedule[0];
  return {
    label: first.label,
    time: first.time,
    inMinutes: (1440 - minutesNow) + first.totalMinutes,
  };
}

function formatPrayerMessage(template, { sholat, jam, kota, isPre = false, preMinutes = 5 }) {
  if (isPre) {
    return (
      `🕌 *PENGINGAT SHOLAT*\n` +
      `${preMinutes} menit lagi masuk waktu *${sholat}* (${jam})\n` +
      `Wilayah *${kota} dan sekitarnya*.\n` +
      `Yuk siapkan diri dan wudhu.`
    );
  }
  const base = String(template || '').trim();
  if (base) {
    return base
      .replace(/\{sholat\}/gi, sholat)
      .replace(/\{jam\}/gi, jam)
      .replace(/\{kota\}/gi, kota);
  }
  return (
    `Selamat menunaikan ibadah Sholat *${sholat}* untuk wilayah *${kota} dan sekitarnya*.\n` +
    `Pukul: *${jam}*`
  );
}

/**
 * Buat kartu gambar jadwal sholat elegan memakai foto masjid malam (public/sholat_bg.jpg)
 */
async function createPrayerCardImage(prayerData, prayerLabel, prayerTime) {
  const W = 1280;
  const H = 720;
  const city = String(prayerData?.city || 'Bengkulu').trim();
  const dateStr = String(prayerData?.date || getLocalParts().dateStr);
  const schedule = Array.isArray(prayerData?.schedule) && prayerData.schedule.length
    ? prayerData.schedule
    : PRAYER_LIST.map((p) => ({ label: p.label, time: '--:--' }));

  const candidates = [
    path.join(__dirname, '..', 'public', 'sholat_bg.jpg'),
    path.join(__dirname, '..', 'sholat_bg.jpg'),
  ];
  const bgPath = candidates.find((p) => fs.existsSync(p));

  const pillW = 192;
  const pillGap = 16;
  const totalStripW = schedule.length * pillW + (schedule.length - 1) * pillGap;
  const stripStartX = Math.round((W - totalStripW) / 2);

  const scheduleBoxes = schedule.map((item, idx) => {
    const x = stripStartX + idx * (pillW + pillGap);
    const active = String(item.label).toLowerCase() === String(prayerLabel).toLowerCase();
    const fill = active ? 'rgba(220, 38, 38, 0.88)' : 'rgba(10, 10, 16, 0.72)';
    const stroke = active ? 'rgba(254, 240, 138, 0.88)' : 'rgba(255, 255, 255, 0.22)';
    const labelColor = active ? '#FFFFFF' : '#E4E4E7';
    const timeColor = active ? '#FEF08A' : '#FFFFFF';
    return `
      <rect x="${x}" y="534" width="${pillW}" height="96" rx="20" fill="${fill}" stroke="${stroke}" stroke-width="${active ? '2.2' : '1.2'}"/>
      <text x="${x + pillW / 2}" y="570" text-anchor="middle" fill="${labelColor}" font-family="Liberation Sans, DejaVu Sans, Arial, sans-serif" font-size="20" font-weight="600">${escapeXml(item.label)}</text>
      <text x="${x + pillW / 2}" y="608" text-anchor="middle" fill="${timeColor}" font-family="Liberation Sans, DejaVu Sans, Arial, sans-serif" font-size="29" font-weight="800">${escapeXml(item.time)}</text>
    `;
  }).join('\n');

  const overlaySvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bgShade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="rgba(5,6,12,0.72)"/>
      <stop offset="45%" stop-color="rgba(5,6,12,0.34)"/>
      <stop offset="100%" stop-color="rgba(5,6,12,0.86)"/>
    </linearGradient>
    <linearGradient id="glassCard" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="rgba(16,16,22,0.70)"/>
      <stop offset="100%" stop-color="rgba(8,8,12,0.82)"/>
    </linearGradient>
    <linearGradient id="goldLine" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="rgba(253,230,138,0)"/>
      <stop offset="50%" stop-color="rgba(253,230,138,0.92)"/>
      <stop offset="100%" stop-color="rgba(253,230,138,0)"/>
    </linearGradient>
  </defs>

  <rect width="${W}" height="${H}" fill="url(#bgShade)"/>

  <!-- Top Pill: Kota & Tanggal -->
  <rect x="380" y="34" width="520" height="50" rx="25" fill="rgba(10,10,16,0.72)" stroke="rgba(253,230,138,0.58)" stroke-width="1.5"/>
  <text x="640" y="66" text-anchor="middle" fill="#FDE68A" font-family="Liberation Sans, DejaVu Sans, Arial, sans-serif" font-size="20" font-weight="700" letter-spacing="1.8">${escapeXml(`KOTA ${city.toUpperCase()} • ${dateStr}`)}</text>

  <!-- Main Glass Card (Landscape Centered) -->
  <rect x="210" y="132" width="860" height="352" rx="34" fill="url(#glassCard)" stroke="rgba(255,255,255,0.24)" stroke-width="1.6"/>
  <line x1="340" y1="194" x2="940" y2="194" stroke="url(#goldLine)" stroke-width="1.6"/>

  <text x="640" y="178" text-anchor="middle" fill="#FDE68A" font-family="Liberation Sans, DejaVu Sans, Arial, sans-serif" font-size="19" font-weight="700" letter-spacing="3.6">WAKTU SHOLAT TELAH TIBA</text>
  <text x="640" y="294" text-anchor="middle" fill="#FFFFFF" font-family="Liberation Sans, DejaVu Sans, Arial, sans-serif" font-size="82" font-weight="800">${escapeXml(prayerLabel)}</text>
  <text x="640" y="358" text-anchor="middle" fill="#FCA5A5" font-family="Liberation Sans, DejaVu Sans, Arial, sans-serif" font-size="48" font-weight="700">${escapeXml(prayerTime)}</text>
  <text x="640" y="418" text-anchor="middle" fill="#F4F4F5" font-family="Liberation Sans, DejaVu Sans, Arial, sans-serif" font-size="23" font-weight="500">${escapeXml(`Selamat menunaikan ibadah Sholat ${prayerLabel}`)}</text>
  <text x="640" y="452" text-anchor="middle" fill="#D4D4D8" font-family="Liberation Sans, DejaVu Sans, Arial, sans-serif" font-size="21" font-weight="400">${escapeXml(`untuk wilayah ${city} dan sekitarnya`)}</text>

  <!-- 5-Prayer Schedule Strip -->
  ${scheduleBoxes}

  <!-- Footer -->
  <text x="640" y="676" text-anchor="middle" fill="#FFFFFF" font-family="Liberation Sans, DejaVu Sans, Arial, sans-serif" font-size="18" font-weight="800" letter-spacing="3.2">MORREN BOT</text>
  <text x="640" y="700" text-anchor="middle" fill="rgba(255,255,255,0.68)" font-family="Liberation Sans, DejaVu Sans, Arial, sans-serif" font-size="14">Jadwal Kemenag RI • Real-Time Otomatis</text>
</svg>`;

  if (bgPath) {
    return sharp(bgPath)
      .resize(W, H, { fit: 'cover', position: 'center' })
      .composite([{ input: Buffer.from(overlaySvg), top: 0, left: 0 }])
      .jpeg({ quality: 90 })
      .toBuffer();
  }

  return sharp({
    create: { width: W, height: H, channels: 4, background: { r: 7, g: 9, b: 18, alpha: 1 } },
  })
    .composite([{ input: Buffer.from(overlaySvg), top: 0, left: 0 }])
    .jpeg({ quality: 90 })
    .toBuffer();
}

function shouldSendNow(dateStr, prayerKey, kind) {
  const k = `${dateStr}|${prayerKey}|${kind}`;
  if (sentKeys.has(k)) return false;
  sentKeys.add(k);
  if (sentKeys.size > 120) {
    const first = sentKeys.values().next().value;
    sentKeys.delete(first);
  }
  return true;
}

module.exports = {
  PRAYER_LIST,
  RANDOM_CITIES,
  pickRandomCity,
  getLocalParts,
  fetchPrayerTimes,
  getNextPrayer,
  formatPrayerMessage,
  createPrayerCardImage,
  shouldSendNow,
};

require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const botManager = require('./src/bot');
const registry = require('./src/registry');
const { SETTING_TIERS } = require('./config');
const { getNextPrayer } = require('./src/prayer');

function resolveTierFromKey(key = '') {
  const clean = String(key || '').trim();
  const cfg = botManager.config;
  if (clean && clean === (cfg.developerKey || 'Morrenbot-developer-key1372')) return 'developer';
  if (clean && clean === (cfg.ownerKey || 'Morrenbot-owner-key')) return 'owner';
  if (clean && clean === (cfg.premiumKey || 'Morrenbot-premium-key')) return 'premium';
  return 'free';
}

function tierRank(tier) {
  if (tier === 'developer') return 3;
  if (tier === 'owner') return 2;
  if (tier === 'premium') return 1;
  return 0;
}

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

const PORT = Number(process.env.PORT) || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';

app.use(cors());
app.use(express.json());

// Auth middleware opsional untuk API jika ADMIN_PASSWORD diset di Railway
function checkAuth(req, res, next) {
  if (!ADMIN_PASSWORD) return next();
  const token = req.headers['x-admin-password'] || req.query.password || req.body?.password;
  if (token === ADMIN_PASSWORD) return next();
  return res.status(401).json({ ok: false, error: 'Password admin salah atau belum diisi.' });
}

app.use(express.static(path.join(__dirname, 'public')));

app.get('/health', (_req, res) => {
  res.json({ ok: true, bot: botManager.config.botName, status: botManager.status });
});

app.get('/api/auth-required', (_req, res) => {
  res.json({ required: Boolean(ADMIN_PASSWORD) });
});

app.get('/api/state', checkAuth, (_req, res) => {
  res.json({ ok: true, state: botManager.getState() });
});

app.get('/api/commands', checkAuth, (req, res) => {
  const q = String(req.query.q || '').trim();
  const list = q ? registry.search(q) : registry.getAll();
  res.json({
    ok: true,
    total: list.length,
    commands: list.map((c) => ({ name: c.name, category: c.category, desc: c.desc, tier: c.tier || 'free' })),
  });
});

app.post('/api/bot/start', checkAuth, async (req, res) => {
  const { mode = 'qr', phoneNumber = '' } = req.body || {};
  botManager.start({ mode, phoneNumber });
  res.json({ ok: true, message: `Bot mulai dalam mode ${mode}` });
});

app.post('/api/bot/stop', checkAuth, async (_req, res) => {
  await botManager.stop();
  res.json({ ok: true, message: 'Bot dihentikan' });
});

app.post('/api/bot/restart', checkAuth, async (_req, res) => {
  await botManager.restart();
  res.json({ ok: true, message: 'Bot sedang direstart' });
});

app.post('/api/bot/logout', checkAuth, async (_req, res) => {
  await botManager.logout();
  res.json({ ok: true, message: 'Sesi WhatsApp dihapus' });
});


app.get('/api/suggestions', checkAuth, (req, res) => {
  const userTier = resolveTierFromKey(req.headers['x-tier-key'] || req.query?.tierKey);
  if (tierRank(userTier) < 3) {
    return res.status(403).json({ ok: false, error: 'Kotak masuk saran khusus Developer.', suggestions: [] });
  }
  const { loadDB } = require('./src/store');
  const db = loadDB();
  const list = Array.isArray(db.suggestions) ? db.suggestions.map((s, i) => ({ ...s, id: i })).reverse() : [];
  res.json({ ok: true, total: list.length, suggestions: list.slice(0, 100) });
});

app.delete('/api/suggestions', checkAuth, (req, res) => {
  const userTier = resolveTierFromKey(req.headers['x-tier-key'] || req.body?.tierKey);
  if (tierRank(userTier) < 3) {
    return res.status(403).json({ ok: false, error: 'Hanya Developer yang bisa menghapus saran.' });
  }
  const { loadDB, saveDB } = require('./src/store');
  const db = loadDB();
  if (!Array.isArray(db.suggestions)) db.suggestions = [];
  if (req.body?.clearAll) {
    db.suggestions = [];
  } else if (typeof req.body?.id === 'number' && req.body.id >= 0 && req.body.id < db.suggestions.length) {
    db.suggestions.splice(req.body.id, 1);
  }
  saveDB();
  res.json({ ok: true, total: db.suggestions.length });
});

app.post('/api/suggestions', (req, res) => {
  const { loadDB, saveDB } = require('./src/store');
  const name = String(req.body?.name || 'Anonim').trim().slice(0, 40) || 'Anonim';
  const text = String(req.body?.text || '').trim().slice(0, 500);
  if (!text) return res.status(400).json({ ok: false, error: 'Tulis saran fitur dulu ya.' });
  const db = loadDB();
  if (!Array.isArray(db.suggestions)) db.suggestions = [];
  const item = {
    name,
    text,
    time: new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }),
  };
  db.suggestions.push(item);
  if (db.suggestions.length > 200) db.suggestions.shift();
  saveDB();
  botManager.log('info', `SARAN FITUR (${name}): ${text}`);
  res.json({ ok: true, item });
});

app.post('/api/weburl', checkAuth, (req, res) => {
  const url = String(req.body?.webUrl || '').trim();
  if (!/^https?:\/\//i.test(url)) {
    return res.status(400).json({ ok: false, error: 'Link website harus diawali http:// atau https://' });
  }
  const updated = botManager.updateConfig({ webUrl: url });
  res.json({ ok: true, webUrl: updated.webUrl });
});

app.post('/api/unlock', (req, res) => {
  const key = String(req.body?.key || '').trim();
  const cfg = botManager.config;
  if (key === (cfg.developerKey || 'Morrenbot-developer-key1372')) {
    return res.json({ ok: true, tier: 'developer', label: 'Developer (All Access + Inbox Saran)', price: 'Developer' });
  }
  if (key === (cfg.ownerKey || 'Morrenbot-owner-key')) {
    return res.json({ ok: true, tier: 'owner', label: 'Owner (All Features Unlocked)', price: cfg.ownerPrice || 'Rp 70.000' });
  }
  if (key === (cfg.premiumKey || 'Morrenbot-premium-key')) {
    return res.json({ ok: true, tier: 'premium', label: 'Premium (Unlocked)', price: cfg.premiumPrice || 'Rp 30.000' });
  }
  return res.status(400).json({ ok: false, error: 'Key tidak valid. Hubungi owner untuk mendapatkan key resmi.' });
});

app.get('/api/groups', checkAuth, (_req, res) => {
  res.json({ ok: true, groups: botManager.getGroupsList() });
});

app.post('/api/groups/refresh', checkAuth, async (_req, res) => {
  const groups = await botManager.refreshGroups();
  res.json({ ok: true, groups });
});

app.post('/api/groups/update', checkAuth, (req, res) => {
  const { jid, name, allowed, prayer, welcome, antilink, mute, tierKey } = req.body || {};
  const userTier = resolveTierFromKey(req.headers['x-tier-key'] || tierKey);
  if (('allowed' in (req.body || {}) || 'prayer' in (req.body || {})) && tierRank(userTier) < 1) {
    return res.status(403).json({
      ok: false,
      error: 'Pengaturan grup khusus Premium / Owner. Masukkan key di tab Paket dulu.',
      requiredTier: 'premium',
    });
  }
  try {
    const partial = {};
    if (name !== undefined) partial.name = name;
    if (allowed !== undefined) partial.allowed = allowed;
    if (prayer !== undefined) partial.prayer = prayer;
    if (welcome !== undefined) partial.welcome = welcome;
    if (antilink !== undefined) partial.antilink = antilink;
    if (mute !== undefined) partial.mute = mute;
    const updated = botManager.updateGroupSetting(String(jid || '').trim(), partial);
    res.json({ ok: true, group: updated, groups: botManager.getGroupsList() });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.get('/api/prayer', checkAuth, async (_req, res) => {
  const data = await botManager.refreshPrayerSchedule();
  res.json({ ok: true, prayer: data, next: getNextPrayer(data) });
});

app.post('/api/prayer/test', checkAuth, async (req, res) => {
  const { jid, tierKey } = req.body || {};
  const userTier = resolveTierFromKey(req.headers['x-tier-key'] || tierKey);
  if (tierRank(userTier) < 1) {
    return res.status(403).json({
      ok: false,
      error: 'Test kirim pengingat sholat khusus Premium / Owner.',
      requiredTier: 'premium',
    });
  }
  const data = await botManager.refreshPrayerSchedule();
  const next = getNextPrayer(data) || { label: 'Dzuhur', time: '12:00' };
  const target = jid || botManager.getGroupsList().find((g) => g.prayer)?.jid;
  if (!target) {
    return res.status(400).json({ ok: false, error: 'Belum ada grup yang diaktifkan untuk pengingat sholat.' });
  }
  const sent = await botManager.sendPrayerReminder(target, {
    sholat: next.label,
    jam: next.time,
    kota: data.city || botManager.config.prayerCity || 'Bengkulu',
    isPre: false,
    prayerData: data,
  });
  res.json({ ok: sent, target, sholat: next.label });
});

app.post('/api/config', checkAuth, (req, res) => {
  const body = req.body || {};
  const userTier = resolveTierFromKey(req.headers['x-tier-key'] || body.tierKey);
  const partial = {};
  const locked = [];

  for (const [key, reqTier] of Object.entries(SETTING_TIERS)) {
    if (!(key in body)) continue;
    const prev = botManager.config[key];
    const next = body[key];
    // Skip unchanged fields so free users can still hit "Simpan Pengaturan"
    if (String(prev) === String(next)) continue;
    if (tierRank(userTier) < tierRank(reqTier)) {
      locked.push(`${key} (${reqTier.toUpperCase()})`);
      continue;
    }
    partial[key] = next;
  }

  const updated = botManager.updateConfig(partial);
  res.json({
    ok: true,
    config: updated,
    tier: userTier,
    locked,
  });
});

// Socket.IO realtime updates ke Web Dashboard
io.on('connection', (socket) => {
  if (ADMIN_PASSWORD) {
    const authPass = socket.handshake.auth?.password;
    if (authPass !== ADMIN_PASSWORD) {
      socket.emit('auth_error', 'Password salah');
      socket.disconnect(true);
      return;
    }
  }
  socket.emit('state', botManager.getState());
});

botManager.on('state', (state) => io.emit('state', state));
botManager.on('log', (entry) => io.emit('log', entry));

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n========================================`);
  console.log(`🚀 ${botManager.config.botName} Web Panel Aktif!`);
  console.log(`🌐 URL Lokal  : http://localhost:${PORT}`);
  console.log(`📦 Total Fitur: ${registry.getAll().length} perintah aktif`);
  console.log(`========================================\n`);

  const credsPath = path.join(__dirname, 'auth_info', 'creds.json');
  if (botManager.config.autoStart !== false && fs.existsSync(credsPath)) {
    console.log('♻️  Sesi WhatsApp ditemukan — bot otomatis menyala 24/7...');
    botManager.start({ mode: 'qr' });
  } else if (process.env.AUTO_START === 'true') {
    botManager.start({ mode: 'qr' });
  }
});

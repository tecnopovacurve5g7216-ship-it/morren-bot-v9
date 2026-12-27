const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const CONFIG_PATH = path.join(DATA_DIR, 'config.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const LOCKED_BOT_NAME = 'MORREN BOT';

const DEFAULT_CONFIG = {
  // Identitas permanen (tidak bisa diubah)
  botName: LOCKED_BOT_NAME,
  autoReact: true, // Selalu aktif, tidak ditampilkan di opsi

  // 1. Identitas & Tampilan (6 - FREE)
  prefix: process.env.PREFIX || '.',
  ownerName: process.env.OWNER_NAME || 'Owner Morren',
  packName: 'MORREN BOT',
  authorName: 'MORREN BOT',
  menuStyle: 'box', // 'box' | 'minimal'
  showFooter: true,

  // 2. Pengingat Waktu Sholat (12 - SEMUA FREE)
  prayerEnabled: true,
  prayerCity: process.env.PRAYER_CITY || 'Bengkulu',
  prayerTimezone: process.env.PRAYER_TZ || 'Asia/Jakarta',
  prayerSubuh: true,
  prayerDzuhur: true,
  prayerAshar: true,
  prayerMaghrib: true,
  prayerIsya: true,
  prayerPreNotify: false,
  prayerPreMinutes: 5,
  prayerTargetMode: 'enabled_groups', // 'enabled_groups' | 'all_groups'
  prayerCustomMessage: '',

  // 3. Perilaku & Keamanan (12)
  autoRead: false, // FREE
  autoStickerText: true, // FREE
  logCommands: true, // FREE
  replyQuote: true, // FREE
  autoTyping: false, // PREM
  autoRecord: false, // PREM
  antiSpam: true, // PREM
  spamCooldownSec: 3, // PREM
  maxCmdTextLen: 500, // PREM
  mode: process.env.BOT_MODE || 'public', // OWNER
  maintenance: false, // OWNER
  maintenanceMsg: 'Bot sedang maintenance sebentar. Coba lagi nanti ya.', // OWNER

  // 4. Kontrol Grup & Moderasi (12)
  welcomeDefault: true, // FREE
  goodbyeDefault: false, // FREE
  afkAutoReply: true, // FREE
  groupAccessMode: 'all', // PREM ('all' | 'allowlist')
  antiLinkDefault: false, // PREM
  antiLinkAction: 'delete', // PREM ('delete' | 'warn' | 'kick')
  maxGroupWarns: 3, // PREM
  antiToxicWarn: false, // PREM
  groupOnly: false, // OWNER
  privateOnly: false, // OWNER
  antiBadwordDefault: false, // OWNER
  groupMuteBypass: true, // OWNER

  // 5. Owner, Sistem & Limit (8)
  dailyCoinReward: 100, // PREM
  xpPerCmd: 5, // PREM
  maxStcDurationSec: 7, // PREM
  allowInteractiveMenu: true, // PREM
  ownerNumber: (process.env.OWNER_NUMBER || '6285768114184').replace(/\D/g, ''), // OWNER
  rejectCall: false, // OWNER
  autoStart: process.env.AUTO_START !== 'false', // 24/7 otomatis aktif di semua paket
  blockedMsg: 'Nomor kamu dibanned dari bot ini.', // OWNER

  // Lisensi
  premiumKey: process.env.PREMIUM_KEY || 'Morrenbot-premium-key',
  ownerKey: process.env.OWNER_KEY || 'Morrenbot-owner-key',
  developerKey: process.env.DEVELOPER_KEY || 'Morrenbot-developer-key1372',
  premiumPrice: 'Rp 30.000',
  ownerPrice: 'Rp 70.000',
  webUrl: process.env.PUBLIC_URL || '',
};

// Tepat 50 opsi yang bisa diatur di Web Dashboard
const SETTING_TIERS = {
  // 1. Identitas & Tampilan (6 - FREE)
  prefix: 'free',
  ownerName: 'free',
  packName: 'free',
  authorName: 'free',
  menuStyle: 'free',
  showFooter: 'free',

  // 2. Pengingat Waktu Sholat (12 - FREE)
  prayerEnabled: 'free',
  prayerCity: 'free',
  prayerTimezone: 'free',
  prayerSubuh: 'free',
  prayerDzuhur: 'free',
  prayerAshar: 'free',
  prayerMaghrib: 'free',
  prayerIsya: 'free',
  prayerPreNotify: 'free',
  prayerPreMinutes: 'free',
  prayerTargetMode: 'free',
  prayerCustomMessage: 'free',

  // 3. Perilaku & Keamanan (12)
  autoRead: 'free',
  autoStickerText: 'free',
  logCommands: 'free',
  replyQuote: 'free',
  autoTyping: 'premium',
  autoRecord: 'premium',
  antiSpam: 'premium',
  spamCooldownSec: 'premium',
  maxCmdTextLen: 'premium',
  mode: 'owner',
  maintenance: 'owner',
  maintenanceMsg: 'owner',

  // 4. Kontrol Grup & Moderasi (12)
  welcomeDefault: 'free',
  goodbyeDefault: 'free',
  afkAutoReply: 'free',
  groupAccessMode: 'premium',
  antiLinkDefault: 'premium',
  antiLinkAction: 'premium',
  maxGroupWarns: 'premium',
  antiToxicWarn: 'premium',
  groupOnly: 'owner',
  privateOnly: 'owner',
  antiBadwordDefault: 'owner',
  groupMuteBypass: 'owner',

  // 5. Owner, Sistem & Limit (8)
  dailyCoinReward: 'premium',
  xpPerCmd: 'premium',
  maxStcDurationSec: 'premium',
  allowInteractiveMenu: 'premium',
  ownerNumber: 'owner',
  rejectCall: 'owner',
  autoStart: 'free',
  blockedMsg: 'owner',
};

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const saved = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
      const merged = { ...DEFAULT_CONFIG, ...saved };
      merged.botName = LOCKED_BOT_NAME;
      merged.autoReact = true;
      return merged;
    }
  } catch (err) {
    console.error('[CONFIG] Gagal membaca config.json:', err.message);
  }
  saveConfig(DEFAULT_CONFIG);
  return { ...DEFAULT_CONFIG };
}

function saveConfig(newConfig) {
  try {
    const merged = { ...DEFAULT_CONFIG, ...newConfig };
    // Paksa permanen
    merged.botName = LOCKED_BOT_NAME;
    merged.autoReact = true;
    if (merged.ownerNumber) {
      merged.ownerNumber = String(merged.ownerNumber).replace(/\D/g, '');
    }
    merged.spamCooldownSec = Math.max(1, Math.min(30, Number(merged.spamCooldownSec) || 3));
    merged.prayerPreMinutes = Math.max(1, Math.min(30, Number(merged.prayerPreMinutes) || 5));
    merged.maxCmdTextLen = Math.max(50, Math.min(2000, Number(merged.maxCmdTextLen) || 500));
    merged.maxGroupWarns = Math.max(1, Math.min(10, Number(merged.maxGroupWarns) || 3));
    merged.dailyCoinReward = Math.max(10, Math.min(5000, Number(merged.dailyCoinReward) || 100));
    merged.xpPerCmd = Math.max(1, Math.min(100, Number(merged.xpPerCmd) || 5));
    merged.maxStcDurationSec = Math.max(1, Math.min(10, Number(merged.maxStcDurationSec) || 7));
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(merged, null, 2), 'utf8');
    return merged;
  } catch (err) {
    console.error('[CONFIG] Gagal menyimpan config.json:', err.message);
    return { ...newConfig, botName: LOCKED_BOT_NAME, autoReact: true };
  }
}

module.exports = { loadConfig, saveConfig, DEFAULT_CONFIG, SETTING_TIERS, CONFIG_PATH, LOCKED_BOT_NAME };

const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  downloadMediaMessage,
  generateWAMessageFromContent,
  proto,
  Browsers,
} = require('@whiskeysockets/baileys');
const pino = require('pino');
const QRCode = require('qrcode');
const fs = require('fs');
const path = require('path');
const EventEmitter = require('events');

const { loadConfig, saveConfig } = require('../config');
const registry = require('./registry');
const { loadDB, getUser, getGroup, addXP, recordCommand, saveDB } = require('./store');
const { getLocalParts, fetchPrayerTimes, getNextPrayer, formatPrayerMessage, createPrayerCardImage, shouldSendNow } = require('./prayer');

const AUTH_DIR = path.join(__dirname, '..', 'auth_info');

class MorrenBotManager extends EventEmitter {
  constructor() {
    super();
    this.sock = null;
    this.status = 'disconnected';
    this.qrDataUrl = null;
    this.pairingCode = null;
    this.pairingPhone = null;
    this.connectedUser = null;
    this.config = loadConfig();
    this.logs = [];
    this.startedAt = null;
    this.shouldReconnect = true;
    this.loginMode = 'qr';
    this.isStopping = false;
    this.pairingRequested = false;
    this.reconnectTimer = null;
    this.spamMap = new Map();
    this.liveGroups = [];
    this.nextPrayer = null;
    this.prayerSchedule = null;
    this.startPrayerScheduler();
  }

  log(level, message) {
    const entry = {
      time: new Date().toLocaleTimeString('id-ID', { hour12: false }),
      level,
      message,
    };
    this.logs.push(entry);
    if (this.logs.length > 250) this.logs.shift();
    console.log(`[${entry.time}] [${level.toUpperCase()}] ${message}`);
    this.emit('log', entry);
  }

  getState() {
    const db = loadDB();
    return {
      status: this.status,
      qrDataUrl: this.qrDataUrl,
      pairingCode: this.pairingCode,
      pairingPhone: this.pairingPhone,
      connectedUser: this.connectedUser,
      loginMode: this.loginMode,
      config: this.config,
      startedAt: this.startedAt,
      uptimeSec: this.startedAt ? Math.floor((Date.now() - this.startedAt) / 1000) : 0,
      totalCommands: registry.getAll().length,
      categoryCounts: registry.countByCategory(),
      totalExecutions: db.stats.totalCommands || 0,
      totalUsers: Object.keys(db.users).length,
      totalGroups: Object.keys(db.groups).length,
      groups: this.getGroupsList(),
      nextPrayer: this.nextPrayer,
      prayerSchedule: this.prayerSchedule,
      logs: this.logs.slice(-80),
    };
  }

  emitState() {
    this.emit('state', this.getState());
  }

  updateConfig(partial) {
    this.config = saveConfig({ ...this.config, ...partial });
    if ('prayerCity' in partial || 'prayerTimezone' in partial) {
      this.refreshPrayerSchedule(true).then(() => this.emitState()).catch(() => {});
    }
    this.log('info', `Konfigurasi diperbarui: prefix="${this.config.prefix}", mode="${this.config.mode}", nama="${this.config.botName}"`);
    this.emitState();
    return this.config;
  }

  getGroupsList() {
    const db = loadDB();
    const map = new Map();
    for (const g of this.liveGroups) {
      const saved = getGroup(g.jid);
      map.set(g.jid, {
        jid: g.jid,
        name: g.name || saved.name || g.jid,
        size: g.size || 0,
        allowed: saved.allowed !== false,
        prayer: Boolean(saved.prayer),
        welcome: saved.welcome !== false,
        antilink: Boolean(saved.antilink),
        mute: Boolean(saved.mute),
      });
    }
    for (const [jid, saved] of Object.entries(db.groups || {})) {
      if (!jid.endsWith('@g.us') || map.has(jid)) continue;
      map.set(jid, {
        jid,
        name: saved.name || jid,
        size: 0,
        allowed: saved.allowed !== false,
        prayer: Boolean(saved.prayer),
        welcome: saved.welcome !== false,
        antilink: Boolean(saved.antilink),
        mute: Boolean(saved.mute),
      });
    }
    return Array.from(map.values());
  }

  async refreshGroups() {
    if (!this.sock || this.status !== 'connected') {
      return this.getGroupsList();
    }
    try {
      const res = await this.sock.groupFetchAllParticipating();
      const list = [];
      for (const [jid, meta] of Object.entries(res || {})) {
        const g = getGroup(jid);
        if (meta?.subject) g.name = meta.subject;
        list.push({
          jid,
          name: meta?.subject || g.name || jid,
          size: Array.isArray(meta?.participants) ? meta.participants.length : 0,
        });
      }
      saveDB();
      this.liveGroups = list;
      this.log('info', `Berhasil memuat ${list.length} grup WhatsApp.`);
      this.emitState();
      return this.getGroupsList();
    } catch (err) {
      this.log('warn', `Gagal memuat daftar grup: ${err.message}`);
      return this.getGroupsList();
    }
  }

  updateGroupSetting(jid, partial = {}) {
    if (!jid || !jid.endsWith('@g.us')) {
      throw new Error('ID grup harus berakhiran @g.us');
    }
    const g = getGroup(jid);
    const allowedFields = ['name', 'allowed', 'prayer', 'welcome', 'antilink', 'mute'];
    for (const k of allowedFields) {
      if (k in partial) g[k] = k === 'name' ? String(partial[k] || '') : Boolean(partial[k]);
    }
    saveDB();
    this.emitState();
    return this.getGroupsList().find((item) => item.jid === jid) || g;
  }

  async refreshPrayerSchedule(force = false) {
    const city = this.config.prayerCity || 'Bengkulu';
    const tz = this.config.prayerTimezone || 'Asia/Jakarta';
    const today = getLocalParts(tz).dateStr;
    const isRandom = city.toLowerCase() === 'random' || city.toLowerCase() === 'acak';
    const sameCity = isRandom
      ? Boolean(this.prayerSchedule?.isRandomMode && this.prayerSchedule?.date === today)
      : (this.prayerSchedule?.city === city && !this.prayerSchedule?.isRandomMode && this.prayerSchedule?.date === today);
    if (force || !this.prayerSchedule || !sameCity || this.prayerSchedule.timeZone !== tz) {
      this.prayerSchedule = await fetchPrayerTimes(city, tz);
    }
    this.nextPrayer = getNextPrayer(this.prayerSchedule);
    return this.prayerSchedule;
  }

  async sendPrayerReminder(targetJid, { sholat, jam, kota, isPre = false, preMinutes = 5, prayerData = null }) {
    if (!this.sock || this.status !== 'connected') return false;
    const dataToUse = prayerData || this.prayerSchedule || { city: kota, date: getLocalParts(this.config.prayerTimezone || 'Asia/Jakarta').dateStr, schedule: [] };
    const finalCity = dataToUse.city || kota || this.config.prayerCity || 'Bengkulu';
    const caption = formatPrayerMessage(this.config.prayerCustomMessage, { sholat, jam, kota: finalCity, isPre, preMinutes });
    try {
      const cardBuf = await createPrayerCardImage(dataToUse, sholat, jam);
      await this.sock.sendMessage(targetJid, { image: cardBuf, caption });
      return true;
    } catch (imgErr) {
      try {
        await this.sock.sendMessage(targetJid, { text: caption });
        return true;
      } catch (err) {
        this.log('warn', `Gagal kirim pengingat sholat ke ${targetJid}: ${err.message}`);
        return false;
      }
    }
  }

  startPrayerScheduler() {
    if (this.prayerTimer) clearInterval(this.prayerTimer);
    this.refreshPrayerSchedule().catch(() => {});
    this.prayerTimer = setInterval(async () => {
      try {
        const data = await this.refreshPrayerSchedule();
        if (!this.config.prayerEnabled) return;
        if (!this.sock || this.status !== 'connected') return;
        if (!data || !Array.isArray(data.schedule) || data.schedule.length === 0) return;

        const { dateStr, minutesNow } = getLocalParts(data.timeZone || 'Asia/Jakarta');
        const allGroups = this.getGroupsList();
        const targets = this.config.prayerTargetMode === 'all_groups'
          ? allGroups
          : allGroups.filter((g) => g.prayer);
        if (targets.length === 0) return;

        const toggleMap = {
          Fajr: this.config.prayerSubuh !== false,
          Dhuhr: this.config.prayerDzuhur !== false,
          Asr: this.config.prayerAshar !== false,
          Maghrib: this.config.prayerMaghrib !== false,
          Isha: this.config.prayerIsya !== false,
        };
        const preMin = Math.max(1, Math.min(30, Number(this.config.prayerPreMinutes) || 5));

        for (const p of data.schedule) {
          if (p.totalMinutes < 0 || !toggleMap[p.key]) continue;
          // Exact prayer time
          if (minutesNow === p.totalMinutes && shouldSendNow(dateStr, p.key, 'exact')) {
            this.log('info', `Mengirim pengingat waktu ${p.label} (${p.time}) ke ${targets.length} grup...`);
            for (const g of targets) {
              await this.sendPrayerReminder(g.jid, { sholat: p.label, jam: p.time, kota: data.city, isPre: false, prayerData: data });
            }
          }
          // Pre-notify before prayer time (FREE option)
          if (this.config.prayerPreNotify && minutesNow === p.totalMinutes - preMin && shouldSendNow(dateStr, p.key, 'pre')) {
            this.log('info', `Mengirim pengingat ${preMin} menit sebelum ${p.label} ke ${targets.length} grup...`);
            for (const g of targets) {
              await this.sendPrayerReminder(g.jid, { sholat: p.label, jam: p.time, kota: data.city, isPre: true, preMinutes: preMin, prayerData: data });
            }
          }
        }
      } catch (err) {
        this.log('warn', `Prayer scheduler error: ${err.message}`);
      }
    }, 15000);
  }

  clearAuthSession() {
    if (fs.existsSync(AUTH_DIR)) {
      fs.rmSync(AUTH_DIR, { recursive: true, force: true });
    }
    fs.mkdirSync(AUTH_DIR, { recursive: true });
    this.qrDataUrl = null;
    this.pairingCode = null;
    this.pairingPhone = null;
    this.connectedUser = null;
    this.log('warn', 'Sesi WhatsApp (auth_info) telah dihapus.');
    this.emitState();
  }

  /**
   * Kirim pesan menu interaktif (tombol list bottom-sheet seperti di video contoh)
   */
  async sendInteractiveList(from, { title, body, footer, buttonText, sections }, quoted) {
    const payload = {
      title: buttonText || 'Pilih Menu',
      sections,
    };

    const msg = generateWAMessageFromContent(
      from,
      {
        viewOnceMessage: {
          message: {
            messageContextInfo: {
              deviceListMetadata: {},
              deviceListMetadataVersion: 2,
            },
            interactiveMessage: proto.Message.InteractiveMessage.create({
              header: proto.Message.InteractiveMessage.Header.create({
                title: title || this.config.botName,
                subtitle: '',
                hasMediaAttachment: false,
              }),
              body: proto.Message.InteractiveMessage.Body.create({
                text: body || '',
              }),
              footer: proto.Message.InteractiveMessage.Footer.create({
                text: footer || this.config.botName,
              }),
              nativeFlowMessage: proto.Message.InteractiveMessage.NativeFlowMessage.create({
                buttons: [
                  {
                    name: 'single_select',
                    buttonParamsJson: JSON.stringify(payload),
                  },
                ],
              }),
            }),
          },
        },
      },
      { quoted }
    );

    await this.sock.relayMessage(from, msg.message, { messageId: msg.key.id });
    return msg;
  }

  async start({ mode = 'qr', phoneNumber = '', isReconnect = false } = {}) {
    if (!isReconnect && (this.status === 'connected' || this.status === 'connecting')) {
      this.log('warn', 'Bot sudah berjalan atau sedang menghubungkan.');
      return;
    }

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    this.loginMode = mode === 'pairing' ? 'pairing' : 'qr';
    let cleanPhone = phoneNumber ? phoneNumber.replace(/\D/g, '') : '';
    if (cleanPhone.startsWith('0')) cleanPhone = '62' + cleanPhone.slice(1);
    this.pairingPhone = cleanPhone || null;
    if (!isReconnect) {
      this.pairingCode = null;
      this.pairingRequested = false;
    }
    this.qrDataUrl = null;
    this.shouldReconnect = true;
    this.isStopping = false;

    if (!fs.existsSync(AUTH_DIR)) {
      fs.mkdirSync(AUTH_DIR, { recursive: true });
    }

    if (this.loginMode === 'pairing' && (!this.pairingPhone || this.pairingPhone.length < 9)) {
      this.log('error', 'Nomor telepon tidak valid untuk Pairing Code! Contoh: 6281234567890');
      this.status = 'disconnected';
      this.emitState();
      return;
    }

    this.status = 'connecting';
    this.emitState();
    this.log('info', `Memulai ${this.config.botName} (mode login: ${this.loginMode.toUpperCase()})...`);

    try {
      const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
      let version;
      try {
        ({ version } = await fetchLatestBaileysVersion());
      } catch (_) {
        version = [2, 3000, 1015901307];
      }
      this.log('info', `Menggunakan protokol WhatsApp v${version.join('.')}`);

      const sock = makeWASocket({
        version,
        logger: pino({ level: 'silent' }),
        printQRInTerminal: false,
        auth: state,
        browser: Browsers.ubuntu('Chrome'),
        syncFullHistory: false,
        markOnlineOnConnect: true,
        connectTimeoutMs: 60000,
        defaultQueryTimeoutMs: 60000,
        keepAliveIntervalMs: 30000,
      });

      this.sock = sock;

      const requestPairing = async () => {
        if (this.pairingRequested || !this.sock || this.sock !== sock) return;
        if (sock.authState.creds.registered) return;
        this.pairingRequested = true;
        try {
          const rawCode = await sock.requestPairingCode(this.pairingPhone);
          const formatted = rawCode?.match(/.{1,4}/g)?.join('-') || rawCode;
          this.pairingCode = formatted;
          this.status = 'pairing';
          this.log('success', `Kode Pairing untuk ${this.pairingPhone}: ${formatted}`);
          this.emitState();
        } catch (err) {
          this.pairingRequested = false;
          this.log('error', `Gagal meminta kode pairing: ${err.message}`);
          this.emitState();
        }
      };

      sock.ev.on('creds.update', saveCreds);

      sock.ev.on('call', async (calls) => {
        if (!this.config.rejectCall) return;
        for (const call of calls || []) {
          if (call.status === 'offer') {
            try { await sock.rejectCall(call.id, call.from); } catch (_) {}
          }
        }
      });

      sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          if (this.loginMode === 'pairing' && !sock.authState.creds.registered) {
            await requestPairing();
          } else if (this.loginMode === 'qr') {
            try {
              this.qrDataUrl = await QRCode.toDataURL(qr, { width: 320, margin: 2 });
              this.status = 'qr';
              this.pairingCode = null;
              this.log('info', 'QR Code siap! Silakan scan dari WhatsApp > Perangkat tertaut.');
              this.emitState();
            } catch (e) {
              this.log('error', `Gagal render QR Code: ${e.message}`);
            }
          }
        }

        if (connection === 'open') {
          this.status = 'connected';
          this.qrDataUrl = null;
          this.pairingCode = null;
          this.startedAt = Date.now();
          this.connectedUser = {
            id: sock.user?.id || '',
            name: sock.user?.name || this.config.botName,
            number: (sock.user?.id || '').split(':')[0].split('@')[0],
          };
          this.log('success', `${this.config.botName} terhubung sebagai ${this.connectedUser.number} (${this.connectedUser.name})!`);
          this.emitState();
          setTimeout(() => this.refreshGroups().catch(() => {}), 2000);
        }

        if (connection === 'close') {
          const statusCode = lastDisconnect?.error?.output?.statusCode;
          const loggedOut = statusCode === DisconnectReason.loggedOut;
          this.log('warn', `Koneksi terputus (kode: ${statusCode || 'unknown'}, loggedOut: ${loggedOut})`);

          this.sock = null;
          this.connectedUser = null;
          this.qrDataUrl = null;

          if (this.isStopping || !this.shouldReconnect) {
            this.status = 'disconnected';
            this.emitState();
            return;
          }

          if (loggedOut) {
            this.clearAuthSession();
            this.status = 'disconnected';
            this.log('error', 'Perangkat keluar (Logged Out). Hapus sesi selesai — silakan scan QR / Pairing lagi.');
            this.emitState();
            return;
          }

          const delay = statusCode === DisconnectReason.restartRequired ? 1000 : 3000;
          if (statusCode === DisconnectReason.restartRequired) {
            this.log('info', 'WhatsApp meminta restart koneksi setelah tautan — menyambungkan ulang...');
          }
          this.status = 'connecting';
          this.emitState();
          this.reconnectTimer = setTimeout(() => {
            if (this.shouldReconnect && !this.isStopping) {
              this.start({ mode: this.loginMode, phoneNumber: this.pairingPhone || '', isReconnect: true });
            }
          }, delay);
        }
      });

      sock.ev.on('group-participants.update', async (ev) => {
        try {
          const g = getGroup(ev.id);
          if (ev.action === 'add' && (g.welcome && this.config.welcomeDefault !== false)) {
            for (const p of ev.participants) {
              const num = p.split('@')[0];
              await sock.sendMessage(ev.id, {
                text: `╭─── •「 SELAMAT DATANG 」• ───╮\n│  Hai @${num}!\n│  Selamat bergabung di grup!\n│  Ketik ${this.config.prefix}menu untuk lihat fitur.\n╰───────────────────────╯`,
                mentions: [p],
              });
            }
          } else if (ev.action === 'remove' && this.config.goodbyeDefault) {
            for (const p of ev.participants) {
              const num = p.split('@')[0];
              await sock.sendMessage(ev.id, {
                text: `Sampai jumpa @${num}!`,
                mentions: [p],
              });
            }
          }
        } catch (err) {
          this.log('error', `Error welcome grup: ${err.message}`);
        }
      });

      sock.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify') return;
        for (const msg of messages) {
          if (!msg.message) continue;
          if (msg.key.remoteJid === 'status@broadcast') continue;
          await this.handleMessage(sock, msg).catch((err) => {
            this.log('error', `Error handleMessage: ${err.message}`);
          });
        }
      });
    } catch (err) {
      this.status = 'disconnected';
      this.log('error', `Gagal menjalankan bot: ${err.message}`);
      this.emitState();
    }
  }

  async stop() {
    this.isStopping = true;
    this.shouldReconnect = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.sock) {
      try { this.sock.end(new Error('Stopped from Web Dashboard')); } catch (_) {}
      this.sock = null;
    }
    this.status = 'disconnected';
    this.qrDataUrl = null;
    this.pairingCode = null;
    this.connectedUser = null;
    this.log('warn', 'Bot dihentikan dari Web Dashboard.');
    this.emitState();
  }

  async restart() {
    this.log('info', 'Merestart bot...');
    await this.stop();
    setTimeout(() => {
      this.start({ mode: this.loginMode, phoneNumber: this.pairingPhone || '' });
    }, 1500);
  }

  async logout() {
    this.isStopping = true;
    this.shouldReconnect = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.sock) {
      try { await this.sock.logout(); } catch (_) {}
      this.sock = null;
    }
    this.clearAuthSession();
    this.status = 'disconnected';
    this.log('warn', 'Berhasil logout dari WhatsApp.');
    this.emitState();
  }

  /**
   * Ambil teks pesan biasa ATAU id pilihan dari tombol List interaktif (single_select)
   */
  extractText(message) {
    if (!message) return '';
    const inner = message.ephemeralMessage?.message || message.viewOnceMessage?.message || message;

    // Respons dari Interactive NativeFlow single_select ("Pilih Tema" / "Pilih Kategori")
    if (inner.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson) {
      try {
        const parsed = JSON.parse(inner.interactiveResponseMessage.nativeFlowResponseMessage.paramsJson);
        if (parsed.id) return parsed.id;
      } catch (_) {}
    }

    // Respons dari listMessage klasik
    if (inner.listResponseMessage?.singleSelectReply?.selectedRowId) {
      return inner.listResponseMessage.singleSelectReply.selectedRowId;
    }

    // Respons dari buttonsMessage
    if (inner.buttonsResponseMessage?.selectedButtonId) {
      return inner.buttonsResponseMessage.selectedButtonId;
    }

    return (
      inner.conversation ||
      inner.extendedTextMessage?.text ||
      inner.imageMessage?.caption ||
      inner.videoMessage?.caption ||
      inner.documentMessage?.caption ||
      ''
    );
  }

  async handleMessage(sock, msg) {
    const startProcess = performance.now();
    const from = msg.key.remoteJid;
    const isGroup = from.endsWith('@g.us');
    const sender = isGroup ? msg.key.participant : msg.key.fromMe ? sock.user?.id : from;
    const senderNum = (sender || '').split(':')[0].split('@')[0];
    const ownerNum = (this.config.ownerNumber || '').replace(/\D/g, '');
    const botNum = (sock.user?.id || '').split(':')[0].split('@')[0];
    const isOwner = msg.key.fromMe || senderNum === ownerNum || senderNum === botNum;
    const body = this.extractText(msg.message).trim();
    const prefix = this.config.prefix || '.';

    if (this.config.autoRead && !msg.key.fromMe) {
      sock.readMessages([msg.key]).catch(() => {});
    }

    const user = getUser(sender);
    if (msg.pushName && msg.pushName !== user.name) {
      user.name = msg.pushName;
      saveDB();
    }

    // Anti-link check di grup
    if (isGroup && !msg.key.fromMe && body) {
      const gData = getGroup(from);
      if (gData.antilink && /chat\.whatsapp\.com\/[A-Za-z0-9]+/i.test(body)) {
        try {
          const meta = await sock.groupMetadata(from);
          const participant = meta.participants.find((p) => p.id === sender);
          const isSenderAdmin = participant?.admin === 'admin' || participant?.admin === 'superadmin';
          if (!isSenderAdmin && !isOwner) {
            await sock.sendMessage(from, { delete: msg.key });
            await sock.sendMessage(from, {
              text: `🚫 @${senderNum}, dilarang mengirim link grup WhatsApp di sini!`,
              mentions: [sender],
            });
            return;
          }
        } catch (_) {}
      }
    }

    // Cek jika pengirim sedang AFK lalu kembali aktif
    if (user.afk && !msg.key.fromMe) {
      const cmdCheck = body.startsWith(prefix) ? body.slice(prefix.length).trim().split(/\s+/)[0].toLowerCase() : '';
      if (cmdCheck !== 'afk') {
        const diffSec = Math.max(1, Math.floor((Date.now() - user.afk.since) / 1000));
        const m = Math.floor(diffSec / 60);
        const s = diffSec % 60;
        const dur = m > 0 ? `${m} menit ${s} detik` : `${s} detik`;
        const oldReason = user.afk.reason;
        delete user.afk;
        saveDB();
        sock.sendMessage(from, { text: `Selamat datang kembali, *${msg.pushName || senderNum}*. Kamu AFK selama *${dur}* (${oldReason}).` }, { quoted: msg }).catch(() => {});
      }
    }

    // Cek jika pesan me-mention atau reply user yang sedang AFK
    if (isGroup && !msg.key.fromMe && this.config.afkAutoReply !== false) {
      const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
      const quotedSender = msg.message?.extendedTextMessage?.contextInfo?.participant;
      const targets = [...new Set([...mentioned, ...(quotedSender ? [quotedSender] : [])])];
      for (const tid of targets) {
        if (tid === sender) continue;
        const tu = getUser(tid);
        if (tu.afk) {
          const diffSec = Math.max(1, Math.floor((Date.now() - tu.afk.since) / 1000));
          const m = Math.floor(diffSec / 60);
          const s = diffSec % 60;
          const dur = m > 0 ? `${m} menit ${s} detik` : `${s} detik`;
          sock.sendMessage(from, { text: `@${tid.split('@')[0]} sedang AFK (${dur} lalu).\nAlasan: ${tu.afk.reason}`, mentions: [tid] }, { quoted: msg }).catch(() => {});
          break;
        }
      }
    }

    if (!body.startsWith(prefix)) return;

    const withoutPrefix = body.slice(prefix.length).trim();
    if (!withoutPrefix) return;

    const firstSpace = withoutPrefix.indexOf(' ');
    const cmdName = (firstSpace === -1 ? withoutPrefix : withoutPrefix.slice(0, firstSpace)).toLowerCase();
    const text = firstSpace === -1 ? '' : withoutPrefix.slice(firstSpace + 1).trim();
    const args = text ? text.split(/\s+/) : [];

    if (this.config.mode === 'self' && !isOwner) return;
    if (this.config.maintenance && !isOwner) {
      await sock.sendMessage(from, { text: this.config.maintenanceMsg || 'Bot sedang maintenance sebentar. Coba lagi nanti ya.' }, { quoted: msg });
      return;
    }
    if (user.banned && !isOwner) {
      await sock.sendMessage(from, { text: this.config.blockedMsg || 'Nomor kamu dibanned dari bot ini.' }, { quoted: msg });
      return;
    }

    if (isGroup) {
      const gData = getGroup(from);
      if (this.config.groupAccessMode === 'allowlist' && gData.allowed === false && !isOwner) return;
      if (!isOwner && gData.mute && cmdName !== 'unmute' && cmdName !== 'menu' && cmdName !== 'ping') return;
    }
    if (this.config.groupOnly && !isGroup && !isOwner) return;
    if (this.config.privateOnly && isGroup && !isOwner) return;
    if (this.config.antiSpam && !isOwner) {
      const cdMs = (Number(this.config.spamCooldownSec) || 3) * 1000;
      const last = this.spamMap.get(sender) || 0;
      if (Date.now() - last < cdMs) return;
      this.spamMap.set(sender, Date.now());
    }
    if (this.config.autoTyping) {
      sock.sendPresenceUpdate('composing', from).catch(() => {});
    }
    if (this.config.autoRecord) {
      sock.sendPresenceUpdate('recording', from).catch(() => {});
    }
    if (this.config.maxCmdTextLen && text.length > Number(this.config.maxCmdTextLen) && !isOwner) {
      await sock.sendMessage(from, { text: `Teks terlalu panjang (maks ${this.config.maxCmdTextLen} karakter).` }, { quoted: msg });
      return;
    }

    const cmd = registry.get(cmdName);
    if (!cmd) return;

    const userTier = isOwner || user.tier === 'owner'
      ? 'owner'
      : (user.premium || user.tier === 'premium')
        ? 'premium'
        : 'free';

    const requiredTier = cmd.tier || (cmd.ownerOnly ? 'owner' : 'free');
    if (requiredTier === 'owner' && userTier !== 'owner') {
      await sock.sendMessage(
        from,
        { text: `Fitur ini khusus *Owner* (${this.config.ownerPrice || 'Rp 70.000'} — buka semua fitur).\nBeli key di WA: https://wa.me/6285768114184\nAtau ketik *${prefix}claimkey <kode>* jika sudah punya key.` },
        { quoted: msg }
      );
      return;
    }
    if (requiredTier === 'premium' && userTier === 'free') {
      await sock.sendMessage(
        from,
        { text: `Fitur ini khusus *Premium* (${this.config.premiumPrice || 'Rp 30.000'}).\nBeli key di WA: https://wa.me/6285768114184\nAtau ketik *${prefix}claimkey <kode>* jika sudah punya key.` },
        { quoted: msg }
      );
      return;
    }

    if (cmd.groupOnly && !isGroup) {
      await sock.sendMessage(from, { text: '👥 Fitur ini hanya bisa dipakai di dalam *grup*!' }, { quoted: msg });
      return;
    }

    let groupMeta = null;
    let isAdmin = false;
    let isBotAdmin = false;

    if (isGroup && (cmd.adminOnly || cmd.botAdminOnly || cmd.category === 'GRUP')) {
      try {
        groupMeta = await sock.groupMetadata(from);
        const senderP = groupMeta.participants.find((p) => p.id === sender);
        const botP = groupMeta.participants.find((p) => p.id.split(':')[0].split('@')[0] === botNum);
        isAdmin = senderP?.admin === 'admin' || senderP?.admin === 'superadmin' || isOwner;
        isBotAdmin = botP?.admin === 'admin' || botP?.admin === 'superadmin';
      } catch (_) {}
    }

    if (cmd.adminOnly && !isAdmin) {
      await sock.sendMessage(from, { text: '🛡️ Fitur ini khusus *Admin Grup*!' }, { quoted: msg });
      return;
    }

    if (cmd.botAdminOnly && !isBotAdmin) {
      await sock.sendMessage(from, { text: '⚠️ Jadikan *Morren Bot* sebagai Admin Grup dulu ya!' }, { quoted: msg });
      return;
    }

    const ctx = {
      sock,
      msg,
      from,
      sender,
      senderNum,
      senderName: msg.pushName || senderNum,
      isGroup,
      isOwner: userTier === 'owner',
      userTier,
      isAdmin,
      isBotAdmin,
      groupMeta,
      prefix,
      cmdName,
      args,
      text,
      config: this.config,
      manager: this,
      registry,
      receivedAt: msg.messageTimestamp ? Number(msg.messageTimestamp) * 1000 : Date.now(),
      processStart: startProcess,
      reply: (replyText, extra = {}) =>
        sock.sendMessage(from, { text: String(replyText), ...extra }, { quoted: msg }),
      replySticker: (webpBuffer) =>
        sock.sendMessage(from, { sticker: webpBuffer }, { quoted: msg }),
      replyImage: (imageBuffer, caption = '') =>
        sock.sendMessage(from, { image: imageBuffer, caption }, { quoted: msg }),
      replyAudio: (audioBuffer, ptt = false) =>
        sock.sendMessage(from, { audio: audioBuffer, mimetype: 'audio/mpeg', ptt }, { quoted: msg }),
      sendList: (opts) => this.sendInteractiveList(from, opts, msg),
      downloadMedia: async (targetMsg = msg) => {
        const quoted = targetMsg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
        const msgObj = quoted ? { key: targetMsg.key, message: quoted } : targetMsg;
        return downloadMediaMessage(msgObj, 'buffer', {}, { logger: pino({ level: 'silent' }) });
      },
      getMentioned: () =>
        msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [],
      getQuotedSender: () =>
        msg.message?.extendedTextMessage?.contextInfo?.participant || null,
      getQuotedText: () => {
        const q = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
        return this.extractText(q);
      },
    };

    if (this.config.logCommands !== false) this.log('cmd', `${senderNum} → ${prefix}${cmd.name}${text ? ' ' + text.slice(0, 40) : ''}`);
    recordCommand(cmd.category, sender);
    addXP(sender, Number(this.config.xpPerCmd) || 5);

    // Reaksi otomatis: ⏳ saat memproses, ✅ saat selesai, ❌ jika error
    if (true) {
      try {
        await sock.sendMessage(from, { react: { text: '⏳', key: msg.key } });
      } catch (_) {}
    }

    try {
      await cmd.run(ctx);
      if (true) {
        try {
          await sock.sendMessage(from, { react: { text: '✅', key: msg.key } });
        } catch (_) {}
      }
      this.emitState();
    } catch (err) {
      if (true) {
        try {
          await sock.sendMessage(from, { react: { text: '❌', key: msg.key } });
        } catch (_) {}
      }
      this.log('error', `Gagal menjalankan ${prefix}${cmd.name}: ${err.message}`);
      await ctx.reply(`❌ Terjadi error saat menjalankan ${prefix}${cmd.name}:\n${err.message}`);
    }
  }
}

module.exports = new MorrenBotManager();

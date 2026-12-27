const fs = require('fs');
const path = require('path');
const { fetchPrayerTimes, getNextPrayer } = require('../prayer');
const os = require('os');
const { formatOverviewMenu, formatCategoryMenu, formatAllMenuChunks, buildMenuListSections, buildCategoryFeatureListSections, makeHeader, makeSection } = require('../menu');
const { loadDB, getUser, saveDB } = require('../store');

function fmtUptime(sec) {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return `${d}h ${h}j ${m}m ${s}d`;
}

module.exports = function registerMain(registry) {
  const CAT = 'MAIN MENU';

  registry.register({
    name: 'menu',
    aliases: ['help', 'cmd', 'list'],
    category: CAT,
    desc: 'Liat menu ini',
    run: async (ctx) => {
      const q = ctx.text.toLowerCase().trim();
      if (!q) {
        const uMenu = getUser(ctx.sender);
        const textMenu = formatOverviewMenu(ctx.registry, ctx.config, ctx.senderName, { ...uMenu, tier: ctx.userTier || uMenu.tier || 'free' });
        const candidates = [
          path.join(__dirname, '..', '..', 'public', 'menu.jpg'),
          path.join(__dirname, '..', '..', 'menu.jpg'),
        ];
        const menuImgPath = candidates.find((p) => fs.existsSync(p));
        if (menuImgPath) {
          const imgBuf = fs.readFileSync(menuImgPath);
          await ctx.replyImage(imgBuf, textMenu);
        } else {
          await ctx.reply(textMenu);
        }
        if (ctx.config.allowInteractiveMenu !== false) {
          try {
            await ctx.sendList({
              title: 'MORREN BOT',
              body: 'Pilih kategori menu dari tombol di bawah:',
              footer: `${ctx.registry.getAll().length} fitur aktif`,
              buttonText: '☰ Pilih Menu',
              sections: buildMenuListSections(ctx.registry, ctx.config),
            });
          } catch (err) {
            ctx.manager.log('warn', `Interactive menu tidak tampil di klien ini: ${err.message}`);
          }
        }
        // Balasan otomatis singkat nawarin beli Morren Bot (cuma link website, tanpa nomor WA)
        const webUrl = String(ctx.config.webUrl || '').trim();
        const webLine = webUrl ? `\nBeli & lihat paket di web: ${webUrl}` : '';
        await ctx.reply(
          `Mau punya *MORREN BOT* (700+ fitur, stiker .brat, jadwal sholat otomatis)?\n` +
          `• Premium: ${ctx.config.premiumPrice || 'Rp 30.000'}\n` +
          `• Owner (All Access): ${ctx.config.ownerPrice || 'Rp 70.000'}${webLine}`
        );
        return;
      }
      if (q === 'all' || q === 'semua') {
        const chunks = formatAllMenuChunks(ctx.registry, ctx.config);
        for (const chunk of chunks) {
          await ctx.reply(chunk);
        }
        if (ctx.config.allowInteractiveMenu !== false) {
          try {
            const sec = buildCategoryFeatureListSections(ctx.registry, ctx.config, 'all');
            if (sec && sec.length) {
              await ctx.sendList({
                title: 'MORREN BOT — ALL FITUR',
                body: 'Pilih fitur langsung dari tombol di bawah:',
                footer: `${ctx.registry.getAll().length} fitur aktif`,
                buttonText: '☰ Pilih Fitur',
                sections: sec,
              });
            }
          } catch (err) {
            ctx.manager.log('warn', `Interactive all-menu fallback: ${err.message}`);
          }
        }
        return;
      }
      const catChunks = formatCategoryMenu(ctx.registry, ctx.config, q);
      if (catChunks) {
        for (const chunk of catChunks) {
          await ctx.reply(chunk);
        }
        if (ctx.config.allowInteractiveMenu !== false) {
          try {
            const sec = buildCategoryFeatureListSections(ctx.registry, ctx.config, q);
            if (sec && sec.length) {
              await ctx.sendList({
                title: `MENU ${q.toUpperCase()}`,
                body: 'Klik tombol di bawah untuk langsung pakai fiturnya:',
                footer: ctx.config.botName,
                buttonText: '☰ Pilih Fitur',
                sections: sec,
              });
            }
          } catch (err) {
            ctx.manager.log('warn', `Interactive category menu fallback: ${err.message}`);
          }
        }
        return;
      }
      return ctx.reply(`Kategori "${q}" tidak ditemukan. Coba: ${ctx.prefix}menu main / minecraft / sticker / game / tools / grup / owner / all`);
    },
  });

  registry.register({
    name: 'ping',
    aliases: ['p'],
    category: CAT,
    desc: 'Cek bot aktif',
    run: async (ctx) => {
      const processMs = Math.max(1, Math.round(performance.now() - (ctx.processStart || performance.now())));
      const netMs = Math.max(0, Math.round(Date.now() - (ctx.receivedAt || Date.now())));
      const t0 = Date.now();
      const sent = await ctx.reply('Menghitung RTT...');
      const rttMs = Date.now() - t0;
      await ctx.sock.sendMessage(ctx.from, {
        text: `Antrean + Proses pesan: [0 (jaringan ${netMs} ms, proses ${processMs} ms)]\nRTT kirim: ${rttMs} ms`,
        edit: sent.key,
      });
    },
  });

  registry.register({
    name: 'owner',
    aliases: ['creator', 'dev'],
    category: CAT,
    desc: 'Info owner',
    run: async (ctx) => {
      const num = ctx.config.ownerNumber;
      const name = ctx.config.ownerName;
      await ctx.reply(
        `╭─── •「 OWNER INFO 」• ───╮\n` +
        `│ • Nama  : ${name}\n` +
        `│ • Nomor : wa.me/${num}\n` +
        `│ • Bot   : ${ctx.config.botName}\n` +
        `╰─────────────────╯`
      );
    },
  });

  registry.register({
    name: 'runtime',
    aliases: ['uptime'],
    category: CAT,
    desc: 'Cek lama bot menyala',
    run: async (ctx) => ctx.reply(`⏱️ Bot aktif selama: *${fmtUptime(process.uptime())}*`),
  });

  registry.register({
    name: 'info',
    category: CAT,
    desc: 'Info lengkap bot',
    run: async (ctx) => {
      const db = loadDB();
      const total = ctx.registry.getAll().length;
      const mem = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
      return ctx.reply(
        `🤖 *${ctx.config.botName}*\n` +
        `• Prefix: *${ctx.prefix}*\n` +
        `• Mode: *${ctx.config.mode}*\n` +
        `• Total Fitur: *${total} perintah*\n` +
        `• Perintah Dijalankan: *${db.stats.totalCommands}*\n` +
        `• Total User: *${Object.keys(db.users).length}*\n` +
        `• Total Grup: *${Object.keys(db.groups).length}*\n` +
        `• RAM: *${mem} MB*\n` +
        `• Node.js: *${process.version}*`
      );
    },
  });

  registry.register({
    name: 'status',
    category: CAT,
    desc: 'Status koneksi & server',
    run: async (ctx) => {
      const freeMem = (os.freemem() / 1024 / 1024).toFixed(0);
      const totalMem = (os.totalmem() / 1024 / 1024).toFixed(0);
      return ctx.reply(
        `📡 *Status Server*\n` +
        `• Koneksi: *Online*\n` +
        `• Platform: *${os.platform()} (${os.arch()})*\n` +
        `• CPU: *${os.cpus().length} core*\n` +
        `• Memori bebas: *${freeMem} / ${totalMem} MB*\n` +
        `• Maintenance: *${ctx.config.maintenance ? 'Ya' : 'Tidak'}*`
      );
    },
  });

  registry.register({
    name: 'stats',
    category: CAT,
    desc: 'Statistik penggunaan fitur',
    run: async (ctx) => {
      const db = loadDB();
      const lines = [`📊 *Statistik ${ctx.config.botName}*`, `• Total eksekusi: *${db.stats.totalCommands}*`];
      for (const [k, v] of Object.entries(db.stats.perCategory || {})) {
        lines.push(`• ${k}: *${v}*`);
      }
      return ctx.reply(lines.join('\n'));
    },
  });

  registry.register({
    name: 'totalfitur',
    aliases: ['fitur'],
    category: CAT,
    desc: 'Hitung jumlah semua fitur',
    run: async (ctx) => {
      const counts = ctx.registry.countByCategory();
      const lines = [`📦 *Total Fitur: ${ctx.registry.getAll().length}*`];
      for (const [k, v] of Object.entries(counts)) {
        lines.push(`• ${k}: *${v}*`);
      }
      return ctx.reply(lines.join('\n'));
    },
  });

  registry.register({
    name: 'cari',
    aliases: ['searchcmd', 'findcmd'],
    category: CAT,
    desc: 'Cari fitur berdasarkan kata',
    run: async (ctx) => {
      if (!ctx.text) return ctx.reply(`Contoh: ${ctx.prefix}cari brat`);
      const hits = ctx.registry.search(ctx.text).slice(0, 25);
      if (!hits.length) return ctx.reply(`Fitur dengan kata "${ctx.text}" tidak ditemukan.`);
      return ctx.reply(
        `🔍 *Hasil Pencarian "${ctx.text}" (${hits.length}):*\n` +
        hits.map((c) => `• ${ctx.prefix}${c.name} — ${c.desc} _(${c.category})_`).join('\n')
      );
    },
  });

  registry.register({
    name: 'profile',
    aliases: ['me', 'profil'],
    category: CAT,
    desc: 'Cek profil, XP & koin kamu',
    run: async (ctx) => {
      const u = getUser(ctx.sender);
      return ctx.reply(
        `👤 *Profil ${ctx.senderName}*\n` +
        `• Level: *${u.level}*\n` +
        `• XP: *${u.xp} / ${u.level * 100}*\n` +
        `• Koin: *${u.coins}*\n` +
        `• Menang Game: *${u.wins}*\n` +
        `• Streak Harian: *${u.streak}*\n` +
        `• Perintah dipakai: *${u.cmds}*\n` +
        `• Status: *${u.premium ? 'Premium' : 'Member'}*`
      );
    },
  });

  registry.register({
    name: 'rules',
    aliases: ['aturan'],
    category: CAT,
    desc: 'Aturan pakai bot',
    run: async (ctx) =>
      ctx.reply(
        `📜 *Aturan ${ctx.config.botName}*\n` +
        `1. Jangan spam perintah biar nomor bot aman.\n` +
        `2. Gunakan fitur grup dengan bijak.\n` +
        `3. Hormati sesama member.\n` +
        `4. Pelanggaran bisa kena banned oleh owner.`
      ),
  });

  registry.register({
    name: 'prefix',
    category: CAT,
    desc: 'Cek prefix bot saat ini',
    run: async (ctx) => ctx.reply(`Prefix aktif saat ini: *${ctx.prefix}*\nContoh: *${ctx.prefix}menu*`),
  });

  registry.register({
    name: 'halo',
    aliases: ['hai', 'hi', 'hello'],
    category: CAT,
    desc: 'Sapa Morren Bot',
    run: async (ctx) => ctx.reply(`Hai ${ctx.senderName}! 👋 Ada yang bisa *${ctx.config.botName}* bantu? Ketik *${ctx.prefix}menu* ya!`),
  });

  registry.register({
    name: 'speed',
    category: CAT,
    desc: 'Tes kecepatan proses bot',
    run: async (ctx) => {
      const t = performance.now();
      let x = 0;
      for (let i = 0; i < 100000; i++) x += i;
      const ms = (performance.now() - t).toFixed(3);
      return ctx.reply(`⚡ Kecepatan eksekusi internal: *${ms} ms* (hasil loop: ${x})`);
    },
  });

  registry.register({
    name: 'faq',
    category: CAT,
    desc: 'Pertanyaan yang sering ditanya',
    run: async (ctx) =>
      ctx.reply(
        `❓ *FAQ ${ctx.config.botName}*\n` +
        `• Cara bikin stiker tulisan? Ketik *${ctx.prefix}brat haloo*\n` +
        `• Cara liat semua fitur? Ketik *${ctx.prefix}menu all*\n` +
        `• Cara cari fitur? Ketik *${ctx.prefix}cari nama*\n` +
        `• Cara cek status server MC? Ketik *${ctx.prefix}mcstatus play.hypixel.net*`
      ),
  });

  registry.register({
    name: 'changelog',
    aliases: ['update'],
    category: CAT,
    desc: 'Catatan versi terbaru',
    run: async (ctx) =>
      ctx.reply(
        `📝 *Changelog v1.0.0*\n` +
        `• Rilis perdana Morren Bot\n` +
        `• 700 fitur aktif di 7 kategori\n` +
        `• Stiker .brat auto-fit background putih\n` +
        `• Web Dashboard QR Code & Pairing Code\n` +
        `• Siap deploy ke Railway via Docker`
      ),
  });

  registry.register({
    name: 'donasi',
    aliases: ['donate', 'support'],
    category: CAT,
    desc: 'Info dukung developer',
    run: async (ctx) =>
      ctx.reply(`💖 Terima kasih sudah pakai *${ctx.config.botName}*!\nDukung bot ini dengan menghubungi owner: wa.me/${ctx.config.ownerNumber}`),
  });

  registry.register({
    name: 'sewa',
    category: CAT,
    desc: 'Info undang bot ke grup',
    run: async (ctx) =>
      ctx.reply(`🤖 Mau pakai *${ctx.config.botName}* di grup kamu?\nHubungi owner di wa.me/${ctx.config.ownerNumber}`),
  });

  registry.register({
    name: 'lapor',
    aliases: ['bug', 'report'],
    category: CAT,
    desc: 'Laporkan bug ke owner',
    run: async (ctx) => {
      if (!ctx.text) return ctx.reply(`Contoh: ${ctx.prefix}lapor perintah X error`);
      ctx.manager.log('warn', `LAPORAN BUG dari ${ctx.senderNum}: ${ctx.text}`);
      return ctx.reply(`✅ Laporanmu sudah dicatat di console log owner!\nIsi: "${ctx.text}"`);
    },
  });

  registry.register({
    name: 'saran',
    aliases: ['request'],
    category: CAT,
    desc: 'Kirim saran fitur ke owner',
    run: async (ctx) => {
      if (!ctx.text) return ctx.reply(`Contoh: ${ctx.prefix}saran tambah game baru`);
      ctx.manager.log('info', `SARAN dari ${ctx.senderNum}: ${ctx.text}`);
      return ctx.reply(`💡 Saran diterima! Terima kasih: "${ctx.text}"`);
    },
  });

  registry.register({
    name: 'botinfo',
    category: CAT,
    desc: 'Ringkasan cepat identitas bot',
    run: async (ctx) => ctx.reply(`${makeHeader(ctx.config.botName, 'Bot WhatsApp Serba Bisa')}\nPrefix: ${ctx.prefix} | Fitur: ${ctx.registry.getAll().length}`),
  });

  registry.register({
    name: 'servertime',
    category: CAT,
    desc: 'Cek waktu server saat ini',
    run: async (ctx) => ctx.reply(`🕒 Waktu Server (WIB): *${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}*`),
  });

  registry.register({
    name: 'menusingkat',
    category: CAT,
    desc: 'Daftar kategori menu singkat',
    run: async (ctx) =>
      ctx.reply(
        makeSection('DAFTAR KATEGORI', [
          { name: 'menu main', desc: 'Menu utama & info' },
          { name: 'menu minecraft', desc: 'Fitur Minecraft' },
          { name: 'menu sticker', desc: 'Stiker, Brat & Fun' },
          { name: 'menu game', desc: 'Mini game & ekonomi' },
          { name: 'menu tools', desc: 'Alat & konverter' },
          { name: 'menu grup', desc: 'Manajemen grup' },
          { name: 'menu owner', desc: 'Khusus owner' },
        ], ctx.prefix)
      ),
  });

  registry.register({
    name: 'daftar',
    category: CAT,
    desc: 'Konfirmasi akun terdaftar di bot',
    run: async (ctx) => {
      const u = getUser(ctx.sender);
      return ctx.reply(`✅ Akun kamu aktif di *${ctx.config.botName}*!\nNama: ${ctx.senderName}\nLevel: ${u.level} | Koin: ${u.coins}`);
    },
  });

  registry.register({
    name: 'terimakasih',
    aliases: ['makasih', 'thanks', 'tq'],
    category: CAT,
    desc: 'Ucapan terima kasih ke bot',
    run: async (ctx) => ctx.reply(`Sama-sama ${ctx.senderName}! Senang bisa bantu 😊`),
  });

  registry.register({
    name: 'beli',
    aliases: ['harga', 'upgrade', 'premium'],
    category: CAT,
    desc: 'Info harga paket Premium & Owner',
    run: async (ctx) =>
      ctx.reply(
        `╭─「 PAKET MORREN BOT 」─\n` +
        `│ • Free — Rp 0 (fitur dasar + .stcaudio)\n` +
        `│ • Premium — ${ctx.config.premiumPrice || 'Rp 30.000'}\n` +
        `│   (Buka .iqc, .brat warna, Minecraft API, dll)\n` +
        `│ • Owner — ${ctx.config.ownerPrice || 'Rp 70.000'}\n` +
        `│   (Buka SEMUA fitur termasuk Owner Only)\n` +
        `╰───────────────\n\n` +
        `Beli Premium (30k): https://wa.me/6285768114184?text=Halo%20mau%20beli%20Premium%20Morren%20Bot%20(30k)\nBeli Owner (70k): https://wa.me/6285768114184?text=Halo%20mau%20beli%20Owner%20Morren%20Bot%20(70k)\n` +
        `Sudah punya key? Ketik: *${ctx.prefix}claimkey <kode>*`
      ),
  });

  registry.register({
    name: 'claimkey',
    aliases: ['redeem', 'unlock', 'key'],
    category: CAT,
    desc: 'Buka akses Premium atau Owner dengan key',
    run: async (ctx) => {
      const inputKey = ctx.text.trim();
      if (!inputKey) return ctx.reply(`Contoh: *${ctx.prefix}claimkey <kode>*`);
      const u = getUser(ctx.sender);
      if (inputKey === (ctx.config.developerKey || 'Morrenbot-developer-key1372')) {
        u.tier = 'developer';
        u.premium = true;
        saveDB();
        return ctx.reply('Akses *DEVELOPER* aktif. Semua fitur terbuka penuh + akses penuh.');
      }
      if (inputKey === (ctx.config.ownerKey || 'Morrenbot-owner-key')) {
        u.tier = 'owner';
        u.premium = true;
        saveDB();
        return ctx.reply('Akses *Owner* aktif. Semua fitur sekarang terbuka.');
      }
      if (inputKey === (ctx.config.premiumKey || 'Morrenbot-premium-key')) {
        if (u.tier !== 'owner') u.tier = 'premium';
        u.premium = true;
        saveDB();
        return ctx.reply('Akses *Premium* aktif. Semua fitur Premium sekarang terbuka.');
      }
      return ctx.reply(`Key tidak valid. Ketik *${ctx.prefix}beli* untuk mendapatkan key resmi.`);
    },
  });

  registry.register({
    name: 'sholat',
    aliases: ['jadwalsholat', 'adzan'],
    category: CAT,
    desc: 'Cek jadwal sholat real-time (Kemenag RI)',
    run: async (ctx) => {
      const city = ctx.text.trim() || ctx.config.prayerCity || 'Bengkulu';
      const tz = ctx.config.prayerTimezone || 'Asia/Jakarta';
      const data = await fetchPrayerTimes(city, tz);
      if (!data.schedule || data.schedule.length === 0) {
        return ctx.reply(`Gagal mengambil jadwal sholat untuk *${city}*. Coba nama kota lain.`);
      }
      const next = getNextPrayer(data);
      const rows = data.schedule.map((p) => `│  ${p.label.padEnd(8, ' ')}: *${p.time}*`).join('\n');
      const nextTxt = next ? `\nBerikutnya: *${next.label}* (${next.time}, ~${next.inMinutes} mnt lagi)` : '';
      return ctx.reply(
        `╭─── •「 JADWAL SHOLAT 」• ───╮\n` +
        `│  Kota : ${data.city}\n` +
        `│  Tgl  : ${data.date}\n` +
        `├────────────────────────┤\n` +
        `${rows}\n` +
        `╰────────────────────────╯${nextTxt}`
      );
    },
  });

  registry.register({
    name: 'tier',
    aliases: ['statusakun', 'paket'],
    category: CAT,
    desc: 'Cek status paket akun kamu',
    run: async (ctx) => {
      const label = ctx.userTier === 'owner' ? 'OWNER (Semua Fitur)' : ctx.userTier === 'premium' ? 'PREMIUM' : 'FREE';
      return ctx.reply(`Status akun kamu: *${label}*\nUntuk upgrade ketik *${ctx.prefix}beli*`);
    },
  });


  
  registry.register({
    name: 'statusme',
    aliases: ['mystatus', 'cekstatus', 'statusku'],
    category: CAT,
    desc: 'Cek status akun (Free/Prem/Owner/Developer) & Level',
    run: async (ctx) => {
      const u = getUser(ctx.sender);
      const t = (ctx.userTier || u.tier || 'free').toLowerCase();
      const label = t === 'developer'
        ? 'DEVELOPER (All Access)'
        : t === 'owner'
          ? 'OWNER (Unlocked)'
          : t === 'premium'
            ? 'PREMIUM (Unlocked)'
            : 'FREE';
      const xpNeed = Math.max(100, (u.level || 1) * 100);
      const pct = Math.min(100, Math.round(((u.xp || 0) / xpNeed) * 100));
      const filled = Math.round(pct / 10);
      const bar = '█'.repeat(filled) + '░'.repeat(10 - filled);
      return ctx.reply(
        `╭─── •「 STATUS AKUN 」• ───╮\n` +
        `│ • Nama    : ${ctx.senderName}\n` +
        `│ • Nomor   : ${ctx.senderNum}\n` +
        `│ • Status  : *${label}*\n` +
        `│ • Level   : *${u.level || 1}*\n` +
        `│ • XP      : ${u.xp || 0} / ${xpNeed} (${pct}%)\n` +
        `│   [${bar}]\n` +
        `│ • Koin    : *${u.coins || 0}*\n` +
        `│ • Dipakai : *${u.cmds || 0}x* perintah\n` +
        `│ • Menang  : ${u.wins || 0} | Streak: ${u.streak || 0}\n` +
        `╰────────────────────────╯`
      );
    },
  });

  registry.register({
    name: 'afk',
    category: CAT,
    desc: 'Aktifkan status AFK dengan alasan',
    run: async (ctx) => {
      const reason = ctx.text.trim() || 'Tidak ada alasan';
      const u = getUser(ctx.sender);
      u.afk = { reason, since: Date.now() };
      saveDB();
      return ctx.reply(`*${ctx.senderName}* sekarang AFK.\nAlasan: ${reason}`);
    },
  });

};

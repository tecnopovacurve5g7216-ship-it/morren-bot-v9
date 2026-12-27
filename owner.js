const fs = require('fs');
const path = require('path');
const { loadDB, getUser, saveDB, saveDBNow, resetDB, DB_PATH } = require('../store');

module.exports = function registerOwner(registry) {
  const CAT = 'OWNER ONLY';

  const owner = (name, desc, run) =>
    registry.register({ name, category: CAT, desc, ownerOnly: true, run });

  owner('self', 'Ubah mode bot ke Self', async (ctx) => {
    ctx.manager.updateConfig({ mode: 'self' });
    return ctx.reply('🔒 Bot sekarang dalam mode *SELF* (hanya owner).');
  });

  owner('public', 'Ubah mode bot ke Public', async (ctx) => {
    ctx.manager.updateConfig({ mode: 'public' });
    return ctx.reply('🌐 Bot sekarang dalam mode *PUBLIC* (semua orang).');
  });

  owner('setprefix', 'Ubah prefix perintah bot', async (ctx) => {
    if (!ctx.text) return ctx.reply(`Contoh: ${ctx.prefix}setprefix !`);
    ctx.manager.updateConfig({ prefix: ctx.text.trim() });
    return ctx.reply(`✅ Prefix diubah ke: *${ctx.text.trim()}*`);
  });

  owner('setbotname', 'Ubah nama bot', async (ctx) => {
    if (!ctx.text) return ctx.reply(`Contoh: ${ctx.prefix}setbotname MORREN PRO`);
    ctx.manager.updateConfig({ botName: ctx.text.trim() });
    return ctx.reply(`✅ Nama bot diubah ke: *${ctx.text.trim()}*`);
  });

  owner('setownername', 'Ubah nama owner', async (ctx) => {
    if (!ctx.text) return ctx.reply(`Contoh: ${ctx.prefix}setownername Budi`);
    ctx.manager.updateConfig({ ownerName: ctx.text.trim() });
    return ctx.reply(`✅ Nama owner diubah ke: *${ctx.text.trim()}*`);
  });

  owner('setownernum', 'Ubah nomor owner', async (ctx) => {
    const num = ctx.text.replace(/\D/g, '');
    if (!num) return ctx.reply(`Contoh: ${ctx.prefix}setownernum 6281234567890`);
    ctx.manager.updateConfig({ ownerNumber: num });
    return ctx.reply(`✅ Nomor owner diubah ke: *${num}*`);
  });

  owner('maintenance', 'Toggle mode maintenance', async (ctx) => {
    const next = ctx.text === 'on' ? true : ctx.text === 'off' ? false : !ctx.config.maintenance;
    ctx.manager.updateConfig({ maintenance: next });
    return ctx.reply(`🔧 Maintenance mode: *${next ? 'AKTIF' : 'MATI'}*`);
  });

  owner('autoread', 'Toggle auto-read pesan', async (ctx) => {
    const next = ctx.text === 'on' ? true : ctx.text === 'off' ? false : !ctx.config.autoRead;
    ctx.manager.updateConfig({ autoRead: next });
    return ctx.reply(`👀 Auto-read: *${next ? 'AKTIF' : 'MATI'}*`);
  });

  owner('ban', 'Ban user (@tag atau nomor)', async (ctx) => {
    const target = ctx.getMentioned()[0] || (ctx.text ? `${ctx.text.replace(/\D/g, '')}@s.whatsapp.net` : null);
    if (!target || target === '@s.whatsapp.net') return ctx.reply(`Contoh: ${ctx.prefix}ban @user`);
    const u = getUser(target);
    u.banned = true;
    saveDB();
    return ctx.reply(`⛔ @${target.split('@')[0]} berhasil dibanned.`, { mentions: [target] });
  });

  owner('unban', 'Buka ban user (@tag atau nomor)', async (ctx) => {
    const target = ctx.getMentioned()[0] || (ctx.text ? `${ctx.text.replace(/\D/g, '')}@s.whatsapp.net` : null);
    if (!target || target === '@s.whatsapp.net') return ctx.reply(`Contoh: ${ctx.prefix}unban @user`);
    const u = getUser(target);
    u.banned = false;
    saveDB();
    return ctx.reply(`✅ Ban @${target.split('@')[0]} dicabut.`, { mentions: [target] });
  });

  owner('addprem', 'Beri status premium ke user', async (ctx) => {
    const target = ctx.getMentioned()[0] || (ctx.text ? `${ctx.text.replace(/\D/g, '')}@s.whatsapp.net` : null);
    if (!target || target === '@s.whatsapp.net') return ctx.reply(`Contoh: ${ctx.prefix}addprem @user`);
    const u = getUser(target);
    u.premium = true;
    saveDB();
    return ctx.reply(`⭐ @${target.split('@')[0]} sekarang *Premium*!`, { mentions: [target] });
  });

  owner('delprem', 'Hapus status premium user', async (ctx) => {
    const target = ctx.getMentioned()[0] || (ctx.text ? `${ctx.text.replace(/\D/g, '')}@s.whatsapp.net` : null);
    if (!target || target === '@s.whatsapp.net') return ctx.reply(`Contoh: ${ctx.prefix}delprem @user`);
    const u = getUser(target);
    u.premium = false;
    saveDB();
    return ctx.reply(`🗑️ Premium @${target.split('@')[0]} dihapus.`, { mentions: [target] });
  });

  owner('addcoin', 'Tambah koin user (jumlah)', async (ctx) => {
    const target = ctx.getMentioned()[0] || ctx.sender;
    const amount = Number(ctx.args.find((a) => /^\d+$/.test(a)) || 0);
    if (!amount) return ctx.reply(`Contoh: ${ctx.prefix}addcoin @user 500`);
    const u = getUser(target);
    u.coins += amount;
    saveDB();
    return ctx.reply(`💰 Ditambahkan *${amount} koin* ke @${target.split('@')[0]}.`, { mentions: [target] });
  });

  owner('delcoin', 'Kurangi koin user', async (ctx) => {
    const target = ctx.getMentioned()[0] || ctx.sender;
    const amount = Number(ctx.args.find((a) => /^\d+$/.test(a)) || 0);
    if (!amount) return ctx.reply(`Contoh: ${ctx.prefix}delcoin @user 100`);
    const u = getUser(target);
    u.coins = Math.max(0, u.coins - amount);
    saveDB();
    return ctx.reply(`💸 Dikurangi *${amount} koin* dari @${target.split('@')[0]}.`, { mentions: [target] });
  });

  owner('addxp', 'Tambah XP user', async (ctx) => {
    const target = ctx.getMentioned()[0] || ctx.sender;
    const amount = Number(ctx.args.find((a) => /^\d+$/.test(a)) || 0);
    if (!amount) return ctx.reply(`Contoh: ${ctx.prefix}addxp @user 200`);
    const u = getUser(target);
    u.xp += amount;
    saveDB();
    return ctx.reply(`✨ Ditambahkan *${amount} XP* ke @${target.split('@')[0]}.`, { mentions: [target] });
  });

  owner('setlevel', 'Set level user langsung', async (ctx) => {
    const target = ctx.getMentioned()[0] || ctx.sender;
    const lvl = Number(ctx.args.find((a) => /^\d+$/.test(a)) || 1);
    const u = getUser(target);
    u.level = Math.max(1, lvl);
    saveDB();
    return ctx.reply(`🏆 Level @${target.split('@')[0]} diset ke *${u.level}*.`, { mentions: [target] });
  });

  owner('broadcast', 'Kirim pesan ke semua grup bot', async (ctx) => {
    if (!ctx.text) return ctx.reply(`Contoh: ${ctx.prefix}broadcast Halo semua grup!`);
    const groups = await ctx.sock.groupFetchAllParticipating();
    const ids = Object.keys(groups);
    let sent = 0;
    for (const id of ids) {
      try {
        await ctx.sock.sendMessage(id, { text: `📢 *BROADCAST ${ctx.config.botName}*\n\n${ctx.text}` });
        sent++;
      } catch (_) {}
    }
    return ctx.reply(`✅ Broadcast terkirim ke *${sent}/${ids.length}* grup.`);
  });

  owner('listgrupbot', 'Lihat semua grup yang diikuti bot', async (ctx) => {
    const groups = await ctx.sock.groupFetchAllParticipating();
    const list = Object.values(groups);
    return ctx.reply(`📋 *Daftar Grup Bot (${list.length})*\n` + list.slice(0, 30).map((g, i) => `${i + 1}. ${g.subject}`).join('\n'));
  });

  owner('leavegrup', 'Keluar dari grup ini', async (ctx) => {
    if (!ctx.isGroup) return ctx.reply('Pakai di dalam grup!');
    await ctx.reply('👋 Morren Bot pamit keluar dari grup!');
    await ctx.sock.groupLeave(ctx.from);
  });

  owner('restartbot', 'Restart koneksi WhatsApp bot', async (ctx) => {
    await ctx.reply('↻ Merestart bot...');
    await ctx.manager.restart();
  });

  owner('stopbot', 'Matikan koneksi WhatsApp bot', async (ctx) => {
    await ctx.reply('■ Bot dihentikan. Nyalakan lagi lewat Web Dashboard.');
    await ctx.manager.stop();
  });

  owner('setbio', 'Ubah bio/status profil WA bot', async (ctx) => {
    if (!ctx.text) return ctx.reply(`Contoh: ${ctx.prefix}setbio Morren Bot aktif 24/7`);
    await ctx.sock.updateProfileStatus(ctx.text);
    return ctx.reply(`✅ Bio bot diubah ke: "${ctx.text}"`);
  });

  owner('setpackname', 'Ubah packname stiker', async (ctx) => {
    if (!ctx.text) return ctx.reply(`Contoh: ${ctx.prefix}setpackname Morren Stickers`);
    ctx.manager.updateConfig({ packName: ctx.text.trim() });
    return ctx.reply(`✅ Packname diubah ke: *${ctx.text.trim()}*`);
  });

  owner('setauthor', 'Ubah author stiker', async (ctx) => {
    if (!ctx.text) return ctx.reply(`Contoh: ${ctx.prefix}setauthor MORREN`);
    ctx.manager.updateConfig({ authorName: ctx.text.trim() });
    return ctx.reply(`✅ Author stiker diubah ke: *${ctx.text.trim()}*`);
  });

  owner('backupdb', 'Kirim backup database db.json', async (ctx) => {
    saveDBNow();
    const buf = fs.readFileSync(DB_PATH);
    await ctx.sock.sendMessage(ctx.from, { document: buf, fileName: 'morren-db-backup.json', mimetype: 'application/json' }, { quoted: ctx.msg });
  });

  owner('cleartmp', 'Bersihkan folder file sementara', async (ctx) => {
    const tmpDir = path.join(__dirname, '..', '..', 'tmp');
    if (fs.existsSync(tmpDir)) {
      for (const f of fs.readdirSync(tmpDir)) fs.rmSync(path.join(tmpDir, f), { recursive: true, force: true });
    }
    return ctx.reply('🧹 Folder tmp berhasil dibersihkan!');
  });

  owner('resetdb', 'Reset semua data user/grup', async (ctx) => {
    if (ctx.text !== 'YAKIN') return ctx.reply(`Ketik *${ctx.prefix}resetdb YAKIN* untuk konfirmasi.`);
    resetDB();
    return ctx.reply('♻️ Database direset ke awal.');
  });

  owner('listban', 'Daftar user yang dibanned', async (ctx) => {
    const db = loadDB();
    const list = Object.entries(db.users).filter(([, u]) => u.banned);
    return ctx.reply(list.length ? list.map(([id]) => `• ${id.split('@')[0]}`).join('\n') : 'Tidak ada user dibanned.');
  });

  owner('listprem', 'Daftar user premium', async (ctx) => {
    const db = loadDB();
    const list = Object.entries(db.users).filter(([, u]) => u.premium);
    return ctx.reply(list.length ? list.map(([id]) => `• ${id.split('@')[0]}`).join('\n') : 'Belum ada user premium.');
  });

  owner('logs', 'Lihat 15 log terbaru bot', async (ctx) => {
    const logs = ctx.manager.logs.slice(-15);
    return ctx.reply(logs.map((l) => `[${l.time}] ${l.message}`).join('\n') || 'Belum ada log.');
  });

  owner('clearlogs', 'Kosongkan log console web', async (ctx) => {
    ctx.manager.logs = [];
    return ctx.reply('🧹 Log dibersihkan.');
  });

  owner('savedb', 'Paksa simpan database ke disk', async (ctx) => {
    saveDBNow();
    return ctx.reply('💾 Database berhasil disimpan.');
  });

  owner('raminfo', 'Cek penggunaan memori Node.js', async (ctx) => {
    const m = process.memoryUsage();
    return ctx.reply(
      `🧠 *Memori Node.js*\n• RSS: ${(m.rss / 1048576).toFixed(1)} MB\n• Heap Used: ${(m.heapUsed / 1048576).toFixed(1)} MB\n• Heap Total: ${(m.heapTotal / 1048576).toFixed(1)} MB`
    );
  });

  // 17 perintah administrasi tambahan agar genap 50 perintah OWNER ONLY
  const extraOwners = [
    ['cekconfig', 'Lihat konfigurasi aktif JSON', async (ctx) => ctx.reply('```' + JSON.stringify(ctx.config, null, 2) + '```')],
    ['ceknode', 'Lihat versi Node.js server', async (ctx) => ctx.reply(`Node.js: *${process.version}*`)],
    ['totaluser', 'Total user tersimpan', async (ctx) => ctx.reply(`Total user: *${Object.keys(loadDB().users).length}*`)],
    ['totalgrupdb', 'Total grup tersimpan di DB', async (ctx) => ctx.reply(`Total grup DB: *${Object.keys(loadDB().groups).length}*`)],
    ['totalcmdrun', 'Total eksekusi command', async (ctx) => ctx.reply(`Total command dijalankan: *${loadDB().stats.totalCommands}*`)],
    ['resetstats', 'Reset angka statistik command', async (ctx) => { const db = loadDB(); db.stats.totalCommands = 0; db.stats.perCategory = {}; saveDBNow(); return ctx.reply('✅ Statistik direset.'); }],
    ['welcomeall_on', 'Aktifkan welcome di semua grup DB', async (ctx) => { const db = loadDB(); Object.values(db.groups).forEach((g) => (g.welcome = true)); saveDBNow(); return ctx.reply('✅ Welcome ON di semua grup.'); }],
    ['welcomeall_off', 'Matikan welcome di semua grup DB', async (ctx) => { const db = loadDB(); Object.values(db.groups).forEach((g) => (g.welcome = false)); saveDBNow(); return ctx.reply('✅ Welcome OFF di semua grup.'); }],
    ['antilinkall_on', 'Aktifkan antilink semua grup', async (ctx) => { const db = loadDB(); Object.values(db.groups).forEach((g) => (g.antilink = true)); saveDBNow(); return ctx.reply('✅ Antilink ON di semua grup.'); }],
    ['antilinkall_off', 'Matikan antilink semua grup', async (ctx) => { const db = loadDB(); Object.values(db.groups).forEach((g) => (g.antilink = false)); saveDBNow(); return ctx.reply('✅ Antilink OFF di semua grup.'); }],
    ['unmuteall', 'Buka mute di semua grup DB', async (ctx) => { const db = loadDB(); Object.values(db.groups).forEach((g) => (g.mute = false)); saveDBNow(); return ctx.reply('✅ Semua grup di-unmute.'); }],
    ['clearwarnsall', 'Hapus semua warn di semua grup', async (ctx) => { const db = loadDB(); Object.values(db.groups).forEach((g) => (g.warns = {})); saveDBNow(); return ctx.reply('✅ Semua warn dibersihkan.'); }],
    ['topusercmd', 'Top 10 user paling aktif', async (ctx) => {
      const sorted = Object.entries(loadDB().users).sort((a, b) => (b[1].cmds || 0) - (a[1].cmds || 0)).slice(0, 10);
      return ctx.reply(sorted.map(([id, u], i) => `${i + 1}. ${u.name || id.split('@')[0]} — ${u.cmds || 0} cmd`).join('\n') || '-');
    }],
    ['topcoin', 'Top 10 user terkaya', async (ctx) => {
      const sorted = Object.entries(loadDB().users).sort((a, b) => (b[1].coins || 0) - (a[1].coins || 0)).slice(0, 10);
      return ctx.reply(sorted.map(([id, u], i) => `${i + 1}. ${u.name || id.split('@')[0]} — ${u.coins || 0} koin`).join('\n') || '-');
    }],
    ['toplevel', 'Top 10 user level tertinggi', async (ctx) => {
      const sorted = Object.entries(loadDB().users).sort((a, b) => (b[1].level || 1) - (a[1].level || 1)).slice(0, 10);
      return ctx.reply(sorted.map(([id, u], i) => `${i + 1}. ${u.name || id.split('@')[0]} — Lv.${u.level || 1}`).join('\n') || '-');
    }],
    ['giveallcoin', 'Bagikan koin ke semua user', async (ctx) => {
      const amt = Number(ctx.text) || 100;
      const db = loadDB();
      Object.values(db.users).forEach((u) => (u.coins += amt));
      saveDBNow();
      return ctx.reply(`🎁 Berhasil membagikan *${amt} koin* ke semua user!`);
    }],
    ['statusweb', 'Cek status panel web dashboard', async (ctx) => ctx.reply(`🌐 Web Panel berjalan di port *${process.env.PORT || 3000}* | Status WA: *${ctx.manager.status}*`)],
  ];

  for (const [n, d, fn] of extraOwners) {
    owner(n, d, fn);
  }
};

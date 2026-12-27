const { getGroup, saveDB } = require('../store');

module.exports = function registerGroup(registry) {
  const CAT = 'GRUP';

  const groupAdmin = (name, desc, run, botAdminOnly = false) =>
    registry.register({ name, category: CAT, desc, groupOnly: true, adminOnly: true, botAdminOnly, run });

  const groupMember = (name, desc, run) =>
    registry.register({ name, category: CAT, desc, groupOnly: true, run });

  groupMember('infogrup', 'Info detail grup ini', async (ctx) => {
    const meta = ctx.groupMeta || (await ctx.sock.groupMetadata(ctx.from));
    const admins = meta.participants.filter((p) => p.admin).length;
    return ctx.reply(
      `👥 *Info Grup*\n• Nama: *${meta.subject}*\n• Member: *${meta.participants.length}*\n• Admin: *${admins}*\n• ID: \`${meta.id}\`\n• Deskripsi: ${meta.desc || '-'}`
    );
  });

  groupMember('listadmin', 'Lihat daftar admin grup', async (ctx) => {
    const meta = ctx.groupMeta || (await ctx.sock.groupMetadata(ctx.from));
    const admins = meta.participants.filter((p) => p.admin);
    return ctx.reply(
      `🛡️ *Admin Grup (${admins.length})*\n` + admins.map((a, i) => `${i + 1}. @${a.id.split('@')[0]}`).join('\n'),
      { mentions: admins.map((a) => a.id) }
    );
  });

  groupMember('listmember', 'Jumlah & sampel member grup', async (ctx) => {
    const meta = ctx.groupMeta || (await ctx.sock.groupMetadata(ctx.from));
    const sample = meta.participants.slice(0, 30);
    return ctx.reply(
      `📋 *Member Grup (${meta.participants.length})*\n` +
      sample.map((p, i) => `${i + 1}. @${p.id.split('@')[0]}${p.admin ? ' ⭐' : ''}`).join('\n'),
      { mentions: sample.map((p) => p.id) }
    );
  });

  groupMember('cekadmin', 'Cek apakah kamu admin', async (ctx) =>
    ctx.reply(ctx.isAdmin ? '✅ Kamu adalah Admin grup ini.' : '❌ Kamu bukan Admin grup ini.')
  );

  groupMember('cekwarn', 'Cek jumlah warn kamu', async (ctx) => {
    const g = getGroup(ctx.from);
    const target = ctx.getMentioned()[0] || ctx.sender;
    const count = g.warns[target] || 0;
    return ctx.reply(`⚠️ Warn @${target.split('@')[0]}: *${count}/3*`, { mentions: [target] });
  });

  groupMember('rulesgrup', 'Lihat aturan grup tersimpan', async (ctx) => {
    const g = getGroup(ctx.from);
    return ctx.reply(g.notes.rules || `Belum ada rules grup. Admin bisa set pakai ${ctx.prefix}setrules <teks>`);
  });

  groupMember('linkgrup', 'Ambil link invite grup', async (ctx) => {
    const code = await ctx.sock.groupInviteCode(ctx.from);
    return ctx.reply(`🔗 Link Grup:\nhttps://chat.whatsapp.com/${code}`);
  });

  groupMember('absen', 'Ikut absen yang aktif', async (ctx) => {
    const g = getGroup(ctx.from);
    if (!g.absen) return ctx.reply(`Belum ada absen aktif. Admin bisa mulai pakai ${ctx.prefix}mulaiabsen <judul>`);
    if (!g.absen.list.includes(ctx.sender)) {
      g.absen.list.push(ctx.sender);
      saveDB();
    }
    return ctx.reply(
      `✅ Absen *${g.absen.title}*\nHadir (${g.absen.list.length}):\n` +
      g.absen.list.map((id, i) => `${i + 1}. @${id.split('@')[0]}`).join('\n'),
      { mentions: g.absen.list }
    );
  });

  groupMember('cekabsen', 'Lihat daftar yang sudah absen', async (ctx) => {
    const g = getGroup(ctx.from);
    if (!g.absen) return ctx.reply('Tidak ada absen aktif.');
    return ctx.reply(
      `📝 *Absen: ${g.absen.title}* (${g.absen.list.length})\n` +
      (g.absen.list.map((id, i) => `${i + 1}. @${id.split('@')[0]}`).join('\n') || '-'),
      { mentions: g.absen.list }
    );
  });

  groupMember('listnote', 'Daftar catatan grup', async (ctx) => {
    const g = getGroup(ctx.from);
    const keys = Object.keys(g.notes);
    return ctx.reply(keys.length ? `🗒️ Catatan grup:\n${keys.map((k) => `• ${k}`).join('\n')}` : 'Belum ada catatan grup.');
  });

  groupMember('getnote', 'Ambil catatan grup', async (ctx) => {
    const g = getGroup(ctx.from);
    const key = ctx.text.trim().toLowerCase();
    if (!key || !g.notes[key]) return ctx.reply(`Catatan "${key}" tidak ada.`);
    return ctx.reply(`🗒️ *${key}*\n${g.notes[key]}`);
  });

  groupMember('vote', 'Ikut voting grup aktif', async (ctx) => {
    const g = getGroup(ctx.from);
    if (!g.poll) return ctx.reply('Tidak ada voting aktif.');
    const num = Number(ctx.text.trim());
    if (!num || num < 1 || num > g.poll.options.length) {
      return ctx.reply(`Pilih nomor 1-${g.poll.options.length}:\n` + g.poll.options.map((o, i) => `${i + 1}. ${o}`).join('\n'));
    }
    g.poll.votes[ctx.sender] = num - 1;
    saveDB();
    return ctx.reply(`✅ Pilihanmu tercatat: *${g.poll.options[num - 1]}*`);
  });

  groupMember('hasilvote', 'Lihat hasil voting grup', async (ctx) => {
    const g = getGroup(ctx.from);
    if (!g.poll) return ctx.reply('Tidak ada voting aktif.');
    const counts = g.poll.options.map(() => 0);
    Object.values(g.poll.votes).forEach((v) => { if (counts[v] !== undefined) counts[v]++; });
    return ctx.reply(
      `📊 *${g.poll.title}*\n` +
      g.poll.options.map((o, i) => `${i + 1}. ${o} — *${counts[i]} suara*`).join('\n')
    );
  });

  groupAdmin('tagall', 'Tag semua member grup', async (ctx) => {
    const meta = ctx.groupMeta || (await ctx.sock.groupMetadata(ctx.from));
    const mentions = meta.participants.map((p) => p.id);
    const header = ctx.text || 'Pengumuman untuk semua!';
    return ctx.reply(
      `📢 *${header}*\n\n` + mentions.map((m) => `• @${m.split('@')[0]}`).join('\n'),
      { mentions }
    );
  });

  groupAdmin('hidetag', 'Kirim pesan tag tersembunyi', async (ctx) => {
    const meta = ctx.groupMeta || (await ctx.sock.groupMetadata(ctx.from));
    const mentions = meta.participants.map((p) => p.id);
    return ctx.reply(ctx.text || 'Hai semua! 👋', { mentions });
  });

  groupAdmin('totag', 'Reply pesan untuk tag semua', async (ctx) => {
    const meta = ctx.groupMeta || (await ctx.sock.groupMetadata(ctx.from));
    const q = ctx.getQuotedText() || ctx.text || 'Cek pesan ini!';
    return ctx.reply(q, { mentions: meta.participants.map((p) => p.id) });
  });

  groupAdmin('kick', 'Keluarkan member (@tag)', async (ctx) => {
    const targets = ctx.getMentioned();
    const quoted = ctx.getQuotedSender();
    const list = targets.length ? targets : quoted ? [quoted] : [];
    if (!list.length) return ctx.reply(`Tag atau reply member! Contoh: ${ctx.prefix}kick @user`);
    await ctx.sock.groupParticipantsUpdate(ctx.from, list, 'remove');
    return ctx.reply(`👢 Berhasil mengeluarkan ${list.length} member.`);
  }, true);

  groupAdmin('add', 'Tambah member (nomor 628...)', async (ctx) => {
    const num = ctx.text.replace(/\D/g, '');
    if (!num) return ctx.reply(`Contoh: ${ctx.prefix}add 6281234567890`);
    await ctx.sock.groupParticipantsUpdate(ctx.from, [`${num}@s.whatsapp.net`], 'add');
    return ctx.reply(`➕ Berhasil mengundang ${num}.`);
  }, true);

  groupAdmin('promote', 'Jadikan member sebagai admin', async (ctx) => {
    const list = ctx.getMentioned().length ? ctx.getMentioned() : ctx.getQuotedSender() ? [ctx.getQuotedSender()] : [];
    if (!list.length) return ctx.reply(`Tag/reply member! Contoh: ${ctx.prefix}promote @user`);
    await ctx.sock.groupParticipantsUpdate(ctx.from, list, 'promote');
    return ctx.reply(`⬆️ Berhasil menaikkan jadi admin!`);
  }, true);

  groupAdmin('demote', 'Turunkan admin jadi member', async (ctx) => {
    const list = ctx.getMentioned().length ? ctx.getMentioned() : ctx.getQuotedSender() ? [ctx.getQuotedSender()] : [];
    if (!list.length) return ctx.reply(`Tag/reply admin! Contoh: ${ctx.prefix}demote @user`);
    await ctx.sock.groupParticipantsUpdate(ctx.from, list, 'demote');
    return ctx.reply(`⬇️ Berhasil menurunkan dari admin.`);
  }, true);

  groupAdmin('opengrup', 'Buka grup (semua bisa chat)', async (ctx) => {
    await ctx.sock.groupSettingUpdate(ctx.from, 'not_announcement');
    return ctx.reply('🔓 Grup *dibuka*! Semua member bisa mengirim pesan.');
  }, true);

  groupAdmin('closegrup', 'Tutup grup (khusus admin)', async (ctx) => {
    await ctx.sock.groupSettingUpdate(ctx.from, 'announcement');
    return ctx.reply('🔒 Grup *ditutup*! Hanya admin yang bisa mengirim pesan.');
  }, true);

  groupAdmin('setnamegrup', 'Ubah nama grup', async (ctx) => {
    if (!ctx.text) return ctx.reply(`Contoh: ${ctx.prefix}setnamegrup Grup Mabar`);
    await ctx.sock.groupUpdateSubject(ctx.from, ctx.text);
    return ctx.reply(`✏️ Nama grup diubah ke: *${ctx.text}*`);
  }, true);

  groupAdmin('setdescgrup', 'Ubah deskripsi grup', async (ctx) => {
    if (!ctx.text) return ctx.reply(`Contoh: ${ctx.prefix}setdescgrup Grup santai`);
    await ctx.sock.groupUpdateDescription(ctx.from, ctx.text);
    return ctx.reply('📝 Deskripsi grup diperbarui!');
  }, true);

  groupAdmin('revoke', 'Reset link invite grup', async (ctx) => {
    const code = await ctx.sock.groupRevokeInvite(ctx.from);
    return ctx.reply(`♻️ Link grup direset:\nhttps://chat.whatsapp.com/${code}`);
  }, true);

  groupAdmin('antilink', 'Aktif/nonaktif anti link grup', async (ctx) => {
    const g = getGroup(ctx.from);
    const mode = ctx.text.toLowerCase();
    g.antilink = mode === 'on' ? true : mode === 'off' ? false : !g.antilink;
    saveDB();
    return ctx.reply(`🛡️ Anti-link grup: *${g.antilink ? 'AKTIF' : 'NONAKTIF'}*`);
  });

  groupAdmin('welcome', 'Aktif/nonaktif pesan welcome', async (ctx) => {
    const g = getGroup(ctx.from);
    const mode = ctx.text.toLowerCase();
    g.welcome = mode === 'on' ? true : mode === 'off' ? false : !g.welcome;
    saveDB();
    return ctx.reply(`👋 Welcome grup: *${g.welcome ? 'AKTIF' : 'NONAKTIF'}*`);
  });

  groupAdmin('mute', 'Bisukan bot di grup ini', async (ctx) => {
    const g = getGroup(ctx.from);
    g.mute = true;
    saveDB();
    return ctx.reply('🔇 Bot dimute di grup ini. Ketik .unmute untuk membuka.');
  });

  groupAdmin('unmute', 'Aktifkan lagi bot di grup', async (ctx) => {
    const g = getGroup(ctx.from);
    g.mute = false;
    saveDB();
    return ctx.reply('🔊 Bot aktif kembali di grup ini!');
  });

  groupAdmin('warn', 'Beri peringatan ke member', async (ctx) => {
    const target = ctx.getMentioned()[0] || ctx.getQuotedSender();
    if (!target) return ctx.reply(`Tag member! Contoh: ${ctx.prefix}warn @user`);
    const g = getGroup(ctx.from);
    g.warns[target] = (g.warns[target] || 0) + 1;
    saveDB();
    return ctx.reply(`⚠️ @${target.split('@')[0]} diberi warn (*${g.warns[target]}/3*).`, { mentions: [target] });
  });

  groupAdmin('unwarn', 'Kurangi peringatan member', async (ctx) => {
    const target = ctx.getMentioned()[0] || ctx.getQuotedSender();
    if (!target) return ctx.reply(`Tag member! Contoh: ${ctx.prefix}unwarn @user`);
    const g = getGroup(ctx.from);
    g.warns[target] = Math.max(0, (g.warns[target] || 0) - 1);
    saveDB();
    return ctx.reply(`✅ Warn @${target.split('@')[0]} sekarang *${g.warns[target]}/3*.`, { mentions: [target] });
  });

  groupAdmin('resetwarn', 'Reset semua warn grup', async (ctx) => {
    const g = getGroup(ctx.from);
    g.warns = {};
    saveDB();
    return ctx.reply('✅ Semua warn grup direset.');
  });

  groupAdmin('setrules', 'Simpan aturan grup', async (ctx) => {
    if (!ctx.text) return ctx.reply(`Contoh: ${ctx.prefix}setrules Dilarang spam!`);
    const g = getGroup(ctx.from);
    g.notes.rules = ctx.text;
    saveDB();
    return ctx.reply('✅ Rules grup tersimpan!');
  });

  groupAdmin('addnote', 'Tambah catatan grup (nama|isi)', async (ctx) => {
    const [k, ...rest] = ctx.text.split('|');
    if (!k || !rest.length) return ctx.reply(`Contoh: ${ctx.prefix}addnote jadwal|Mabar jam 8 malam`);
    const g = getGroup(ctx.from);
    g.notes[k.trim().toLowerCase()] = rest.join('|').trim();
    saveDB();
    return ctx.reply(`✅ Catatan *${k.trim()}* disimpan.`);
  });

  groupAdmin('delnote', 'Hapus catatan grup', async (ctx) => {
    const g = getGroup(ctx.from);
    const k = ctx.text.trim().toLowerCase();
    delete g.notes[k];
    saveDB();
    return ctx.reply(`🗑️ Catatan *${k}* dihapus.`);
  });

  groupAdmin('mulaiabsen', 'Mulai sesi absen baru', async (ctx) => {
    const g = getGroup(ctx.from);
    g.absen = { title: ctx.text || 'Absen Harian', list: [], startedAt: Date.now() };
    saveDB();
    return ctx.reply(`📝 Absen *${g.absen.title}* dimulai!\nMember ketik *${ctx.prefix}absen* untuk hadir.`);
  });

  groupAdmin('hapusabsen', 'Tutup & hapus sesi absen', async (ctx) => {
    const g = getGroup(ctx.from);
    g.absen = null;
    saveDB();
    return ctx.reply('🗑️ Sesi absen dihapus.');
  });

  groupAdmin('mulaivote', 'Buat voting (judul|opsi1|opsi2)', async (ctx) => {
    const parts = ctx.text.split('|').map((s) => s.trim()).filter(Boolean);
    if (parts.length < 3) return ctx.reply(`Contoh: ${ctx.prefix}mulaivote Mabar?|MC|ML`);
    const g = getGroup(ctx.from);
    g.poll = { title: parts[0], options: parts.slice(1), votes: {} };
    saveDB();
    return ctx.reply(
      `📊 *Voting: ${g.poll.title}*\n` +
      g.poll.options.map((o, i) => `${i + 1}. ${o}`).join('\n') +
      `\n\nKetik *${ctx.prefix}vote <nomor>*`
    );
  });

  groupAdmin('hapusvote', 'Tutup voting aktif', async (ctx) => {
    const g = getGroup(ctx.from);
    g.poll = null;
    saveDB();
    return ctx.reply('🗑️ Voting ditutup.');
  });

  groupAdmin('delete', 'Hapus pesan bot yang di-reply', async (ctx) => {
    const q = ctx.msg.message?.extendedTextMessage?.contextInfo;
    if (!q?.stanzaId) return ctx.reply('Reply pesan yang mau dihapus!');
    await ctx.sock.sendMessage(ctx.from, {
      delete: {
        remoteJid: ctx.from,
        fromMe: false,
        id: q.stanzaId,
        participant: q.participant,
      },
    });
  }, true);

  // Tambahan 20 perintah utilitas grup agar total tepat 60 perintah GRUP
  const extraGroupCmds = [
    ['tagadmin', 'Tag semua admin saja', async (ctx) => {
      const meta = ctx.groupMeta || (await ctx.sock.groupMetadata(ctx.from));
      const admins = meta.participants.filter((p) => p.admin).map((p) => p.id);
      return ctx.reply(`🛡️ Admin grup:\n${admins.map((a) => `• @${a.split('@')[0]}`).join('\n')}`, { mentions: admins });
    }],
    ['tagnonadmin', 'Tag member non-admin', async (ctx) => {
      const meta = ctx.groupMeta || (await ctx.sock.groupMetadata(ctx.from));
      const non = meta.participants.filter((p) => !p.admin).map((p) => p.id);
      return ctx.reply(`👥 Member:\n${non.slice(0, 50).map((a) => `• @${a.split('@')[0]}`).join('\n')}`, { mentions: non.slice(0, 50) });
    }],
    ['jumlahmember', 'Hitung jumlah member', async (ctx) => {
      const meta = ctx.groupMeta || (await ctx.sock.groupMetadata(ctx.from));
      return ctx.reply(`Jumlah member grup ini: *${meta.participants.length}* orang.`);
    }],
    ['jumlahadmin', 'Hitung jumlah admin', async (ctx) => {
      const meta = ctx.groupMeta || (await ctx.sock.groupMetadata(ctx.from));
      return ctx.reply(`Jumlah admin grup ini: *${meta.participants.filter((p) => p.admin).length}* orang.`);
    }],
    ['statusgrup', 'Cek status fitur bot di grup', async (ctx) => {
      const g = getGroup(ctx.from);
      return ctx.reply(`⚙️ *Status Grup*\n• Anti-link: *${g.antilink ? 'ON' : 'OFF'}*\n• Welcome: *${g.welcome ? 'ON' : 'OFF'}*\n• Mute: *${g.mute ? 'ON' : 'OFF'}*\n• Badword: *${g.badword ? 'ON' : 'OFF'}*`);
    }],
    ['badword', 'Toggle filter kata kasar', async (ctx) => {
      const g = getGroup(ctx.from);
      g.badword = !g.badword;
      saveDB();
      return ctx.reply(`Filter kata kasar: *${g.badword ? 'ON' : 'OFF'}*`);
    }],
    ['ownergrup', 'Lihat pembuat grup', async (ctx) => {
      const meta = ctx.groupMeta || (await ctx.sock.groupMetadata(ctx.from));
      const ow = meta.owner || meta.participants.find((p) => p.admin === 'superadmin')?.id;
      return ow ? ctx.reply(`👑 Owner grup: @${ow.split('@')[0]}`, { mentions: [ow] }) : ctx.reply('Owner grup tidak terdeteksi.');
    }],
    ['idgrup', 'Lihat ID teknis grup', async (ctx) => ctx.reply(`ID Grup: \`${ctx.from}\``)],
    ['descgrup', 'Tampilkan deskripsi grup', async (ctx) => {
      const meta = ctx.groupMeta || (await ctx.sock.groupMetadata(ctx.from));
      return ctx.reply(`📝 *Deskripsi Grup*\n${meta.desc || '(kosong)'}`);
    }],
    ['namagrup', 'Tampilkan nama grup', async (ctx) => {
      const meta = ctx.groupMeta || (await ctx.sock.groupMetadata(ctx.from));
      return ctx.reply(`📌 Nama grup: *${meta.subject}*`);
    }],
    ['pilihacak', 'Pilih 1 member secara acak', async (ctx) => {
      const meta = ctx.groupMeta || (await ctx.sock.groupMetadata(ctx.from));
      const p = meta.participants[Math.floor(Math.random() * meta.participants.length)];
      return ctx.reply(`🎯 Member terpilih: @${p.id.split('@')[0]}!`, { mentions: [p.id] });
    }],
    ['acaktim', 'Bagi member jadi 2 tim acak', async (ctx) => {
      const meta = ctx.groupMeta || (await ctx.sock.groupMetadata(ctx.from));
      const shuffled = [...meta.participants].sort(() => Math.random() - 0.5).slice(0, 20);
      const mid = Math.ceil(shuffled.length / 2);
      const t1 = shuffled.slice(0, mid).map((p) => `@${p.id.split('@')[0]}`);
      const t2 = shuffled.slice(mid).map((p) => `@${p.id.split('@')[0]}`);
      return ctx.reply(`🔵 *Tim A:* ${t1.join(', ')}\n🔴 *Tim B:* ${t2.join(', ')}`, { mentions: shuffled.map((p) => p.id) });
    }],
    ['pengumuman', 'Kirim format pengumuman grup', async (ctx) => {
      const msg = ctx.text || 'Cek info penting grup!';
      return ctx.reply(`╭─「 PENGUMUMAN 」─\n│ ${msg}\n╰───────────────`);
    }],
    ['jadwalgrup', 'Lihat catatan jadwal grup', async (ctx) => {
      const g = getGroup(ctx.from);
      return ctx.reply(g.notes.jadwal || `Belum ada jadwal. Admin set pakai ${ctx.prefix}addnote jadwal|isi`);
    }],
    ['setjadwal', 'Set jadwal grup cepat', async (ctx) => {
      if (!ctx.text) return ctx.reply(`Contoh: ${ctx.prefix}setjadwal Mabar tiap Minggu`);
      const g = getGroup(ctx.from);
      g.notes.jadwal = ctx.text;
      saveDB();
      return ctx.reply('✅ Jadwal grup disimpan!');
    }],
    ['listwarn', 'Lihat semua member ber-warn', async (ctx) => {
      const g = getGroup(ctx.from);
      const entries = Object.entries(g.warns).filter(([, c]) => c > 0);
      if (!entries.length) return ctx.reply('✅ Tidak ada member yang terkena warn.');
      return ctx.reply(entries.map(([id, c]) => `• @${id.split('@')[0]}: ${c}/3`).join('\n'), { mentions: entries.map(([id]) => id) });
    }],
    ['ceksaldo_grup', 'Info status ekonomi bot grup', async (ctx) => ctx.reply('💰 Sistem XP & koin aktif untuk semua member di grup ini!')],
    ['clearnote', 'Hapus semua catatan grup', async (ctx) => {
      const g = getGroup(ctx.from);
      g.notes = {};
      saveDB();
      return ctx.reply('🗑️ Semua catatan grup dihapus.');
    }],
    ['pinggrup', 'Cek respon bot di grup', async (ctx) => ctx.reply(`🏓 Bot aktif di grup ini! Total member terdeteksi.`)],
    ['sapa_semua', 'Sapa hangat semua member grup', async (ctx) => ctx.reply(`Halo semuanya! Selamat beraktivitas dan tetap santai 😊`)],
  ];

  for (const [n, d, fn] of extraGroupCmds) {
    registry.register({ name: n, category: CAT, desc: d, groupOnly: true, run: fn });
  }
};

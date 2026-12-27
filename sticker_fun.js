const { createBratSticker, createBratVidSticker, imageToSticker, stickerToImage, videoToAnimatedSticker, createIqcImage, createIqcIosMenu, IQC_THEMES } = require('../brat');

// Helper konversi huruf Unicode font gaya aesthetic
function makeOffsetConverter(upperStart, lowerStart, digitStart = null) {
  return (text) =>
    [...text]
      .map((ch) => {
        const c = ch.charCodeAt(0);
        if (c >= 65 && c <= 90) return String.fromCodePoint(upperStart + (c - 65));
        if (c >= 97 && c <= 122) return String.fromCodePoint(lowerStart + (c - 97));
        if (digitStart !== null && c >= 48 && c <= 57) return String.fromCodePoint(digitStart + (c - 48));
        return ch;
      })
      .join('');
}

const SMALLCAPS = {
  a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ',
  n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 's', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ',
};
const UPSIDEDOWN = {
  a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ı', j: 'ɾ', k: 'ʞ', l: 'l', m: 'ɯ',
  n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z',
};
const LEET = { a: '4', e: '3', i: '1', o: '0', s: '5', t: '7', g: '9', b: '8' };

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const pct = () => Math.floor(Math.random() * 101);

module.exports = function registerStickerFun(registry) {
  const CAT = 'STICKER & FUN';
  const sf = (name, desc, aliasesOrRun, maybeRun, tier = 'free') => {
    const aliases = Array.isArray(aliasesOrRun) ? aliasesOrRun : [];
    const run = typeof aliasesOrRun === 'function' ? aliasesOrRun : maybeRun;
    registry.register({ name, category: CAT, desc, aliases, tier, run });
  };

  // === STIKER .BRAT & VARIANNYA (16) ===
  sf('brat', 'Stiker teks background putih auto-fit (EXIF MORREN BOT)', async (ctx) => {
    const content = ctx.text || ctx.getQuotedText();
    if (!content) return ctx.reply(`Contoh: *${ctx.prefix}brat haloo*`);
    const buf = await createBratSticker(content, { bg: '#FFFFFF', fg: '#000000', align: 'left', packName: 'MORREN BOT', authorName: 'MORREN BOT' });
    return ctx.replySticker(buf);
  });

  sf('bratvid', 'Stiker teks animasi kata-per-kata (Gratis, EXIF MORREN BOT)', ['bratvideo', 'bratanim'], async (ctx) => {
    const content = ctx.text || ctx.getQuotedText();
    if (!content) return ctx.reply(`Contoh: *${ctx.prefix}bratvid oiy oiy oiy*`);
    const buf = await createBratVidSticker(content, { bg: '#FFFFFF', fg: '#000000', align: 'left', packName: 'MORREN BOT', authorName: 'MORREN BOT' });
    return ctx.replySticker(buf);
  });

  const bratVariants = [
    ['bratleft', 'Stiker brat rata kiri putih', { bg: '#FFFFFF', fg: '#000000', align: 'left' }],
    ['bratgreen', 'Stiker brat hijau neon', { bg: '#8ACE00', fg: '#000000', align: 'center' }],
    ['bratblack', 'Stiker brat hitam teks putih', { bg: '#000000', fg: '#FFFFFF', align: 'center' }],
    ['bratpink', 'Stiker brat pink pastel', { bg: '#FFB3C6', fg: '#1A1A1A', align: 'center' }],
    ['bratblue', 'Stiker brat biru langit', { bg: '#90E0EF', fg: '#03045E', align: 'center' }],
    ['bratred', 'Stiker brat merah teks putih', { bg: '#DC2626', fg: '#FFFFFF', align: 'center' }],
    ['bratyellow', 'Stiker brat kuning cerah', { bg: '#FDE047', fg: '#111827', align: 'center' }],
    ['bratpurple', 'Stiker brat ungu elegan', { bg: '#7E22CE', fg: '#FFFFFF', align: 'center' }],
    ['bratitalic', 'Stiker brat miring putih', { bg: '#FFFFFF', fg: '#000000', italic: true }],
    ['bratblur', 'Stiker brat efek blur', { bg: '#FFFFFF', fg: '#000000', blur: 1.5 }],
    ['bratcaps', 'Stiker brat huruf besar semua', { bg: '#FFFFFF', fg: '#000000', upper: true }],
    ['bratlower', 'Stiker brat huruf kecil semua', { bg: '#FFFFFF', fg: '#000000', lower: true }],
    ['bratmint', 'Stiker brat warna mint', { bg: '#A7F3D0', fg: '#064E3B', align: 'center' }],
    ['bratorange', 'Stiker brat warna oranye', { bg: '#FB923C', fg: '#111827', align: 'center' }],
    ['bratgray', 'Stiker brat abu-abu modern', { bg: '#E2E8F0', fg: '#0F172A', align: 'center' }],
  ];
  for (const [name, desc, opts] of bratVariants) {
    sf(name, desc, async (ctx) => {
      const content = ctx.text || ctx.getQuotedText();
      if (!content) return ctx.reply(`Contoh: *${ctx.prefix}${name} haloo*`);
      const buf = await createBratSticker(content, opts);
      return ctx.replySticker(buf);
    });
  }

  // === STIKER MEDIA (4) ===
  sf('sticker', 'Ubah gambar jadi stiker', ['s', 'stiker'], async (ctx) => {
    try {
      const buf = await ctx.downloadMedia();
      const webp = await imageToSticker(buf, { crop: false });
      return ctx.replySticker(webp);
    } catch {
      return ctx.reply(`Kirim atau reply gambar dengan caption *${ctx.prefix}sticker*`);
    }
  });

  sf('stickercrop', 'Ubah gambar jadi stiker full crop', ['scrop'], async (ctx) => {
    try {
      const buf = await ctx.downloadMedia();
      const webp = await imageToSticker(buf, { crop: true });
      return ctx.replySticker(webp);
    } catch {
      return ctx.reply(`Kirim atau reply gambar dengan caption *${ctx.prefix}stickercrop*`);
    }
  });

  sf('toimg', 'Ubah stiker kembali jadi gambar', async (ctx) => {
    try {
      const buf = await ctx.downloadMedia();
      const png = await stickerToImage(buf);
      return ctx.replyImage(png, '✅ Berhasil diubah ke gambar!');
    } catch {
      return ctx.reply(`Reply stiker dengan perintah *${ctx.prefix}toimg*`);
    }
  });

  sf('bratinfo', 'Cara pakai semua gaya brat', async (ctx) =>
    ctx.reply(`🎨 *Gaya Stiker Brat:*\n• ${ctx.prefix}brat <teks>\n• ${ctx.prefix}bratleft, bratgreen, bratblack, bratpink, bratblue, bratred, bratyellow, bratpurple, bratitalic, bratblur, bratcaps, bratlower, bratmint, bratorange, bratgray`)
  );

  // === FONT & TEXT TRANSFORMERS (35) ===
  const fontTransforms = [
    ['fbold', 'Ubah teks jadi Bold Unicode', makeOffsetConverter(0x1d400, 0x1d41a, 0x1d7ce)],
    ['fitalic', 'Ubah teks jadi Italic Unicode', makeOffsetConverter(0x1d434, 0x1d44e)],
    ['fbolditalic', 'Ubah teks jadi Bold Italic', makeOffsetConverter(0x1d468, 0x1d482)],
    ['fscript', 'Ubah teks jadi Cursive', makeOffsetConverter(0x1d49c, 0x1d4b6)],
    ['fboldscript', 'Ubah teks jadi Bold Cursive', makeOffsetConverter(0x1d4d0, 0x1d4ea)],
    ['ffraktur', 'Ubah teks jadi Gothic', makeOffsetConverter(0x1d504, 0x1d51e)],
    ['fdouble', 'Ubah teks jadi Double Struck', makeOffsetConverter(0x1d538, 0x1d552, 0x1d7d8)],
    ['fsans', 'Ubah teks jadi Sans Serif', makeOffsetConverter(0x1d5a0, 0x1d5ba, 0x1d7e2)],
    ['fsansbold', 'Ubah teks jadi Sans Bold', makeOffsetConverter(0x1d5d4, 0x1d5ee, 0x1d7ec)],
    ['fsansitalic', 'Ubah teks jadi Sans Italic', makeOffsetConverter(0x1d608, 0x1d622)],
    ['fmono', 'Ubah teks jadi Monospace', makeOffsetConverter(0x1d670, 0x1d68a, 0x1d7f6)],
    ['fbubble', 'Ubah teks jadi Lingkaran', makeOffsetConverter(0x24b6, 0x24d0)],
    ['fwide', 'Ubah teks jadi Vaporwave', (t) => [...t].map((c) => (c === ' ' ? '   ' : c.charCodeAt(0) >= 33 && c.charCodeAt(0) <= 126 ? String.fromCharCode(c.charCodeAt(0) + 0xfee0) : c)).join('')],
    ['fsmallcaps', 'Ubah teks jadi Small Caps', (t) => [...t.toLowerCase()].map((c) => SMALLCAPS[c] || c).join('')],
    ['fupside', 'Balik teks jungkir balik', (t) => [...t.toLowerCase()].reverse().map((c) => UPSIDEDOWN[c] || c).join('')],
    ['fleetspeak', 'Ubah teks jadi bahasa alay/leet', (t) => [...t.toLowerCase()].map((c) => LEET[c] || c).join('')],
    ['fmock', 'Ubah teks jadi sPoNgEbOb', (t) => [...t].map((c, i) => (i % 2 === 0 ? c.toLowerCase() : c.toUpperCase())).join('')],
    ['freverse', 'Balik urutan karakter teks', (t) => [...t].reverse().join('')],
    ['freverseword', 'Balik urutan kata dalam teks', (t) => t.split(/\s+/).reverse().join(' ')],
    ['fspace', 'Beri spasi antar huruf', (t) => [...t].join(' ')],
    ['fdot', 'Pisahkan huruf dengan titik', (t) => [...t.replace(/\s+/g, '')].join('•')],
    ['fclap', 'Sisipkan emoji tepuk tangan', (t) => t.split(/\s+/).join(' 👏 ')],
    ['fsparkle', 'Hiasi teks dengan kilau', (t) => `✨ ${t} ✨`],
    ['fheart', 'Hiasi teks dengan hati', (t) => `❤️ ${t} ❤️`],
    ['ffire', 'Hiasi teks dengan api', (t) => `🔥 ${t} 🔥`],
    ['fcrown', 'Hiasi teks dengan mahkota', (t) => `👑 ${t} 👑`],
    ['fbox', 'Bungkus teks dalam kotak WA', (t) => `╭───╮\n│ ${t} │\n╰───╯`],
    ['fquote', 'Jadikan teks kutipan elegan', (t) => `“${t}”`],
    ['fbracket', 'Hiasi teks kurung estetik', (t) => `「 ${t} 」`],
    ['fupper', 'Ubah jadi HURUF BESAR', (t) => t.toUpperCase()],
    ['flower', 'Ubah jadi huruf kecil', (t) => t.toLowerCase()],
    ['ftitle', 'Ubah jadi Title Case', (t) => t.replace(/\b\w/g, (c) => c.toUpperCase())],
    ['fstrikethrough', 'Coret teks otomatis', (t) => [...t].map((c) => c + '\u0336').join('')],
    ['funderline', 'Garis bawah teks otomatis', (t) => [...t].map((c) => c + '\u0332').join('')],
    ['fdoublewave', 'Hiasi teks gelombang', (t) => `～ ${t} ～`],
  ];
  for (const [name, desc, fn] of fontTransforms) {
    sf(name, desc, async (ctx) => {
      const t = ctx.text || ctx.getQuotedText();
      if (!t) return ctx.reply(`Contoh: *${ctx.prefix}${name} haloo*`);
      return ctx.reply(fn(t));
    });
  }

  // === FUN GENERATORS & HIBURAN (80 perintah -> total 135!) ===
  const funLists = {
    pantun: ['Jalan-jalan ke kota Tua, beli bakso satu mangkuk. Jangan lupa senyum ceria, biar hari makin sejuk.', 'Beli mangga di pasar pagi, mangga manis bikin happy. Kalau kamu butuh teman ngobrol lagi, Morren Bot siap di sini!'],
    gombal: ['Kamu tahu nggak bedanya kamu sama Wi-Fi? Kalau Wi-Fi nyambung ke HP, kalau kamu nyambung ke hati.', 'Kalau aku jadi Minecraft block, aku mau jadi diamond biar susah dicari tapi berharga.'],
    quotes: ['Kesalahan adalah bukti bahwa kamu sedang mencoba.', 'Langkah kecil hari ini tetap lebih baik daripada diam di tempat.', 'Jangan bandingkan prosesmu dengan hasil orang lain.'],
    motivasi: ['Fokus pada progres, bukan kesempurnaan.', 'Istirahat sebentar boleh, asal jangan berhenti melangkah.', 'Hari yang berat juga bakal berlalu, semangat terus!'],
    jokes: ['Kenapa ayam kalau berkokok matanya merem? Karena sudah hafal teksnya!', 'Ikan apa yang suka berhenti? Ikan pause!'],
    fakta: ['Pisang secara botani termasuk buah beri, sementara stroberi tidak.', 'Gurita memiliki tiga jantung dan darah berwarna biru.', 'Satu hari di Venus lebih lama daripada satu tahunnya.'],
    tebakkata_fun: ['Benda apa yang makin diisi makin ringan? Balon!', 'Apa yang punya gigi tapi tidak bisa menggigit? Sisir!'],
    khodam: ['Harimau Putih', 'Naga Langit', 'Kucing Oren Sakti', 'Rusa Perak', 'Garuda Emas', 'Sapu Terbang', 'Tutup Panci Legendaris', 'Cangkir Kopi'],
    zodiak_tip: ['Aries: berani ambil langkah baru.', 'Taurus: sabar itu kunci.', 'Gemini: jaga fokus biar tuntas.', 'Leo: energi kamu lagi naik!', 'Virgo: rapikan prioritas hari ini.'],
    truth: ['Siapa orang terakhir yang kamu chat?', 'Apa hal paling memalukan minggu ini?', 'Pernah pura-pura tidur biar nggak diajak pergi?', 'Hal apa yang paling bikin kamu senang?'],
    dare: ['Kirim stiker .brat tulisan "aku kece".', 'Ganti bio WA jadi "Fans Morren Bot" selama 1 jam.', 'Ucapkan terima kasih ke orang terdekatmu sekarang.', 'Ketik kalimat tanpa huruf A!'],
    wyr: ['Mending hidup tanpa HP atau tanpa musik?', 'Mending bisa terbang atau bisa menghilang?', 'Mending makan manis selamanya atau pedas selamanya?'],
    menu_makan: ['Nasi Goreng Spesial', 'Mie Ayam Bakso', 'Sate Ayam', 'Ayam Geprek', 'Soto Ayam', 'Gado-Gado', 'Seblak Pedas', 'Indomie Telur'],
    minuman: ['Es Teh Manis', 'Matcha Latte', 'Kopi Susu Gula Aren', 'Jus Alpukat', 'Air Putih Dingin', 'Es Jeruk Nipis'],
    film_rec: ['Spirited Away', 'Inception', 'Interstellar', 'Toy Story', 'Spider-Verse', 'Laskar Pelangi'],
    anime_rec: ['Frieren', 'Jujutsu Kaisen', 'Fullmetal Alchemist: Brotherhood', 'Haikyuu!!', 'Demon Slayer', 'One Piece'],
    lagu_mood: ['Indie santai sore', 'Lo-fi belajar', 'Pop upbeat pagi', 'Akustik malam', 'Rock energi'],
    warna_hoki: ['Biru Langit', 'Hijau Zamrud', 'Kuning Emas', 'Ungu Lavender', 'Merah Marun', 'Putih Minimalis'],
    hewan_mirip: ['Kucing santai', 'Rubah cerdik', 'Pinguin lucu', 'Burung hantu bijak', 'Anjing setia', 'Panda mager'],
    nick_game: ['ShadowVex', 'FrostByte', 'NovaStrike', 'PixelWolf', 'KuroKaze', 'AeroBlaze', 'ZenithMC', 'VortexID'],
  };

  for (const [k, arr] of Object.entries(funLists)) {
    sf(k, `Acak ${k.replace(/_/g, ' ')} seru`, async (ctx) => ctx.reply(`🎲 *${k.toUpperCase()}*\n${pick(arr)}`));
  }

  // Meteran Cek % Lucu (30 perintah)
  const cekList = [
    'cekganteng', 'cekcantik', 'cekpintar', 'cekhoki', 'cekrajin', 'ceksabar', 'ceksetia', 'ceksultan',
    'cekjodoh', 'cekbaper', 'cekreceh', 'ceksantai', 'cekkeren', 'cekpro', 'ceknoob', 'cekmalas',
    'ceklapar', 'cekngantuk', 'cekmood', 'cekenergik', 'cekhumoris', 'cekjujur', 'cekPD', 'cekgabut',
    'cekkangen', 'cekcool', 'cekhemat', 'cekboros', 'cekcuan', 'cekhacker',
  ];
  for (const cname of cekList) {
    const label = cname.replace(/^cek/i, '');
    sf(cname.toLowerCase(), `Cek persentase ${label}`, async (ctx) => {
      const target = ctx.text || ctx.senderName;
      const val = pct();
      const bar = '█'.repeat(Math.round(val / 10)) + '░'.repeat(10 - Math.round(val / 10));
      return ctx.reply(`📊 *Cek ${label.toUpperCase()} — ${target}*\n[${bar}] *${val}%*`);
    });
  }

  // Pertanyaan & Respons Fun Tambahan (30 perintah)
  const extraFun = [
    ['apakah', 'Tanya ya/tidak ke bot', (ctx) => `${pick(['Iya banget!', 'Tidak kayaknya.', 'Mungkin saja.', 'Coba tanya lagi nanti.', '100% iya!'])}`],
    ['kapankah', 'Tebak kapan sesuatu terjadi', () => `${pick(['Besok!', 'Minggu depan.', 'Bulan depan.', 'Tahun ini juga!', 'Nunggu waktu yang pas.'])}`],
    ['siapakah', 'Tebak siapa secara acak', (ctx) => `${ctx.text ? 'Yang paling cocok itu ' : ''}@${ctx.senderNum} mungkin? 😄`],
    ['dimanakah', 'Tebak lokasi acak', () => pick(['Di rumah.', 'Di warung bakso.', 'Di dalam hatimu.', 'Di Nether.', 'Di pantai.'])],
    ['berapa', 'Tebak angka acak 1-1000', () => `Menurutku sekitar *${Math.floor(Math.random() * 1000) + 1}*!`],
    ['ship', 'Cek kecocokan 2 nama (a|b)', (ctx) => {
      const [a = 'Kamu', b = 'Dia'] = ctx.text.split('|').map((s) => s.trim());
      return `💞 Kecocokan *${a}* & *${b}*: *${pct()}%*`;
    }],
    ['rate', 'Beri nilai 1-100 untuk sesuatu', (ctx) => `Nilai untuk *${ctx.text || 'ini'}*: *${pct()}/100* ⭐`],
    ['pilih', 'Bantu pilih opsi (a|b|c)', (ctx) => {
      const opts = ctx.text.split('|').map((s) => s.trim()).filter(Boolean);
      return opts.length ? `Aku pilih: *${pick(opts)}*!` : 'Contoh: .pilih bakso|mie ayam';
    }],
    ['roast', 'Candaan ringan buat teman', (ctx) => `Hey ${ctx.text || ctx.senderName}, sinyal otakmu lagi loading ya? Bercanda kok 😆`],
    ['pujian', 'Beri pujian positif', (ctx) => `✨ ${ctx.text || ctx.senderName}, kamu itu keren dan selalu bikin suasana jadi seru!`],
    ['nasib', 'Ramalan nasib santai hari ini', () => pick(['Rezeki lancar!', 'Ada kabar baik sebentar lagi.', 'Waktunya istirahat enak.', 'Ketemu momen seru hari ini.'])],
    ['hoki_hari_ini', 'Skor keberuntungan hari ini', () => `🍀 Skor hoki kamu hari ini: *${pct()}/100*`],
    ['emoji_mood', 'Acak emoji mood hari ini', () => `Mood kamu hari ini: ${pick(['😄','😎','🥳','😴','🤩','😇','🤓','🔥'])}`],
    ['sapa_pagi', 'Ucapan selamat pagi', () => '☀️ Selamat pagi! Semoga harimu penuh energi positif!'],
    ['sapa_siang', 'Ucapan selamat siang', () => '🌤️ Selamat siang! Jangan lupa makan dan minum air ya.'],
    ['sapa_sore', 'Ucapan selamat sore', () => '🌇 Selamat sore! Saatnya rileks sejenak.'],
    ['sapa_malam', 'Ucapan selamat malam', () => '🌙 Selamat malam! Istirahat yang cukup ya.'],
    ['bucin', 'Kalimat manis singkat', () => pick(['Kamu alasan aku sering senyum sendiri.', 'Dekat sama kamu selalu terasa tenang.'])],
    ['galau', 'Kata galau ringan', () => pick(['Kadang yang paling susah itu pura-pura nggak peduli.', 'Hujan reda, tapi rindunya masih di sini.'])],
    ['bijak', 'Kata bijak singkat', () => pick(['Diam bukan berarti kalah, tapi memilih tenang.', 'Hargai waktu sebelum menjadi kenangan.'])],
    ['pantuncinta', 'Pantun cinta singkat', () => 'Pergi ke taman memetik melati, melati harum di pagi hari. Bukan karena siapa aku di sini, hanya ingin menemani dirimu di hati.'],
    ['pantunlucu', 'Pantun lucu receh', () => 'Makan roti pakai selai, selai stroberi rasanya manis. Dompetku memang lagi santai, isinya cuma angin yang romantis.'],
    ['pantunnasihat', 'Pantun nasihat', () => 'Burung merpati terbang melayang, hinggap sebentar di pohon jati. Belajar giat sepanjang siang, kelak sukses di kemudian hari.'],
    ['catfact', 'Fakta unik kucing', () => pick(['Kucing tidur sekitar 12-16 jam sehari.', 'Setiap hidung kucing punya pola unik seperti sidik jari.'])],
    ['dogfact', 'Fakta unik anjing', () => pick(['Indra penciuman anjing ribuan kali lebih tajam dari manusia.', 'Anjing bisa mengenali emosi dari nada suara.'])],
    ['spacefact', 'Fakta luar angkasa', () => pick(['Matahari menyumbang 99.86% massa tata surya.', 'Tidak ada suara di ruang hampa luar angkasa.'])],
    ['bio_ig', 'Ide bio Instagram keren', () => pick(['Dream big, stay humble.', 'Just living one pixel at a time.', 'Coffee, code, repeat.'])],
    ['caption_wa', 'Ide caption status WA', () => pick(['Sedang mode hemat energi.', 'Doa baik untuk hari ini.', 'On progress jadi versi terbaik.'])],
    ['alasan_telat', 'Alasan lucu kalau telat', () => pick(['Ban sepeda bocor di pikiran.', 'Kucing di depan rumah minta diajak curhat.', 'Macet gara-gara lampu merah lama.'])],
    ['challenge_harian', 'Tantangan seru hari ini', () => pick(['Minum 8 gelas air!', 'Jalan santai 15 menit.', 'Rapikan meja kerja/belajar.', 'Belajar 1 hal baru hari ini.'])],
  ];

  for (const [name, desc, fn] of extraFun) {
    sf(name, desc, async (ctx) => {
      const res = fn(ctx);
      if (typeof res === 'string') return ctx.reply(res);
    });
  }

  // === STIKER VIDEO + SUARA (.stcaudio — GRATIS!) ===
  sf('stcaudio', 'Ubah video jadi stiker gerak + audio (Gratis, maks 30 dtk)', ['saudio', 'stikeraudio', 'svideo'], async (ctx) => {
    try {
      const buf = await ctx.downloadMedia();
      const vMsg = ctx.msg.message?.videoMessage || ctx.msg.message?.extendedTextMessage?.contextInfo?.quotedMessage?.videoMessage;
      if (vMsg?.seconds && vMsg.seconds > 30) {
        return ctx.reply('Video terlalu panjang. Maksimal 30 detik.');
      }
      if (!buf || buf.length < 1000) return ctx.reply(`Kirim atau reply video dengan caption *${ctx.prefix}saudio* atau *${ctx.prefix}stcaudio*`);
      const { stickerBuf, audioBuf } = await videoToAnimatedSticker(buf);
      await ctx.replySticker(stickerBuf);
      if (audioBuf) {
        await ctx.replyAudio(audioBuf, true);
      }
      return;
    } catch (e) {
      return ctx.reply(`Kirim atau reply video (maks 30 detik) dengan caption *${ctx.prefix}saudio* atau *${ctx.prefix}stcaudio*\nInfo: ${e.message}`);
    }
  });

  // === IQC TEMA WARNA (10 tema terang & gelap sesuai video contoh) ===
  sf('iqctema', 'Pilih tema warna bubble chat IQC (Premium)', async (ctx) => {
    const infoBody = [
      `Format: ${ctx.prefix}iqcc <tema> teks|jam`,
      `Contoh: ${ctx.prefix}iqcc pink halo kamu|01.21`,
      ``,
      `• Tambahkan *kiri* setelah tema untuk bubble pesan masuk`,
      `• Atau isi manual: teks|jam`,
      ``,
      `Tema: hijau, pink, biru, ungu, pantai, gelap, navy, merah, magenta, malam`,
      `10 tema warna`,
    ].join('\n');

    try {
      await ctx.sendList({
        title: '🎨 IQC TEMA WARNA',
        body: infoBody,
        footer: ctx.config.botName,
        buttonText: '☰ Pilih Tema',
        sections: [
          {
            title: 'Tema Terang',
            rows: [
              { title: 'Hijau', description: 'Tema hijau', id: `${ctx.prefix}iqcc hijau halo kamu` },
              { title: 'Pink', description: 'Tema pink', id: `${ctx.prefix}iqcc pink halo kamu` },
              { title: 'Biru', description: 'Tema biru', id: `${ctx.prefix}iqcc biru halo kamu` },
              { title: 'Ungu', description: 'Tema ungu', id: `${ctx.prefix}iqcc ungu halo kamu` },
              { title: 'Pantai', description: 'Tema pantai', id: `${ctx.prefix}iqcc pantai halo kamu` },
            ],
          },
          {
            title: 'Tema Gelap',
            rows: [
              { title: 'Gelap Hijau', description: 'Tema gelap', id: `${ctx.prefix}iqcc gelap halo kamu` },
              { title: 'Gelap Biru', description: 'Tema navy', id: `${ctx.prefix}iqcc navy halo kamu` },
              { title: 'Gelap Merah', description: 'Tema merah', id: `${ctx.prefix}iqcc merah halo kamu` },
              { title: 'Gelap Magenta', description: 'Tema magenta', id: `${ctx.prefix}iqcc magenta halo kamu` },
              { title: 'Malam', description: 'Tema malam', id: `${ctx.prefix}iqcc malam halo kamu` },
            ],
          },
        ],
      });
    } catch {
      return ctx.reply(`🎨 *IQC TEMA WARNA*\n\n${infoBody}`);
    }
  });

  sf('iqcc', 'Buat gambar bubble chat IQC iPhone (Premium)', async (ctx) => {
    const rawArgs = [...ctx.args];
    const themeKey = (rawArgs.shift() || 'hijau').toLowerCase();
    let incoming = false;
    if (rawArgs[0] && rawArgs[0].toLowerCase() === 'kiri') {
      incoming = true;
      rawArgs.shift();
    }
    const rest = rawArgs.join(' ');
    const [msgText, customTime] = rest.split('|').map((s) => (s || '').trim());
    const finalText = msgText || ctx.getQuotedText() || 'halo kamu!';
    const nowTime = customTime || new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).replace(':', '.');
    const chosen = IQC_THEMES[themeKey] ? themeKey : 'hijau';
    const quoteTxt = ctx.getQuotedText() || '';
    const png = await createIqcImage(finalText, chosen, nowTime, incoming, quoteTxt, '');
    return ctx.replyImage(png, `Tema: *${IQC_THEMES[chosen].name}*`);
  });


  sf('iqc', 'Buat gambar IQC menu iOS langsung sesuai teks user', ['iqcmenu', 'iqcios'], async (ctx) => {
    const raw = (ctx.text || ctx.getQuotedText() || '').trim();
    if (!raw) return ctx.reply(`Contoh: *${ctx.prefix}iqc hall nyocot*\nAtau pakai jam: *${ctx.prefix}iqc hall nyocot|11:26*`);
    const [msgText, customTime] = raw.split('|').map((s) => (s || '').trim());
    const img = await createIqcIosMenu(msgText || 'haloo', customTime || '');
    return ctx.replyImage(img, '');
  });

  // Tandai fitur spesial IQC sebagai Premium (Rp 30.000)
  for (const n of ['iqctema', 'iqcc']) {
    const c = registry.get(n);
    if (c) c.tier = 'premium';
  }


  // Tandai varian brat warna/efek sebagai Premium (Rp 30.000) — .brat putih & .stcaudio tetap GRATIS
  const bratNames = ['bratleft','bratgreen','bratblack','bratpink','bratblue','bratred','bratyellow','bratpurple','bratitalic','bratblur','bratcaps','bratlower','bratmint','bratorange','bratgray'];
  for (const n of bratNames) {
    const c = registry.get(n);
    if (c) c.tier = 'premium';
  }

};

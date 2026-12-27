const { loadDB, getUser, addXP, saveDB } = require('../store');

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

const RIDDLES = [
  ['Aku punya jarum tapi tidak menjahit. Apakah aku?', 'jam'],
  ['Makin dipotong makin panjang. Apakah aku?', 'rambut'],
  ['Aku selalu basah saat mengeringkan. Apakah aku?', 'handuk'],
  ['Aku punya leher tapi tidak punya kepala. Apakah aku?', 'botol'],
  ['Makin diisi makin ringan. Apakah aku?', 'balon'],
  ['Aku punya banyak kunci tapi tak bisa buka pintu. Apakah aku?', 'piano'],
  ['Aku selalu di depanmu tapi tak terlihat. Apakah aku?', 'masa depan'],
  ['Kota apa yang punya banyak bapak-bapak?', 'purwodadi'],
];

const SCRAMBLE_WORDS = [
  'minecraft', 'diamond', 'obsidian', 'creeper', 'redstone', 'emerald', 'enderman', 'netherite',
  'pickaxe', 'indonesia', 'komputer', 'teknologi', 'jaringan', 'program', 'sekolah', 'belajar',
  'sahabat', 'keluarga', 'semangat', 'bintang', 'pelangi', 'gunung', 'samudra', 'musik',
];

const TRIVIA = [
  ['Apa ibu kota negara Indonesia?', 'jakarta'],
  ['Planet terdekat dari Matahari adalah?', 'merkurius'],
  ['Simbol kimia untuk air adalah?', 'h2o'],
  ['Berapa jumlah sisi pada heksagon?', '6'],
  ['Benua terbesar di dunia adalah?', 'asia'],
  ['Hewan darat tercepat di dunia adalah?', 'cheetah'],
  ['Siapa penemu lampu pijar yang terkenal?', 'edison'],
  ['Berapa detik dalam satu menit?', '60'],
];

function scramble(word) {
  const arr = [...word];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.join('') === word ? arr.reverse().join('') : arr.join('');
}

module.exports = function registerGame(registry) {
  const CAT = 'GAME';
  const g = (name, desc, run) => registry.register({ name, category: CAT, desc, run });

  // === EKONOMI & PROGRES GAME (15) ===
  g('daily', 'Klaim koin & XP harian', async (ctx) => {
    const u = getUser(ctx.sender);
    const now = Date.now();
    if (now - u.lastDaily < 20 * 3600 * 1000) {
      return ctx.reply('⏳ Kamu sudah klaim daily hari ini. Coba lagi besok!');
    }
    u.lastDaily = now;
    u.streak = (u.streak || 0) + 1;
    const reward = 100 + Math.min(u.streak * 15, 300);
    u.coins += reward;
    addXP(ctx.sender, 40);
    saveDB();
    return ctx.reply(`🎁 *Daily Claim Berhasil!*\n• Koin: +*${reward}*\n• XP: +*40*\n• Streak: *${u.streak} hari*`);
  });

  g('saldo', 'Cek saldo koin kamu', async (ctx) => {
    const u = getUser(ctx.sender);
    return ctx.reply(`💰 Saldo koin kamu: *${u.coins}* (Lv.${u.level})`);
  });

  g('level', 'Cek level & XP kamu', async (ctx) => {
    const u = getUser(ctx.sender);
    return ctx.reply(`⭐ Level: *${u.level}*\nXP: *${u.xp} / ${u.level * 100}*`);
  });

  g('leaderboard', 'Lihat peringkat pemain teratas', async (ctx) => {
    const db = loadDB();
    const sorted = Object.entries(db.users).sort((a, b) => (b[1].coins || 0) - (a[1].coins || 0)).slice(0, 10);
    if (!sorted.length) return ctx.reply('Belum ada pemain.');
    return ctx.reply(
      `🏆 *Leaderboard Koin*\n` +
      sorted.map(([id, u], i) => `${i + 1}. ${u.name || id.split('@')[0]} — *${u.coins}* koin (Lv.${u.level})`).join('\n')
    );
  });

  g('transfer', 'Transfer koin (@tag jumlah)', async (ctx) => {
    const target = ctx.getMentioned()[0];
    const amt = Number(ctx.args.find((a) => /^\d+$/.test(a)) || 0);
    if (!target || amt < 1) return ctx.reply(`Contoh: ${ctx.prefix}transfer @user 50`);
    const u = getUser(ctx.sender);
    if (u.coins < amt) return ctx.reply('Koin kamu tidak cukup!');
    const t = getUser(target);
    u.coins -= amt;
    t.coins += amt;
    saveDB();
    return ctx.reply(`💸 Berhasil transfer *${amt} koin* ke @${target.split('@')[0]}!`, { mentions: [target] });
  });

  g('work', 'Kerja santai buat dapat koin', async (ctx) => {
    const jobs = ['Nambang diamond', 'Bikin plugin bot', 'Jualan bakso', 'Ngedit video', 'Servis HP', 'Nge-build castle MC'];
    const earned = rand(20, 85);
    const u = getUser(ctx.sender);
    u.coins += earned;
    addXP(ctx.sender, 15);
    saveDB();
    return ctx.reply(`💼 Kamu *${pick(jobs)}* dan dapat *+${earned} koin*!`);
  });

  g('mining', 'Menambang mineral acak', async (ctx) => {
    const ores = [['Coal', 15], ['Iron', 30], ['Gold', 55], ['Emerald', 90], ['Diamond', 150], ['Ancient Debris', 250]];
    const [ore, val] = pick(ores);
    const u = getUser(ctx.sender);
    u.coins += val;
    addXP(ctx.sender, 18);
    saveDB();
    return ctx.reply(`⛏️ Kamu mendapatkan *${ore}* senilai *+${val} koin*!`);
  });

  g('mancing', 'Memancing ikan berhadiah koin', async (ctx) => {
    const fish = [['Ikan Kecil', 10], ['Lele', 25], ['Salmon', 45], ['Tuna', 80], ['Ikan Emas', 160]];
    const [f, val] = pick(fish);
    const u = getUser(ctx.sender);
    u.coins += val;
    saveDB();
    return ctx.reply(`🎣 Dapat *${f}*! Dijual seharga *+${val} koin*.`);
  });

  g('berburu', 'Berburu monster dapat loot', async (ctx) => {
    const loot = [['Zombie', 20], ['Skeleton', 30], ['Spider', 25], ['Creeper', 50], ['Enderman', 95]];
    const [m, val] = pick(loot);
    const u = getUser(ctx.sender);
    u.coins += val;
    addXP(ctx.sender, 20);
    saveDB();
    return ctx.reply(`⚔️ Kamu mengalahkan *${m}* dan dapat *+${val} koin*!`);
  });

  g('slot', 'Main mesin slot (taruhan koin)', async (ctx) => {
    const bet = Math.max(10, Number(ctx.text) || 20);
    const u = getUser(ctx.sender);
    if (u.coins < bet) return ctx.reply(`Koin kurang! Saldo kamu: ${u.coins}`);
    const sym = ['🍒', '🍋', '🍇', '⭐', '💎'];
    const a = pick(sym), b = pick(sym), c = pick(sym);
    if (a === b && b === c) {
      const win = bet * 4;
      u.coins += win;
      u.wins++;
      saveDB();
      return ctx.reply(`🎰 [ ${a} | ${b} | ${c} ]\n🎉 JACKPOT! Menang *+${win} koin*!`);
    } else if (a === b || b === c || a === c) {
      const win = Math.round(bet * 1.5);
      u.coins += win - bet;
      saveDB();
      return ctx.reply(`🎰 [ ${a} | ${b} | ${c} ]\n✨ Lumayan! Dapat *+${win - bet} koin*!`);
    }
    u.coins -= bet;
    saveDB();
    return ctx.reply(`🎰 [ ${a} | ${b} | ${c} ]\n😢 Belum beruntung! -${bet} koin.`);
  });

  g('coinflip', 'Lempar koin kepala/ekor', async (ctx) => {
    const guess = ctx.text.toLowerCase();
    const res = pick(['kepala', 'ekor']);
    const msg = `🪙 Hasil lempar koin: *${res.toUpperCase()}*`;
    if (guess === 'kepala' || guess === 'ekor') {
      const u = getUser(ctx.sender);
      if (guess === res) { u.coins += 30; u.wins++; saveDB(); return ctx.reply(`${msg}\n✅ Tebakan benar! +30 koin`); }
      return ctx.reply(`${msg}\n❌ Tebakan meleset!`);
    }
    return ctx.reply(msg);
  });

  g('dadu', 'Lempar dadu 1-6', async (ctx) => ctx.reply(`🎲 Dadu keluar angka: *${rand(1, 6)}*`));
  g('dadu2', 'Lempar 2 dadu sekaligus', async (ctx) => {
    const d1 = rand(1, 6), d2 = rand(1, 6);
    return ctx.reply(`🎲 Dadu 1: *${d1}* | Dadu 2: *${d2}* | Total: *${d1 + d2}*`);
  });
  g('8ball', 'Bola ajaib jawab pertanyaanmu', async (ctx) =>
    ctx.reply(`🎱 *Magic 8-Ball*\nJawaban: *${pick(['Pasti iya!', 'Tanda-tanda positif.', 'Tidak mungkin.', 'Coba lagi nanti.', 'Bisa jadi!', 'Sangat diragukan.'])}*`)
  );
  g('suit', 'Main batu-gunting-kertas', async (ctx) => {
    const user = ctx.text.toLowerCase();
    if (!['batu', 'gunting', 'kertas'].includes(user)) return ctx.reply(`Contoh: ${ctx.prefix}suit batu`);
    const bot = pick(['batu', 'gunting', 'kertas']);
    let outcome = 'Seri!';
    if ((user === 'batu' && bot === 'gunting') || (user === 'gunting' && bot === 'kertas') || (user === 'kertas' && bot === 'batu')) {
      outcome = 'Kamu Menang! +25 koin';
      const u = getUser(ctx.sender);
      u.coins += 25; u.wins++; saveDB();
    } else if (user !== bot) outcome = 'Kamu Kalah!';
    return ctx.reply(`✊ Kamu: *${user}*\n🤖 Bot: *${bot}*\nHasil: *${outcome}*`);
  });

  // === GAME INTERAKTIF STATEFUL (10) ===
  g('tebakangka', 'Mulai game tebak angka 1-50', async (ctx) => {
    const db = loadDB();
    db.games[ctx.from] = { type: 'angka', answer: rand(1, 50), tries: 0 };
    saveDB();
    return ctx.reply(`🔢 *Tebak Angka Dimulai!*\nAku memikirkan angka *1-50*.\nJawab pakai *${ctx.prefix}jawab <angka>*`);
  });

  g('tebakkata', 'Mulai game tebak teka-teki', async (ctx) => {
    const [q, a] = pick(RIDDLES);
    const db = loadDB();
    db.games[ctx.from] = { type: 'text', answer: a, tries: 0 };
    saveDB();
    return ctx.reply(`🧩 *Tebak Kata*\n${q}\n\nJawab pakai *${ctx.prefix}jawab <jawaban>*`);
  });

  g('scramble', 'Susun huruf acak jadi kata', async (ctx) => {
    const w = pick(SCRAMBLE_WORDS);
    const db = loadDB();
    db.games[ctx.from] = { type: 'text', answer: w, tries: 0 };
    saveDB();
    return ctx.reply(`🔀 *Susun Huruf*\n\`${scramble(w).toUpperCase()}\`\n\nJawab pakai *${ctx.prefix}jawab <kata>*`);
  });

  g('trivia', 'Kuis pengetahuan umum berhadiah', async (ctx) => {
    const [q, a] = pick(TRIVIA);
    const db = loadDB();
    db.games[ctx.from] = { type: 'text', answer: a, tries: 0 };
    saveDB();
    return ctx.reply(`🧠 *Trivia*\n${q}\n\nJawab pakai *${ctx.prefix}jawab <jawaban>*`);
  });

  g('mathquiz', 'Kuis hitung cepat berhadiah koin', async (ctx) => {
    const a = rand(10, 50), b = rand(5, 30);
    const op = pick(['+', '-', '*']);
    const ans = op === '+' ? a + b : op === '-' ? a - b : a * b;
    const db = loadDB();
    db.games[ctx.from] = { type: 'number', answer: ans, tries: 0 };
    saveDB();
    return ctx.reply(`➕ *Math Quiz*\nBerapa hasil dari *${a} ${op} ${b}*?\nJawab pakai *${ctx.prefix}jawab <angka>*`);
  });

  g('jawab', 'Jawab game yang sedang aktif', async (ctx) => {
    const db = loadDB();
    const game = db.games[ctx.from];
    if (!game) return ctx.reply(`Tidak ada game aktif. Mulai pakai ${ctx.prefix}tebakangka / ${ctx.prefix}mathquiz / ${ctx.prefix}trivia`);
    game.tries++;
    const ans = ctx.text.trim().toLowerCase();
    if (game.type === 'angka') {
      const n = Number(ans);
      if (isNaN(n)) return ctx.reply('Masukkan angka!');
      if (n === game.answer) {
        delete db.games[ctx.from];
        const u = getUser(ctx.sender); u.coins += 60; u.wins++; addXP(ctx.sender, 35); saveDB();
        return ctx.reply(`🎉 Benar! Angkanya *${game.answer}* (${game.tries} percobaan).\nHadiah: *+60 koin & +35 XP*!`);
      }
      saveDB();
      return ctx.reply(n < game.answer ? '📈 Terlalu kecil! Naikkan lagi.' : '📉 Terlalu besar! Turunkan lagi.');
    }
    if (ans === String(game.answer).toLowerCase()) {
      delete db.games[ctx.from];
      const u = getUser(ctx.sender); u.coins += 50; u.wins++; addXP(ctx.sender, 30); saveDB();
      return ctx.reply(`🎉 Benar! Jawabannya *${game.answer}*.\nHadiah: *+50 koin & +30 XP*!`);
    }
    saveDB();
    return ctx.reply(`❌ Belum tepat! Coba lagi atau ketik *${ctx.prefix}nyerah*.`);
  });

  g('hint', 'Petunjuk untuk game aktif', async (ctx) => {
    const game = loadDB().games[ctx.from];
    if (!game) return ctx.reply('Tidak ada game aktif.');
    if (game.type === 'angka') return ctx.reply(`Petunjuk: Angka antara *${Math.max(1, game.answer - 8)}* dan *${Math.min(50, game.answer + 8)}*`);
    const s = String(game.answer);
    return ctx.reply(`Petunjuk: Huruf depan *${s[0].toUpperCase()}*, panjang *${s.length}* karakter.`);
  });

  g('nyerah', 'Menyerah & lihat jawaban game', async (ctx) => {
    const db = loadDB();
    const game = db.games[ctx.from];
    if (!game) return ctx.reply('Tidak ada game aktif.');
    const ans = game.answer;
    delete db.games[ctx.from];
    saveDB();
    return ctx.reply(`🏳️ Kamu menyerah. Jawaban benarnya adalah: *${ans}*`);
  });

  g('gacha', 'Gacha karakter & koin acak', async (ctx) => {
    const roll = Math.random();
    let tier = 'Common', reward = 20;
    if (roll > 0.96) { tier = 'SSR 🌟'; reward = 300; }
    else if (roll > 0.8) { tier = 'SR ✨'; reward = 120; }
    else if (roll > 0.5) { tier = 'Rare 💠'; reward = 55; }
    const u = getUser(ctx.sender); u.coins += reward; saveDB();
    return ctx.reply(`🎲 *Hasil Gacha*\nRarity: *${tier}*\nBonus: *+${reward} koin*`);
  });

  g('blackjack_lite', 'Tarik kartu angka vs Bot', async (ctx) => {
    const p = rand(12, 21), b = rand(12, 21);
    let res = 'Seri!';
    if (p > b) { res = 'Menang! +40 koin'; getUser(ctx.sender).coins += 40; saveDB(); }
    else if (p < b) res = 'Kalah!';
    return ctx.reply(`🃏 Kamu: *${p}* | Bot: *${b}*\nHasil: *${res}*`);
  });

  // === MINI-GAMES & GENERATOR DADU/ACAK (65 perintah -> total 90!) ===
  const diceSides = [4, 8, 10, 12, 20, 100];
  for (const s of diceSides) {
    g(`d${s}`, `Lempar dadu D${s} (1-${s})`, async (ctx) => ctx.reply(`🎲 D${s}: *${rand(1, s)}*`));
  }

  // 20 Generator Tantangan/Mini Quiz Cepat
  const quickQuizzes = [
    ['quiz_ibukota', 'Kuis ibu kota dunia', [['Jepang', 'Tokyo'], ['Prancis', 'Paris'], ['Thailand', 'Bangkok'], ['Mesir', 'Kairo']]],
    ['quiz_sains', 'Kuis cepat sains', [['Simbol Emas', 'Au'], ['Gas bernapas', 'Oksigen'], ['Organ pemompa darah', 'Jantung']]],
    ['quiz_sejarah', 'Kuis cepat sejarah RI', [['Proklamasi RI', '17 Agustus 1945'], ['Bapak Pendidikan', 'Ki Hajar Dewantara']]],
    ['quiz_mc', 'Kuis cepat Minecraft', [['Y-level Ancient Debris', '15'], ['Blok untuk portal Nether', 'Obsidian'], ['HP Warden', '500']]],
    ['quiz_coding', 'Kuis cepat coding', [['Bahasa web browser', 'JavaScript'], ['Singkatan HTML', 'HyperText Markup Language']]],
    ['quiz_hewan', 'Fakta kuis hewan', [['Mamalia terbesar', 'Paus Biru'], ['Burung tercepat', 'Elang Peregrine']]],
    ['quiz_buah', 'Tebak buah', [['Buah kulit berduri bau kuat', 'Durian'], ['Buah warna kuning favorit monyet', 'Pisang']]],
    ['quiz_warna', 'Kuis campuran warna', [['Merah + Kuning', 'Oranye'], ['Biru + Kuning', 'Hijau'], ['Merah + Biru', 'Ungu']]],
    ['quiz_planet', 'Kuis tata surya', [['Planet bercincin', 'Saturnus'], ['Planet merah', 'Mars']]],
    ['quiz_sport', 'Kuis olahraga', [['Jumlah pemain sepak bola', '11'], ['Jumlah pemain basket', '5']]],
  ];
  for (const [n, d, list] of quickQuizzes) {
    g(n, d, async (ctx) => {
      const [q, a] = pick(list);
      return ctx.reply(`❓ *${d}*\nSoal: ${q}\n||Jawaban: ${a}||`);
    });
  }

  // 49 Aksi / Simulator Mini Game Santai
  const simGames = [
    ['spinwheel', 'Putar roda hadiah acak', () => `🎡 Roda berhenti di: *${pick(['+50 Koin', '+100 Koin', 'Zonk!', '+20 XP', 'Putar Lagi', '+200 Koin'])}*`],
    ['lottery', 'Cek angka lotre keberuntungan', () => `🎟️ Nomor hokimu: *${rand(10,99)}-${rand(10,99)}-${rand(10,99)}*`],
    ['kartuacak', 'Tarik 1 kartu remi acak', () => `🃏 Kamu menarik: *${pick(['A','2','3','4','5','6','7','8','9','10','J','Q','K'])} ${pick(['♠','♥','♦','♣'])}*`],
    ['tarot', 'Tarik 1 kartu tarot santai', () => `🔮 Kartu: *${pick(['The Sun (Cerah)', 'The Star (Harapan)', 'The Fool (Petualangan)', 'Wheel of Fortune (Beruntung)', 'The Magician (Kreatif)'])}*`],
    ['duel', 'Simulasi duel cepat vs Bot', () => { const w = Math.random() > 0.45; return w ? '⚔️ Kamu MENANG duel! Kerenn!' : '🛡️ Bot bertahan dan menang kali ini!'; }],
    ['penalty', 'Tembak penalti (kiri/tengah/kanan)', (ctx) => { const g = ctx.text.toLowerCase() || 'tengah'; const k = pick(['kiri','tengah','kanan']); return g === k ? `🧤 Kiper menepis ke ${k}!` : `⚽ GOL! Bola masuk ke ${g} (kiper ke ${k})!`; }],
    ['panahan', 'Panah target poin 1-10', () => `🏹 Skor panahanmu: *${rand(1, 10)} poin*!`],
    ['bowling', 'Lempar bola bowling', () => { const p = rand(0, 10); return `🎳 Jatuh *${p}/10* pin! ${p === 10 ? 'STRIKE!!' : ''}`; }],
    ['basket', 'Lempar bola basket 3-pointer', () => Math.random() > 0.4 ? '🏀 *SWISH!* Masuk 3 poin!' : '🏀 Memantul di ring! Coba lagi!'],
    ['catur_tip', 'Tips langkah catur acak', () => pick(['Kuasai petak tengah sejak awal.', 'Segera lakukan rokade untuk melindungi Raja.', 'Jangan gerakkan Menteri terlalu cepat.'])],
    ['dungeon', 'Masuk dungeon acak cari peti', () => { const c = rand(15, 110); return `🏰 Kamu membuka peti dungeon berisi *${c} koin*!`; }],
    ['pvp_roll', 'Adu dadu 1-100 lawan Bot', () => { const a = rand(1, 100), b = rand(1, 100); return `Kamu: *${a}* vs Bot: *${b}* → *${a > b ? 'MENANG' : a < b ? 'KALAH' : 'SERI'}*!`; }],
    ['petakumpet', 'Tebak posisi sembunyi (1-3)', (ctx) => { const h = rand(1, 3); return Number(ctx.text) === h ? '👀 Ketemu! Hebat!' : `🙈 Melayang! Dia sembunyi di *${h}*.`; }],
    ['pintu', 'Pilih pintu misteri (1-3)', (ctx) => `🚪 Di balik pintu *${ctx.text || rand(1,3)}*: *${pick(['Peti Emas!', 'Kucing Lucu!', 'Ruang Kosong!', 'Teleportasi!'])}*`],
    ['domino', 'Acak batu domino', () => `🁣 Batu domino: *[${rand(0,6)} | ${rand(0,6)}]*`],
    ['uno_draw', 'Tarik 1 kartu UNO acak', () => `🎴 Kartu UNO: *${pick(['Merah','Biru','Hijau','Kuning'])} ${pick(['0','1','2','3','4','5','6','7','8','9','Skip','Reverse','+2'])}*`],
    ['bingo_num', 'Acak 1 angka Bingo (1-75)', () => `🎱 Angka Bingo: *${pick(['B','I','N','G','O'])}-${rand(1,75)}*`],
    ['rps_emoji', 'Acak tangan Suit emoji', () => pick(['✊ Batu', '✌️ Gunting', '✋ Kertas'])],
    ['arah_kompas', 'Acak arah kompas', () => `🧭 Arah: *${pick(['Utara','Timur Laut','Timur','Tenggara','Selatan','Barat Daya','Barat','Barat Laut'])}*`],
    ['quest', 'Dapatkan misi harian santai', () => `📜 Quest: *${pick(['Menang 1x suit', 'Main 1x tebakangka', 'Klaim daily', 'Coba fitur mining'])}*`],
    ['drop_loot', 'Buka lootbox gratis', () => `📦 Lootbox: *${pick(['Kayu', 'Iron Shield', 'Golden Apple', 'Diamond Sword', 'Totem of Undying'])}*`],
    ['ramal_gaji', 'Tebak nasib kerja hari ini', () => pick(['Produktif banget!', 'Waktunya fokus 1 tugas dulu.', 'Jangan lupa minum kopi/air.'])],
    ['tebak_emoji', 'Acak 3 emoji buat ditebak', () => `Tebak film/benda: ${pick(['🦁👑','🕷️🧑','🧙‍♂️⚡','🚢🧊','🤖❤️'])}`],
    ['word_prompt', 'Kata acak buat main sambung kata', () => `Mulai dari kata: *${pick(SCRAMBLE_WORDS).toUpperCase()}*`],
    ['speed_type', 'Kalimat acak latihan ketik cepat', () => `Ketik cepat:\n"${pick(['Morren Bot selalu aktif menemani hari kamu','Belajar sedikit setiap hari lebih baik dari diam','Jangan lupa istirahat dan minum air putih'])}"`],
    ['race', 'Balapan emoji mobil vs motor', () => { const a = rand(1, 5), b = rand(1, 5); return `🚗 ${'='.repeat(a)}💨\n🏍️ ${'='.repeat(b)}💨\nPemenang: *${a > b ? 'Mobil' : a < b ? 'Motor' : 'Seri'}*!`; }],
    ['treasure', 'Gali pasir cari harta karun', () => `🏖️ Kamu menggali dan menemukan: *${pick(['Botol Kosong', 'Kerang Cantik', 'Koin Kuno', 'Permata Langka'])}*`],
    ['boss_hit', 'Serang Boss Dunia acak', () => `💥 Critical Hit! Kamu memberi *${rand(50, 500)} damage* ke Boss!`],
    ['heal', 'Pulihkan HP karakter game', () => `💖 HP dipulihkan +*${rand(20, 100)}*!`],
    ['shield_up', 'Pasang perisai pertahanan', () => `🛡️ Shield aktif dengan daya tahan *${rand(30, 100)}%*!`],
    ['camp', 'Istirahat di campfire game', () => `🔥 Energi penuh! Stamina kembali *100%*.`],
    ['cook_game', 'Masak makanan virtual', () => `🍳 Kamu memasak *${pick(['Steak Lezat','Sup Jamur','Roti Hangat','Kue Cokelat'])}*!`],
    ['farm_harvest', 'Panen hasil kebun virtual', () => `🌾 Panen *${rand(5, 25)} gandum* dan *${rand(2, 10)} wortel*!`],
    ['pet_mood', 'Cek mood peliharaan virtual', () => `🐾 Mood pet kamu: *${pick(['Sangat Senang!','Lapar sedikit','Ingin main!','Mengantuk'])}*`],
    ['pet_feed', 'Beri makan peliharaan virtual', () => `🍖 Pet kamu makan dengan lahap! Bonding naik +10.`],
    ['craft_random', 'Acak barang yang bisa di-craft', () => `🛠️ Ide build/craft: *${pick(['Jembatan kayu estetik','Rumah pohon mini','Tower pengawas','Gudang otomatis'])}*`],
    ['achievement', 'Buka achievement lucu acak', () => `🏆 Achievement Unlocked: *${pick(['Penjelajah Pemula','Raja Mabar','Master Brat','Pejuang Rebahan'])}*`],
    ['team_color', 'Acak warna tim', () => `🎨 Tim kamu: *${pick(['Merah','Biru','Hijau','Kuning','Ungu'])}*`],
    ['weapon_roll', 'Acak senjata fantasi', () => `🗡️ Senjata: *${pick(['Blade of Dawn','Frost Staff','Shadow Bow','Thunder Hammer','Pixel Sword'])}*`],
    ['class_roll', 'Acak class RPG', () => `🧙 Class RPG: *${pick(['Warrior','Mage','Archer','Rogue','Healer','Paladin'])}*`],
    ['biome_roll', 'Acak bioma spawn', () => `🌍 Spawn di biome: *${pick(['Plains','Taiga','Jungle','Savanna','Cherry Grove','Desert'])}*`],
    ['weather_game', 'Acak cuaca dunia game', () => `🌦️ Cuaca: *${pick(['Cerah','Hujan Ringan','Badai Petir','Berkabut','Salju'])}*`],
    ['lucky_num', 'Angka keberuntungan game', () => `🍀 Lucky Number: *${rand(1, 99)}*`],
    ['random_letter', 'Acak 1 huruf A-Z', () => `🔤 Huruf: *${String.fromCharCode(65 + rand(0, 25))}*`],
    ['random_vowel', 'Acak 1 huruf vokal', () => `🔤 Vokal: *${pick(['A','I','U','E','O'])}*`],
    ['yesno_game', 'Keputusan cepat Ya/Tidak', () => `🎯 *${pick(['YA','TIDAK'])}*`],
    ['highlow', 'Tebak tinggi/rendah (1-10)', () => { const n = rand(1, 10); return `Angka keluar: *${n}* (${n > 5 ? 'TINGGI' : 'RENDAH'})`; }],
    ['penalty_bot', 'Coba tepis tendangan bot', (ctx) => { const d = pick(['kiri','tengah','kanan']); return ctx.text.toLowerCase() === d ? '🧤 Tepis! Hebat!' : `⚽ Bot menendang ke ${d}!`; }],
    ['coin_batch', 'Lempar 5 koin sekaligus', () => `🪙 ${Array.from({ length: 5 }, () => pick(['K','E'])).join(' - ')}`],
  ];

  for (const [n, d, fn] of simGames) {
    g(n, d, async (ctx) => ctx.reply(fn(ctx)));
  }

  for (const n of ['blackjack_lite', 'dungeon']) {
    const c = registry.get(n);
    if (c) c.tier = 'premium';
  }

};

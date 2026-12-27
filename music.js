const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { makeHeader } = require('../menu');

const CAT = 'LAGU & MUSIK';

// Daftar lagu trending Indonesia & Global (semua gratis + kirim sebagai Voice Note dari YouTube)
const TRENDING_SONGS = [
  { cmd: 'lagulovemenot', title: 'Love Me Not', artist: 'Ravyn Lenae', query: 'Ravyn Lenae Love Me Not audio' },
  { cmd: 'lagudiewithasmile', title: 'Die With A Smile', artist: 'Lady Gaga & Bruno Mars', query: 'Lady Gaga Bruno Mars Die With A Smile audio' },
  { cmd: 'laguapt', title: 'APT.', artist: 'ROSE & Bruno Mars', query: 'ROSE Bruno Mars APT audio' },
  { cmd: 'lagubirds', title: 'Birds of a Feather', artist: 'Billie Eilish', query: 'Billie Eilish Birds of a Feather audio' },
  { cmd: 'lagugaramdanmadu', title: 'Garam & Madu', artist: 'Tenxi, Naykilla & Jemsii', query: 'Garam dan Madu Tenxi Naykilla Jemsii audio' },
  { cmd: 'lagukomang', title: 'Komang', artist: 'Raim Laode', query: 'Raim Laode Komang audio' },
  { cmd: 'lagusial', title: 'Sial', artist: 'Mahalini', query: 'Mahalini Sial audio' },
  { cmd: 'lagumati', title: 'Mati-Matian', artist: 'Mahalini', query: 'Mahalini Mati Matian audio' },
  { cmd: 'lagugala', title: 'Gala Bunga Matahari', artist: 'Sal Priadi', query: 'Sal Priadi Gala Bunga Matahari audio' },
  { cmd: 'lagunina', title: 'Nina', artist: '.Feast', query: 'Feast Nina audio' },
  { cmd: 'lagumungkin', title: 'Mungkin Nanti', artist: 'Peterpan / NOAH', query: 'NOAH Mungkin Nanti audio' },
  { cmd: 'lagutaksegampang', title: 'Tak Segampang Itu', artist: 'Anggi Marito', query: 'Anggi Marito Tak Segampang Itu audio' },
  { cmd: 'lagublue', title: 'Blue', artist: 'Yung Kai', query: 'yung kai blue audio' },
  { cmd: 'lagusailor', title: 'Sailor Song', artist: 'Gigi Perez', query: 'Gigi Perez Sailor Song audio' },
  { cmd: 'lagunightchanges', title: 'Night Changes', artist: 'One Direction', query: 'One Direction Night Changes audio' },
  { cmd: 'laguuntili', title: 'Until I Found You', artist: 'Stephen Sanchez', query: 'Stephen Sanchez Until I Found You audio' },
  { cmd: 'lagusepuh', title: 'Sepatu', artist: 'Tulus', query: 'Tulus Sepatu audio' },
  { cmd: 'laguhatihati', title: 'Hati-Hati di Jalan', artist: 'Tulus', query: 'Tulus Hati Hati di Jalan audio' },
];

const TMP_DIR = path.join(__dirname, '..', '..', 'tmp');

function ensureTmp() {
  if (!fs.existsSync(TMP_DIR)) fs.mkdirSync(TMP_DIR, { recursive: true });
}

function downloadYouTubeVoice(query) {
  ensureTmp();
  const id = `yt_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const outTemplate = path.join(TMP_DIR, `${id}.%(ext)s`);
  const targetMp3 = path.join(TMP_DIR, `${id}.mp3`);

  return new Promise((resolve, reject) => {
    const args = [
      '--no-playlist',
      '--default-search', 'ytsearch1',
      '-f', 'bestaudio/best',
      '--max-filesize', '15M',
      '--match-filter', 'duration < 420',
      '-x', '--audio-format', 'mp3',
      '--audio-quality', '5',
      '-o', outTemplate,
      '--print', 'title',
      query,
    ];

    execFile('yt-dlp', args, { timeout: 60000, maxBuffer: 1024 * 1024 * 4 }, (err, stdout, stderr) => {
      if (err) {
        cleanup(targetMp3);
        return reject(new Error(stderr?.trim()?.slice(0, 180) || err.message));
      }
      if (!fs.existsSync(targetMp3)) {
        return reject(new Error('File audio tidak ditemukan (mungkin lagu > 7 menit atau dibatasi YouTube).'));
      }
      try {
        const buffer = fs.readFileSync(targetMp3);
        const title = String(stdout || '').trim().split('\n')[0] || query;
        cleanup(targetMp3);
        resolve({ buffer, title });
      } catch (readErr) {
        cleanup(targetMp3);
        reject(readErr);
      }
    });
  });
}

function cleanup(filePath) {
  try {
    if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch (_) {}
}

async function sendYouTubeSong(ctx, titleLabel, query) {
  try {
    await ctx.reply(`Sedang mengambil *${titleLabel}* dari YouTube...`);
    const { buffer, title } = await downloadYouTubeVoice(query);
    await ctx.replyAudio(buffer, true); // true = Voice Note (PTT)
    ctx.manager.log('info', `MUSIC sent: ${title} (${Math.round(buffer.length / 1024)} KB)`);
  } catch (err) {
    ctx.manager.log('warn', `MUSIC error (${query}): ${err.message}`);
    await ctx.reply(`Gagal mengambil lagu *${titleLabel}* dari YouTube.\nInfo: ${err.message}`);
  }
}

module.exports = function registerMusic(registry) {
  registry.register({
    name: 'menulagu',
    aliases: ['listlagu', 'musicmenu', 'lagutrend'],
    category: CAT,
    desc: 'Daftar lagu trending (kirim sebagai Voice Note dari YouTube)',
    run: async (ctx) => {
      const p = ctx.prefix;
      const lines = TRENDING_SONGS.map((s) => `│  ${p}${s.cmd} — ${s.title} (${s.artist})`).join('\n');
      const body =
        `${makeHeader('MENU LAGU', 'Trending YouTube • Voice Note')}\n` +
        `╭─── •「 LAGU TRENDING 」• ───╮\n` +
        `${lines}\n` +
        `╰────────────────────────╯\n\n` +
        `Cari lagu lain bebas: *${p}play <judul lagu>*`;

      try {
        await ctx.sendList({
          title: 'MORREN BOT • MENU LAGU',
          body,
          footer: `${TRENDING_SONGS.length} lagu trending • Voice Note`,
          buttonText: '☰ Pilih Lagu',
          sections: [
            {
              title: 'Lagu Trending Saat Ini',
              rows: TRENDING_SONGS.slice(0, 15).map((s) => ({
                title: s.title,
                description: `${s.artist} • ${p}${s.cmd}`,
                id: `${p}${s.cmd}`,
              })),
            },
          ],
        });
      } catch (_) {
        await ctx.reply(body);
      }
    },
  });

  registry.register({
    name: 'play',
    aliases: ['ytplay', 'carilagu'],
    category: CAT,
    desc: 'Cari & kirim lagu apa saja dari YouTube sebagai Voice Note',
    run: async (ctx) => {
      if (!ctx.text) return ctx.reply(`Contoh: *${ctx.prefix}play love me not*`);
      return sendYouTubeSong(ctx, ctx.text, `${ctx.text} audio`);
    },
  });

  // Daftarkan perintah langsung tiap lagu (contoh: .lagulovemenot, .laguapt, dll)
  for (const song of TRENDING_SONGS) {
    registry.register({
      name: song.cmd,
      category: CAT,
      desc: `Putar ${song.title} - ${song.artist} (Voice Note)`,
      run: async (ctx) => sendYouTubeSong(ctx, `${song.title} - ${song.artist}`, song.query),
    });
  }
};

const CATEGORY_ORDER = [
  'MAIN MENU',
  'MINECRAFT',
  'STICKER & FUN',
  'GAME',
  'TOOLS',
  'GRUP',
  'OWNER ONLY',
];

const CATEGORY_ALIASES = {
  main: 'MAIN MENU',
  utama: 'MAIN MENU',
  mc: 'MINECRAFT',
  minecraft: 'MINECRAFT',
  sticker: 'STICKER & FUN',
  stiker: 'STICKER & FUN',
  fun: 'STICKER & FUN',
  brat: 'STICKER & FUN',
  game: 'GAME',
  games: 'GAME',
  tools: 'TOOLS',
  tool: 'TOOLS',
  grup: 'GRUP',
  group: 'GRUP',
  owner: 'OWNER ONLY',
};

const CATEGORY_META = {
  'MAIN MENU': { key: 'main', desc: 'Info bot, ping, owner, profil & pencarian fitur' },
  'MINECRAFT': { key: 'minecraft', desc: 'Status server, skin, UUID, kalkulator & panduan MC' },
  'STICKER & FUN': { key: 'sticker', desc: 'Stiker .brat, .iqctema, font unicode & hiburan' },
  'GAME': { key: 'game', desc: 'Tebak angka, kata, trivia, slot, gacha & ekonomi' },
  'TOOLS': { key: 'tools', desc: 'Kalkulator, 60 konverter unit, QR, hash & alat teks' },
  'GRUP': { key: 'grup', desc: 'Tagall, kick, promote, antilink, welcome & voting' },
  'OWNER ONLY': { key: 'owner', desc: 'Mode self/public, prefix, ban, broadcast & DB' },
};

function makeHeader(botName = 'MORREN BOT', greeting = 'Hai! 👋') {
  return [
    `╭─── •「 ${botName.toUpperCase()} 」• ───╮`,
    `│  ${greeting}`,
    `╰─────────────────╯`,
  ].join('\n');
}

function makeSection(title, commands, prefix = '.', limit = null) {
  const list = limit ? commands.slice(0, limit) : commands;
  const lines = [`╭─「 ${title} 」─`];
  for (const cmd of list) {
    const tag = cmd.tier === 'owner' ? ' [OWN]' : cmd.tier === 'premium' ? ' [PREM]' : '';
    lines.push(`│ • ${prefix}${cmd.name}${tag} - ${cmd.desc}`);
  }
  if (limit && commands.length > limit) {
    const key = CATEGORY_META[title]?.key || title.toLowerCase();
    lines.push(`│ • ... +${commands.length - limit} fitur lain (ketik ${prefix}menu ${key})`);
  }
  lines.push(`╰───────────────`);
  return lines.join('\n');
}

function formatOverviewMenu(registry, config, senderName = '', userInfo = null) {
  const prefix = config.prefix || '.';
  const botName = config.botName || 'MORREN BOT';
  const greeting = senderName ? `Hai, ${senderName}! 👋` : 'Hai! 👋';
  const all = registry.getAll();

  const parts = [makeHeader(botName, greeting)];
  if (userInfo) {
    const tierLabel = String(userInfo.tier || 'free').toUpperCase();
    const xpMax = Math.max(100, (userInfo.level || 1) * 100);
    parts.push([
      `╭─「 STATUS KAMU 」─`,
      `│ • Status : ${tierLabel}`,
      `│ • Level  : ${userInfo.level || 1} (XP: ${userInfo.xp || 0}/${xpMax})`,
      `│ • Koin   : ${userInfo.coins || 0}`,
      `│ • Dipakai: ${userInfo.cmds || 0}x perintah`,
      `│ • Cek    : ${prefix}statusme`,
      `╰───────────────`,
    ].join('\n'));
  }
  for (const cat of CATEGORY_ORDER) {
    const cmds = registry.getByCategory(cat);
    const limit = cat === 'MAIN MENU' ? 3 : 4;
    parts.push(makeSection(cat, cmds, prefix, limit));
  }

  parts.push(
    [
      `╭─「 INFO FITUR 」─`,
      `│ • Total fitur aktif: ${all.length} perintah`,
      `│ • Pilih kategori lewat tombol di bawah`,
      `│ • Atau ketik: ${prefix}menu all`,
      `╰───────────────`,
    ].join('\n')
  );

  return parts.join('\n');
}

/**
 * Sections untuk bottom-sheet popup nativeFlowMessage (mirip video 6362.mp4)
 */
function buildMenuListSections(registry, config) {
  const prefix = config.prefix || '.';
  const counts = registry.countByCategory();

  return [
    {
      title: 'Kategori Utama',
      rows: CATEGORY_ORDER.map((cat) => ({
        title: cat,
        description: `${counts[cat] || 0} fitur — ${CATEGORY_META[cat]?.desc || ''}`,
        id: `${prefix}menu ${CATEGORY_META[cat]?.key || 'all'}`,
      })),
    },
    {
      title: 'Akses Cepat',
      rows: [
        { title: 'Status Saya', description: 'Cek tier (Free/Prem/Owner/Dev) & Level', id: `${prefix}statusme` },
        { title: 'Semua Fitur', description: `Tampilkan seluruh ${registry.getAll().length} perintah`, id: `${prefix}menu all` },
        { title: 'Tema IQC', description: 'Pilih 10 tema warna terang & gelap (.iqctema)', id: `${prefix}iqctema` },
        { title: 'Cek Ping Bot', description: 'Lihat kecepatan proses & RTT kirim', id: `${prefix}ping` },
        { title: 'Info Owner', description: 'Lihat kontak owner bot', id: `${prefix}owner` },
      ],
    },
  ];
}

function formatCategoryMenu(registry, config, categoryKey) {
  const prefix = config.prefix || '.';
  const botName = config.botName || 'MORREN BOT';
  const normalized = categoryKey.toLowerCase().trim();
  const catName = CATEGORY_ALIASES[normalized];

  if (!catName) return null;

  const cmds = registry.getByCategory(catName);
  const chunks = [];
  const header = makeHeader(botName, `${catName} (${cmds.length} fitur)`);
  let currentLines = [header, `╭─「 ${catName} 」─`];
  let currentLen = currentLines.join('\n').length;

  for (const cmd of cmds) {
    const tag = cmd.tier === 'owner' ? ' [OWN]' : cmd.tier === 'premium' ? ' [PREM]' : '';
    const line = `│ • ${prefix}${cmd.name}${tag} - ${cmd.desc}`;
    if (currentLen + line.length + 30 > 3500) {
      currentLines.push(`╰───────────────`);
      chunks.push(currentLines.join('\n'));
      currentLines = [`╭─「 ${catName} (lanjutan) 」─`];
      currentLen = currentLines.join('\n').length;
    }
    currentLines.push(line);
    currentLen += line.length + 1;
  }
  currentLines.push(`╰───────────────`);
  chunks.push(currentLines.join('\n'));
  return chunks;
}

function formatAllMenuChunks(registry, config) {
  const prefix = config.prefix || '.';
  const botName = config.botName || 'MORREN BOT';
  const all = registry.getAll();
  const chunks = [];
  let buffer = makeHeader(botName, `SEMUA MENU (${all.length} fitur aktif)`);

  for (const cat of CATEGORY_ORDER) {
    const cmds = registry.getByCategory(cat);
    const secChunks = [];
    let lines = [`╭─「 ${cat} (${cmds.length}) 」─`];
    let len = lines[0].length;
    for (const cmd of cmds) {
      const tag = cmd.tier === 'owner' ? ' [OWN]' : cmd.tier === 'premium' ? ' [PREM]' : '';
    const line = `│ • ${prefix}${cmd.name}${tag} - ${cmd.desc}`;
      if (len + line.length + 30 > 3400) {
        lines.push(`╰───────────────`);
        secChunks.push(lines.join('\n'));
        lines = [`╭─「 ${cat} (lanjutan) 」─`];
        len = lines[0].length;
      }
      lines.push(line);
      len += line.length + 1;
    }
    lines.push(`╰───────────────`);
    secChunks.push(lines.join('\n'));

    for (const block of secChunks) {
      if (buffer.length + block.length + 2 > 3600) {
        chunks.push(buffer);
        buffer = block;
      } else {
        buffer += '\n' + block;
      }
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks;
}


function buildCategoryFeatureListSections(registry, config, categoryKey) {
  const prefix = config.prefix || '.';
  const normalized = String(categoryKey || '').toLowerCase().trim();
  if (normalized === 'all' || normalized === 'semua') {
    return CATEGORY_ORDER.map((cat) => {
      const cmds = registry.getByCategory(cat).slice(0, 10);
      return {
        title: cat,
        rows: cmds.map((c) => ({
          title: `${prefix}${c.name}`,
          description: String(c.desc || '').slice(0, 68),
          id: `${prefix}${c.name}`,
        })),
      };
    }).filter((s) => s.rows.length > 0);
  }
  const catName = CATEGORY_ALIASES[normalized];
  if (!catName) return null;
  const cmds = registry.getByCategory(catName);
  const sections = [];
  for (let i = 0; i < Math.min(cmds.length, 40); i += 10) {
    const part = cmds.slice(i, i + 10);
    sections.push({
      title: sections.length === 0 ? catName : `${catName} (${sections.length + 1})`,
      rows: part.map((c) => ({
        title: `${prefix}${c.name}`,
        description: String(c.desc || '').slice(0, 68),
        id: `${prefix}${c.name}`,
      })),
    });
  }
  return sections;
}

module.exports = {
  CATEGORY_ORDER,
  CATEGORY_ALIASES,
  CATEGORY_META,
  makeHeader,
  makeSection,
  formatOverviewMenu,
  buildMenuListSections,
  buildCategoryFeatureListSections,
  formatCategoryMenu,
  formatAllMenuChunks,
};
